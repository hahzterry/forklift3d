
// =========================================================
// WAREHOUSE JOBZ SIMULATOR
// Stripe Candidate Introduction Checkout
// =========================================================

import Stripe from "npm:stripe@17.7.0";

import {
    createClient
} from "npm:@supabase/supabase-js@2";

const SUPABASE_URL =
    Deno.env.get("SUPABASE_URL")!;

const SERVICE_ROLE_KEY =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const ANON_KEY =
    Deno.env.get("SUPABASE_ANON_KEY")!;

const STRIPE_SECRET_KEY =
    Deno.env.get("STRIPE_SECRET_KEY")!;

const APP_URL = (
    Deno.env.get("APP_URL") ||
    "https://forklift.warehousejobz.com"
).replace(/\/+$/, "");

const PRICE_CENTS = 1999;

const CURRENCY = "usd";

const stripe = new Stripe(
    STRIPE_SECRET_KEY,
    {
        httpClient:
            Stripe.createFetchHttpClient()
    }
);

const admin = createClient(
    SUPABASE_URL,
    SERVICE_ROLE_KEY,
    {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    }
);

const corsHeaders = {

    "Access-Control-Allow-Origin":
        new URL(APP_URL).origin,

    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",

    "Access-Control-Allow-Methods":
        "POST, OPTIONS",

    "Vary": "Origin"
};

function json(
    data: unknown,
    status = 200
) {

    return new Response(
        JSON.stringify(data),
        {
            status,

            headers: {

                ...corsHeaders,

                "Content-Type":
                    "application/json",

                "Cache-Control":
                    "no-store"
            }
        }
    );
}

