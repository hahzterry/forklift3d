
// =========================================================
// WAREHOUSE JOBZ SIMULATOR
// Secure Stripe Webhook
// =========================================================

import Stripe from "npm:stripe@17.7.0";

import {
    createClient
} from "npm:@supabase/supabase-js@2";

const STRIPE_SECRET_KEY =
    Deno.env.get("STRIPE_SECRET_KEY")!;

const STRIPE_WEBHOOK_SECRET =
    Deno.env.get("STRIPE_WEBHOOK_SECRET")!;

const SUPABASE_URL =
    Deno.env.get("SUPABASE_URL")!;

const SERVICE_ROLE_KEY =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const stripe = new Stripe(

    STRIPE_SECRET_KEY,

    {

        httpClient:
            Stripe.createFetchHttpClient()

    }
);

const cryptoProvider =
    Stripe.createSubtleCryptoProvider();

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

function json(
    body: unknown,
    status = 200
) {

    return new Response(

        JSON.stringify(body),

        {

            status,

            headers: {

                "Content-Type":
                    "application/json",

                "Cache-Control":
                    "no-store"
            }
        }
    );
}

function paymentIntentId(
    value: unknown
): string | null {

    if (typeof value === "string") {

        return value;
    }

    if (
        value &&
        typeof value === "object" &&
        "id" in value
    ) {

        return String(value.id);
    }

    return null;
}

async function fulfillPayment(

    event: Stripe.Event,

    session: Stripe.Checkout.Session

) {

    if (
        session.metadata?.purchase_type !==
        "candidate_introduction"
    ) {

        return;
    }

    if (
        session.payment_status !== "paid"
    ) {

        return;
    }

    const opportunityId =
        session.metadata.opportunity_id;

    const intent =
        paymentIntentId(
            session.payment_intent
        );

    if (

        !opportunityId ||

        !intent ||

        session.mode !== "payment" ||

        session.client_reference_id !==
            opportunityId ||

        session.amount_total !== 1999 ||

        session.currency !== "usd"

    ) {

        throw new Error(
            "Invalid recruitment payment."
        );
    }

    // Verify that the Stripe payment belongs to
    // the expected recruiter and candidate.

    const {

        data: opportunity,

        error: readError

    } = await admin

        .from("job_opportunities")

        .select(
            "id,recruiter_id,candidate_id,stripe_session_id"
        )

        .eq("id", opportunityId)

        .single();

    if (readError) {

        throw readError;
    }

    if (

        opportunity.recruiter_id !==
            session.metadata.recruiter_id ||

        opportunity.candidate_id !==
            session.metadata.candidate_id ||

        (

            opportunity.stripe_session_id &&

            opportunity.stripe_session_id !==
                session.id

        )

    ) {

        throw new Error(
            "Recruitment metadata mismatch."
        );
    }

    // Payment record, opportunity status and
    // event idempotency are handled atomically.

    const { error } = await admin.rpc(

        "fulfill_recruitment_payment",

        {

            p_event_id:
                event.id,

            p_opportunity_id:
                opportunityId,

            p_session_id:
                session.id,

            p_payment_intent:
                intent,

            p_amount:
                session.amount_total,

            p_currency:
                session.currency
        }
    );

    if (error) {

        throw error;
    }
}

async function revokePayment(

    event: Stripe.Event,

    intent: string,

    status: "refunded" | "disputed"

) {

    const { data, error } =
        await admin.rpc(

            "revoke_recruitment_payment",

            {

                p_event_id:
                    event.id,

                p_payment_intent:
                    intent,

                p_status:
                    status
            }
        );

    if (error) {

        throw error;
    }

    if (data?.matched === false) {

        // A refund or dispute may arrive before
        // the original payment webhook.

        const paymentIntent =
            await stripe.paymentIntents.retrieve(
                intent
            );

        if (
            paymentIntent.metadata?.purchase_type ===
            "candidate_introduction"
        ) {

            throw new Error(
                "Recruitment payment not recorded yet. Retry required."
            );
        }
    }
}

Deno.serve(async (req) => {

    if (req.method !== "POST") {

        return json(

            { error: "Method not allowed." },

            405
        );
    }

    const signature =
        req.headers.get("stripe-signature");

    if (!signature) {

        return json(

            { error: "Missing Stripe signature." },

            400
        );
    }

    const rawBody =
        await req.text();

    let event: Stripe.Event;

    // =============================================
    // VERIFY STRIPE SIGNATURE
    // =============================================

    try {

        event =
            await stripe.webhooks.constructEventAsync(

                rawBody,

                signature,

                STRIPE_WEBHOOK_SECRET,

                undefined,

                cryptoProvider
            );

    } catch (error) {

        console.error(
            "Invalid Stripe webhook signature"
        );

        return json(

            { error: "Invalid webhook signature." },

            400
        );
    }

    // =============================================
    // HANDLE VERIFIED STRIPE EVENTS
    // =============================================

    try {

        switch (event.type) {

            case "checkout.session.completed":

            case "checkout.session.async_payment_succeeded": {

                const session =
                    event.data.object as
                        Stripe.Checkout.Session;

                await fulfillPayment(

                    event,

                    session

                );

                break;
            }

            case "charge.refunded": {

                const charge =
                    event.data.object as Stripe.Charge;

                const intent =
                    paymentIntentId(
                        charge.payment_intent
                    );

                // Any refund revokes the entitlement.
                // This includes partial refunds.

                if (
                    intent &&
                    charge.amount_refunded > 0
                ) {

                    await revokePayment(

                        event,

                        intent,

                        "refunded"
                    );
                }

                break;
            }

            case "charge.dispute.created": {

                const dispute =
                    event.data.object as Stripe.Dispute;

                let intent =
                    paymentIntentId(
                        dispute.payment_intent
                    );

                if (!intent) {

                    const chargeId =
                        typeof dispute.charge === "string"

                            ? dispute.charge

                            : dispute.charge.id;

                    const charge =
                        await stripe.charges.retrieve(
                            chargeId
                        );

                    intent =
                        paymentIntentId(
                            charge.payment_intent
                        );
                }

                if (intent) {

                    await revokePayment(

                        event,

                        intent,

                        "disputed"
                    );
                }

                break;
            }

            default:

                // Ignore unrelated Stripe events.

                break;
        }

        return json({

            received: true

        });

    } catch (error) {

        console.error(

            "Stripe event processing failed:",

            event.id,

            error instanceof Error
                ? error.message
                : "Unknown error"
        );

        // A non-2xx response allows Stripe
        // to retry failed event delivery.

        return json(

            {
                error:
                    "Webhook processing failed."
            },

            500
        );
    }
});
