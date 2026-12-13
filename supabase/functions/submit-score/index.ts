
import { createClient } from "npm:@supabase/supabase-js@2";

const TASK_VERSION = "wj-shift-v2";
const REQUIRED_TASKS = 8;
const MAX_REPLAY_BYTES = 5_000_000;
const MAX_DURATION = 86400;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function respond(
  body: Record<string, unknown>,
  status = 200,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function validInteger(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

Deno.serve(async (req: Request) => {
  // Handle browser preflight requests.
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return respond({
      success: false,
      error: "Method not allowed.",
    }, 405);
  }

  try {
    // Supabase server credentials.
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get(
      "SUPABASE_SERVICE_ROLE_KEY",
    );

    if (!supabaseUrl || !anonKey || !serviceKey) {
      console.error("Missing Supabase credentials.");

      return respond({
        success: false,
        error: "Server configuration unavailable.",
      }, 500);
    }

    // Authenticate the player.
    const authorization = req.headers.get(
      "Authorization",
    );

    if (!authorization?.startsWith("Bearer ")) {
      return respond({
        success: false,
        error: "Please sign in before submitting a score.",
      }, 401);
    }

    const token = authorization.slice(7).trim();

    const authClient = createClient(
      supabaseUrl,
      anonKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(token);

    if (authError || !user) {
      return respond({
        success: false,
        error: "Invalid or expired player session.",
      }, 401);
    }

    // Server-only database client.
    const admin = createClient(
      supabaseUrl,
      serviceKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    // Check request size.
    const contentLength = Number(
      req.headers.get("content-length") || 0,
    );

    if (contentLength > MAX_REPLAY_BYTES + 65536) {
      return respond({
        success: false,
        error: "Submission is too large.",
      }, 413);
    }

    // Parse submission.
    let body;

    try {
      const raw = await req.text();

      if (
        new TextEncoder().encode(raw).length >
        MAX_REPLAY_BYTES + 65536
      ) {
        return respond({
          success: false,
          error: "Submission is too large.",
        }, 413);
      }

      body = JSON.parse(raw);
    } catch {
      return respond({
        success: false,
        error: "Invalid submission format.",
      }, 400);
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return respond({
        success: false,
        error: "Invalid score payload.",
      }, 400);
    }

    // Match the existing frontend run structure.
    const {
      score,
      xp,
      elapsedSeconds,
      completed,
      violations,
      mode,
      version,
      certificate,
    } = body;

    // Only completed ranked shifts are accepted.
    if (mode !== "shift") {
      return respond({
        success: false,
        error: "Only ranked shifts qualify.",
      }, 400);
    }

    if (version !== TASK_VERSION) {
      return respond({
        success: false,
        error: "Please update your game.",
      }, 400);
    }

    if (completed !== REQUIRED_TASKS) {
      return respond({
        success: false,
        error: "Complete all eight shift objectives.",
      }, 400);
    }

    // Validate score range.
    if (!validInteger(score, 0, 100)) {
      return respond({
        success: false,
        error: "Invalid safety score.",
      }, 400);
    }

    // Validate claimed XP.
    if (!validInteger(xp, 0, 100000)) {
      return respond({
        success: false,
        error: "Invalid XP value.",
      }, 400);
    }

    // Validate shift duration.
    if (
      typeof elapsedSeconds !== "number" ||
      !Number.isFinite(elapsedSeconds) ||
      elapsedSeconds < 1 ||
      elapsedSeconds > MAX_DURATION
    ) {
      return respond({
        success: false,
        error: "Invalid shift duration.",
      }, 400);
    }

    // Validate violation count.
    if (!validInteger(violations, 0, 100000)) {
      return respond({
        success: false,
        error: "Invalid violation count.",
      }, 400);
    }

    // Require a replay certificate.
    if (
      !certificate ||
      typeof certificate !== "object" ||
      Array.isArray(certificate)
    ) {
      return respond({
        success: false,
        error: "A replay certificate is required.",
      }, 400);
    }

    const recordHash = certificate.hash;

    if (
      typeof recordHash !== "string" ||
      recordHash.length < 16 ||
      recordHash.length > 256 ||
      !/^[a-zA-Z0-9+/=_-]+$/.test(recordHash)
    ) {
      return respond({
        success: false,
        error: "Invalid replay record hash.",
      }, 400);
    }

    const replayBytes = new TextEncoder().encode(
      JSON.stringify(certificate),
    ).length;

    if (replayBytes > MAX_REPLAY_BYTES) {
      return respond({
        success: false,
        error: "Replay record is too large.",
      }, 413);
    }

    // Retrieve the authenticated player's profile.
    const {
      data: profile,
      error: profileError,
    } = await admin
      .from("profiles")
      .select(`
        id,
        username,
        display_name,
        city,
        region,
        country,
        warehouse,
        public_profile,
        open_to_work
      `)
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error("Profile lookup failed:", profileError);

      return respond({
        success: false,
        error: "Unable to retrieve player profile.",
      }, 500);
    }

    if (!profile) {
      return respond({
        success: false,
        error: "Create your player profile first.",
      }, 400);
    }

    // Require basic player information.
    if (
      !profile.username?.trim() ||
      !profile.display_name?.trim() ||
      !profile.city?.trim() ||
      !profile.region?.trim() ||
      !profile.country?.trim()
    ) {
      return respond({
        success: false,
        error: "Complete your player profile first.",
      }, 400);
    }

    // Prevent duplicate submissions.
    const {
      data: existing,
      error: duplicateError,
    } = await admin
      .from("shift_scores")
      .select("id, verification_status")
      .eq("player_id", user.id)
      .eq("record_hash", recordHash)
      .maybeSingle();

    if (duplicateError) {
      console.error("Duplicate lookup failed:", duplicateError);

      return respond({
        success: false,
        error: "Unable to check existing submissions.",
      }, 500);
    }

    if (existing) {
      return respond({
        success: true,
        duplicate: true,
        id: existing.id,
        verification_status:
          existing.verification_status,
        message: "This shift has already been submitted.",
      });
    }

    // Store the claimed results as PENDING.
    // Never trust browser-generated scores as verified.
    const payload = {
      player_id: user.id,
      score,
      xp,
      duration_seconds: Math.round(elapsedSeconds),
      completed_tasks: completed,
      violations,
      mode: "shift",
      task_version: TASK_VERSION,
      replay: certificate,
      record_hash: recordHash,
      verification_status: "pending",
    };

    const {
      data: submission,
      error: insertError,
    } = await admin
      .from("shift_scores")
      .insert(payload)
      .select("id, verification_status")
      .single();

    // Handle simultaneous duplicate requests.
    if (insertError?.code === "23505") {
      const {
        data: duplicate,
        error: lookupError,
      } = await admin
        .from("shift_scores")
        .select("id, verification_status")
        .eq("player_id", user.id)
        .eq("record_hash", recordHash)
        .maybeSingle();

      if (!lookupError && duplicate) {
        return respond({
          success: true,
          duplicate: true,
          id: duplicate.id,
          verification_status:
            duplicate.verification_status,
          message: "Shift already submitted.",
        });
      }
    }

    if (insertError || !submission) {
      console.error("Score insert failed:", insertError);

      return respond({
        success: false,
        error: "Unable to save your shift.",
      }, 500);
    }

    // Return public player details only with consent.
    const publicPlayer = profile.public_profile
      ? {
          username: profile.username,
          display_name: profile.display_name,
          city: profile.city,
          region: profile.region,
          country: profile.country,
          warehouse: profile.warehouse,
          open_to_work: profile.open_to_work,
          profile_path:
            `/player/${encodeURIComponent(profile.username)}`,
        }
      : null;

    return respond({
      success: true,
      duplicate: false,
      id: submission.id,
      verification_status:
        submission.verification_status,
      score,
      xp,
      player: publicPlayer,
      message:
        "Shift submitted successfully. Verification pending.",
    }, 201);

  } catch (error) {
    console.error("Submit score error:", error);

    return respond({
      success: false,
      error: "An unexpected server error occurred.",
    }, 500);
  }
});