function field(
    value: unknown,
    label: string,
    maxLength: number
) {

    const result =
        String(value ?? "").trim();

    if (
        !result ||
        result.length > maxLength
    ) {

        throw new Error(
            `Invalid ${label}.`
        );
    }

    return result;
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
            { error: "Method not allowed" },
            405
        );
    }

    try {

        // =============================================
        // AUTHENTICATE RECRUITER
        // =============================================

        const authorization =
            req.headers.get("Authorization");

        if (
            !authorization?.startsWith("Bearer ")
        ) {

            return json(
                { error: "Sign in required." },
                401
            );
        }

        const client = createClient(

            SUPABASE_URL,

            ANON_KEY,

            {
                global: {
                    headers: {
                        Authorization: authorization
                    }
                },

                auth: {
                    persistSession: false
                }
            }
        );

        const {
            data: { user },
            error: authError
        } = await client.auth.getUser();

        if (
            authError ||
            !user ||
            !user.email ||
            !user.email_confirmed_at
        ) {

            return json(
                {
                    error:
                        "A confirmed recruiter email is required."
                },
                401
            );
        }

        // =============================================
        // VALIDATE REQUEST
        // =============================================

        const raw = await req.text();

        if (raw.length > 16000) {

            return json(
                { error: "Request too large." },
                413
            );
        }

        const body = JSON.parse(raw);

        if (
            body.purchase_type !==
            "candidate_introduction"
        ) {

            return json(
                { error: "Invalid purchase type." },
                400
            );
        }

        if (body.accepted_terms !== true) {

            return json(
                {
                    error:
                        "Recruitment terms must be accepted."
                },
                400
            );
        }

        const publicId = field(

            body.candidate_public_id,

            "candidate ID",

            40

        ).toUpperCase();

        if (
            !/^WJ-[A-F0-9]{32}$/.test(publicId)
        ) {

            return json(
                { error: "Invalid candidate ID." },
                400
            );
        }

        const job = {

            company: field(
                body.company,
                "company",
                120
            ),

            job_title: field(
                body.job_title,
                "job title",
                120
            ),

            job_location: field(
                body.job_location,
                "job location",
                120
            ),

            pay_range: field(
                body.pay_range,
                "pay range",
                80
            ),

            shift: field(
                body.shift,
                "shift",
                120
            ),

            message: field(
                body.message,
                "message",
                2000
            )
        };

        // =============================================
        // CHECK CANDIDATE AVAILABILITY
        // =============================================

        const {
            data: candidate,
            error: candidateError
        } = await admin

            .from("profiles")

            .select(
                "id,public_id,public_profile,open_to_work"
            )

            .eq("public_id", publicId)

            .maybeSingle();

        if (candidateError) {
            throw candidateError;
        }

        if (
            !candidate ||
            !candidate.public_profile ||
            !candidate.open_to_work
        ) {

            return json(
                {
                    error:
                        "Candidate is not currently available."
                },
                404
            );
        }

        if (candidate.id === user.id) {

            return json(
                {
                    error:
                        "You cannot purchase your own introduction."
                },
                400
            );
        }

        const {
            data: contacts,
            error: contactError
        } = await admin

            .from("candidate_contacts")

            .select(
                "recruitment_enabled,email,phone,share_email,share_phone"
            )

            .eq("player_id", candidate.id)

            .maybeSingle();

        if (contactError) {
            throw contactError;
        }

        if (
            !contacts?.recruitment_enabled ||
            !(
                (contacts.share_email && contacts.email) ||
                (contacts.share_phone && contacts.phone)
            )
        ) {

            return json(
                {
                    error:
                        "Candidate has not enabled contact sharing."
                },
                409
            );
        }

        // =============================================
        // REGISTER RECRUITER
        // =============================================

        const {
            error: recruiterError
        } = await admin

            .from("recruiter_profiles")

            .upsert({

                id: user.id,

                company: job.company,

                business_email: user.email,

                updated_at:
                    new Date().toISOString()

            });

        if (recruiterError) {
            throw recruiterError;
        }

        const {
            data: recruiter,
            error: recruiterReadError
        } = await admin

            .from("recruiter_profiles")

            .select("suspended")

            .eq("id", user.id)

            .single();

        if (recruiterReadError) {
            throw recruiterReadError;
        }

        if (recruiter.suspended) {

            return json(
                { error: "Recruiter account suspended." },
                403
            );
        }

        // =============================================
        // BASIC CHECKOUT RATE LIMIT
        // =============================================

        const oneHourAgo =
            new Date(
                Date.now() - 3600000
            ).toISOString();

        const {
            count,
            error: countError
        } = await admin

            .from("job_opportunities")

            .select("id", {
                count: "exact",
                head: true
            })

            .eq("recruiter_id", user.id)

            .gte("created_at", oneHourAgo);

        if (countError) {
            throw countError;
        }

        if ((count || 0) >= 20) {

            return json(
                {
                    error:
                        "Checkout limit reached. Try again later."
                },
                429
            );
        }

        // =============================================
        // FIND EXISTING INTRODUCTION
        // =============================================

        const findExisting = async () => {

            const result = await admin

                .from("job_opportunities")

                .select("*")

                .eq("recruiter_id", user.id)

                .eq("candidate_id", candidate.id)

                .in(
                    "payment_status",
                    ["unpaid", "paid"]
                )

                .in(
                    "candidate_status",
                    ["pending", "accepted"]
                )

                .maybeSingle();

            if (result.error) {
                throw result.error;
            }

            return result.data;
        };

        let opportunity =
            await findExisting();

        if (!opportunity) {

            const result = await admin

                .from("job_opportunities")

                .insert({

                    recruiter_id: user.id,

                    candidate_id: candidate.id,

                    ...job,

                    amount_cents: PRICE_CENTS,

                    currency: CURRENCY,

                    payment_status: "unpaid",

                    candidate_status: "pending"

                })

                .select("*")

                .single();

            if (
                result.error?.code === "23505"
            ) {

                opportunity =
                    await findExisting();

            } else if (result.error) {

                throw result.error;

            } else {

                opportunity = result.data;
            }
        }

        if (!opportunity) {

            throw new Error(
                "Unable to create introduction."
            );
        }

        if (
            opportunity.payment_status === "paid"
        ) {

            return json({

                status:
                    opportunity.candidate_status === "accepted"

                        ? "accepted"

                        : "paid",

                opportunity_id:
                    opportunity.id

            });
        }

        // =============================================
        // REUSE EXISTING STRIPE SESSION
        // =============================================

        if (opportunity.stripe_session_id) {

            const existingSession =
                await stripe.checkout.sessions.retrieve(
                    opportunity.stripe_session_id
                );

            if (
                existingSession.status === "open" &&
                existingSession.url
            ) {

                return json({

                    status: "checkout",

                    url: existingSession.url,

                    opportunity_id:
                        opportunity.id

                });
            }

            if (
                existingSession.status === "complete"
            ) {

                return json({

                    status: "pending",

                    opportunity_id:
                        opportunity.id

                });
            }

            return json(

                {
                    error:
                        "Previous checkout expired. Contact support to reset the request."
                },

                409
            );
        }

        // =============================================
        // CREATE STRIPE CHECKOUT SESSION
        // =============================================

        const session =
            await stripe.checkout.sessions.create(

                {

                    mode: "payment",

                    payment_method_types: [
                        "card"
                    ],

                    customer_email:
                        user.email,

                    client_reference_id:
                        opportunity.id,

                    line_items: [

                        {

                            quantity: 1,

                            price_data: {

                                currency: CURRENCY,

                                unit_amount: PRICE_CENTS,

                                product_data: {

                                    name:
                                        "Warehouse Jobz Candidate Introduction",

                                    description:
                                        `Introduction request for ${publicId}. Contact sharing requires candidate approval.`

                                }
                            }
                        }
                    ],

                    metadata: {

                        purchase_type:
                            "candidate_introduction",

                        opportunity_id:
                            opportunity.id,

                        recruiter_id:
                            user.id,

                        candidate_id:
                            candidate.id
                    },

                    payment_intent_data: {

                        metadata: {

                            purchase_type:
                                "candidate_introduction",

                            opportunity_id:
                                opportunity.id
                        }
                    },

                    success_url:

                        `${APP_URL}/?recruitment=success` +

                        `&opportunity=${opportunity.id}` +

                        "&session_id={CHECKOUT_SESSION_ID}",

                    cancel_url:

                        `${APP_URL}/?recruit=${publicId}`,

                    expires_at:

                        Math.floor(Date.now() / 1000) +
                        3600
                },

                {

                    idempotencyKey:

                        `wj-introduction-${opportunity.id}`
                }
            );

        const {
            error: updateError
        } = await admin

            .from("job_opportunities")

            .update({

                stripe_session_id:
                    session.id

            })

            .eq("id", opportunity.id);

        if (updateError) {
            throw updateError;
        }

        if (!session.url) {

            throw new Error(
                "Stripe checkout URL unavailable."
            );
        }

        return json({

            success: true,

            status: "checkout",

            url: session.url,

            opportunity_id:
                opportunity.id

        });

    } catch (error) {

        console.error(
            "Checkout creation failed:",
            error instanceof Error
                ? error.message
                : "Unknown error"
        );

        return json(

            {
                error:
                    "Unable to create checkout. Check your information and try again."
            },

            400
        );
    }
});
