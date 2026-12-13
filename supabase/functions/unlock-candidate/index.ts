
// =========================================================
// WAREHOUSE JOBZ SIMULATOR
// Protected Candidate Contact Access
// =========================================================

import {
    createClient
} from "npm:@supabase/supabase-js@2";

const SUPABASE_URL =
    Deno.env.get("SUPABASE_URL")!;

const SUPABASE_ANON_KEY =
    Deno.env.get("SUPABASE_ANON_KEY")!;

const APP_URL =
    Deno.env.get("APP_URL") ||
    "https://forklift.warehousejobz.com";

const corsHeaders = {

    "Access-Control-Allow-Origin":
        new URL(APP_URL).origin,

    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",

    "Access-Control-Allow-Methods":
        "POST, OPTIONS",

    "Vary":
        "Origin"
};

function json(

    body: unknown,

    status = 200

) {

    return new Response(

        JSON.stringify(body),

        {

            status,

            headers: {

                ...corsHeaders,

                "Content-Type":
                    "application/json",

                "Cache-Control":
                    "no-store",

                "Pragma":
                    "no-cache"
            }
        }
    );
}

Deno.serve(async (req) => {

    if (req.method === "OPTIONS") {

        return new Response(

            null,

            {
                headers: corsHeaders
            }
        );
    }

    if (req.method !== "POST") {

        return json(

            {
                error:
                    "Method not allowed."
            },

            405
        );
    }

    try {

        const authorization =
            req.headers.get("Authorization");

        if (
            !authorization?.startsWith("Bearer ")
        ) {

            return json(

                {
                    error:
                        "Recruiter sign-in required."
                },

                401
            );
        }

        const client = createClient(

            SUPABASE_URL,

            SUPABASE_ANON_KEY,

            {

                global: {

                    headers: {

                        Authorization:
                            authorization
                    }
                },

                auth: {

                    persistSession: false,

                    autoRefreshToken: false
                }
            }
        );

        const {

            data: { user },

            error: authError

        } = await client.auth.getUser();

        if (authError || !user) {

            return json(

                {
                    error:
                        "Invalid recruiter session."
                },

                401
            );
        }

        const raw = await req.text();

        if (raw.length > 2000) {

            return json(

                {
                    error:
                        "Request too large."
                },

                413
            );
        }

        const body =
            JSON.parse(raw);

        const opportunityId =
            String(
                body.opportunity_id || ""
            );

        if (
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
                .test(opportunityId)
        ) {

            return json(

                {
                    error:
                        "Invalid opportunity ID."
                },

                400
            );
        }

        // Database independently verifies:
        //
        // 1. Authenticated recruiter ownership
        // 2. Successful payment
        // 3. Candidate approval
        // 4. Active contact entitlement
        // 5. Candidate contact sharing preferences
        // 6. Recruiter suspension status
        //
        // Every successful access is logged.

        const {

            data,

            error

        } = await client.rpc(

            "get_unlocked_candidate",

            {

                p_opportunity_id:
                    opportunityId
            }
        );

        if (error || !data) {

            return json(

                {

                    error:

                        "Contact information is unavailable. Payment and candidate approval are required."

                },

                403
            );
        }

        return json({

            success: true,

            candidate: data

        });

    } catch (error) {

        console.error(

            "Candidate access failed:",

            error instanceof Error
                ? error.message
                : "Unknown error"
        );

        return json(

            {
                error:
                    "Unable to access candidate information."
            },

            400
        );
    }
});
