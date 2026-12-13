
/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Supabase Services & Recruitment Marketplace

   File: src/services/supabase.js
   Version: 3.0

   Play. Train. Rank. Get Hired.
   ========================================================= */

import { createClient } from '@supabase/supabase-js';

/* =========================================================
   CONFIGURATION
   ========================================================= */

const env = import.meta.env;

const key =
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_ANON_KEY;

export const SERVICE_VERSION =
    'wj-services-v3';

export const RECRUITMENT_VERSION =
    'wj-recruitment-v1';

export const RECRUITMENT_PRICE_CENTS = 1999;

export const RECRUITMENT_PRICE = 19.99;

export const RECRUITMENT_CURRENCY = 'USD';

export const MAX_REPLAY_BYTES = 5000000;

export const GAME_URL =
    env.VITE_APP_URL ||
    window.location.origin;

export const supabaseEnabled = Boolean(
    env.VITE_SUPABASE_URL && key
);

export const supabase = supabaseEnabled
    ? createClient(
        env.VITE_SUPABASE_URL,
        key,
        {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
            }
        }
    )
    : null;

/* =========================================================
   WAREHOUSE DEPARTMENTS
   ========================================================= */

export const DEPARTMENT_IDS = Object.freeze([
    'forklift',
    'picking',
    'inbound',
    'packing',
    'inventory',
    'outbound',
    'quality',
    'dock',
    'management'
]);

export const DEPARTMENT_NAMES = Object.freeze({
    forklift: 'Forklift Operations',
    picking: 'Order Picking',
    inbound: 'Inbound Receiving',
    packing: 'Packing',
    inventory: 'Inventory Control',
    outbound: 'Outbound Shipping',
    quality: 'Quality Assurance',
    dock: 'Dock & Yard Management',
    management: 'Warehouse Management'
});

export const DEPARTMENT_ICONS = Object.freeze({
    forklift: '🚜',
    picking: '📦',
    inbound: '🚚',
    packing: '📫',
    inventory: '📋',
    outbound: '🚛',
    quality: '🔍',
    dock: '🏭',
    management: '📊'
});

/* =========================================================
   RECRUITMENT STATUS
   ========================================================= */

export const PAYMENT_STATUS = Object.freeze({
    UNPAID: 'unpaid',
    PAID: 'paid',
    REFUNDED: 'refunded',
    DISPUTED: 'disputed'
});

export const CANDIDATE_STATUS = Object.freeze({
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    DECLINED: 'declined',
    EXPIRED: 'expired'
});

/* =========================================================
   DATABASE HELPERS
   ========================================================= */

const db = () => {

    if (!supabase) {

        throw new Error(
            'Online services are not configured.'
        );
    }

    return supabase;
};

const unwrap = ({ data, error }) => {

    if (error) throw error;

    return data;
};

function clean(value, max = 120) {

    return String(value ?? '')
        .trim()
        .slice(0, max);
}

function requiredText(value, label, max = 120) {

    const text = String(value ?? '').trim();

    if (!text || text.length > max) {

        throw new Error(
            `Enter a valid ${label}.`
        );
    }

    return text;
}

function integer(value, min, max, label) {

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {

        throw new Error(
            `Invalid ${label}.`
        );
    }

    const number = Number(value);

    if (
        !Number.isSafeInteger(number) ||
        number < min ||
        number > max
    ) {

        throw new Error(
            `Invalid ${label}.`
        );
    }

    return number;
}

function validateDepartment(department) {

    if (!DEPARTMENT_IDS.includes(department)) {

        throw new Error(
            'Invalid warehouse department.'
        );
    }

    return department;
}

function validateUUID(value) {

    const id = String(value || '').trim();

    if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
            .test(id)
    ) {

        throw new Error(
            'Invalid opportunity ID.'
        );
    }

    return id;
}

function validateEmail(value) {

    const email = clean(value, 254);

    if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/
            .test(email)
    ) {

        throw new Error(
            'Enter a valid email address.'
        );
    }

    return email;
}

function validatePhone(value) {

    const phone = clean(value, 40);

    if (!phone) return '';

    if (
        !/^[+\d\s().-]+$/.test(phone) ||
        phone.replace(/\D/g, '').length < 7 ||
        phone.replace(/\D/g, '').length > 15
    ) {

        throw new Error(
            'Enter a valid mobile number.'
        );
    }

    return phone;
}

function boundedLimit(value, fallback = 100) {

    return Math.max(
        1,
        Math.min(
            100,
            Math.floor(Number(value) || fallback)
        )
    );
}

export function normalizeUsername(value) {

    return clean(value, 40)
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
}

export function normalizePublicId(value) {

    return String(value ?? '')
        .trim()
        .toUpperCase();
}

export function validatePublicId(value) {

    const id = normalizePublicId(value);

    if (!/^WJ-[A-F0-9]{32}$/.test(id)) {

        throw new Error(
            'Invalid anonymous player ID.'
        );
    }

    return id;
}

export function formatPublicId(value) {

    const id = validatePublicId(value);

    // Shortened display label only.
    // Always use the full ID for API requests.

    return `${id.slice(0, 11)}…${id.slice(-4)}`;
}

export function formatMoney(
    cents = RECRUITMENT_PRICE_CENTS
) {

    return new Intl.NumberFormat(
        'en-US',
        {
            style: 'currency',
            currency: RECRUITMENT_CURRENCY
        }
    ).format(Number(cents) / 100);
}

function replaySize(value) {

    return new TextEncoder()
        .encode(JSON.stringify(value))
        .length;
}

async function invokeFunction(name, body) {

    const { data, error } =
        await db().functions.invoke(
            name,
            { body }
        );

    if (error) {

        let message =
            error.message ||
            'Request failed.';

        try {

            const details =
                await error.context?.json?.();

            message =
                details?.error ||
                details?.message ||
                message;

        } catch {
            // Preserve original error.
        }

        throw new Error(message);
    }

    if (data?.error) {

        throw new Error(data.error);
    }

    return data;
}

/* =========================================================
   AUTHENTICATION
   ========================================================= */

export async function getUser() {

    if (!supabase) return null;

    const sessionResult =
        await db().auth.getSession();

    if (sessionResult.error) {

        throw sessionResult.error;
    }

    if (!sessionResult.data.session) {

        return null;
    }

    const result =
        await db().auth.getUser();

    if (
        result.error?.name ===
        'AuthSessionMissingError'
    ) {

        return null;
    }

    return unwrap(result).user || null;
}

export async function getSession() {

    if (!supabase) return null;

    const data = unwrap(
        await db().auth.getSession()
    );

    return data.session || null;
}

export async function requireUser() {

    const user = await getUser();

    if (!user) {

        throw new Error(
            'Sign in to continue.'
        );
    }

    return user;
}

export async function isAuthenticated() {

    return Boolean(
        await getUser()
    );
}

export async function signIn(
    email,
    options = {}
) {

    email = validateEmail(email);

    const redirect = new URL(
        '/',
        window.location.origin
    );

    // Preserve approved application routes
    // after magic-link authentication.

    if (options.recruit) {

        redirect.searchParams.set(
            'recruit',
            validatePublicId(options.recruit)
        );
    }

    if (
        options.dashboard === 'recruiter' ||
        options.dashboard === 'candidate'
    ) {

        redirect.searchParams.set(
            'dashboard',
            options.dashboard
        );
    }

    return unwrap(

        await db().auth.signInWithOtp({

            email,

            options: {

                emailRedirectTo:
                    redirect.href
            }
        })
    );
}

export async function signOut() {

    if (!supabase) return;

    return unwrap(
        await db().auth.signOut()
    );
}

export function onAuthChange(callback) {

    if (!supabase) return () => {};

    const { data } =
        db().auth.onAuthStateChange(
            (event, session) => {

                // Run outside the auth callback
                // to avoid nested auth operations.

                queueMicrotask(() => {

                    callback(
                        session?.user || null,
                        event
                    );
                });
            }
        );

    return () =>
        data.subscription.unsubscribe();
}

/* =========================================================
   PRIVATE PLAYER PROFILES
   ========================================================= */

export async function getMyProfile() {

    const user = await getUser();

    if (!user) return null;

    return unwrap(

        await db()

            .from('profiles')

            .select('*')

            .eq('id', user.id)

            .maybeSingle()
    );
}

export async function saveProfile(values) {

    const user = await requireUser();

    const username =
        normalizeUsername(values.username);

    if (
        username.length < 3 ||
        username.length > 40
    ) {

        throw new Error(
            'Username must contain 3–40 letters, numbers or hyphens.'
        );
    }

    const profile = {

        id: user.id,

        username,

        display_name:
            clean(values.display_name, 80),

        city:
            clean(values.city, 80),

        region:
            clean(values.region, 80)
                .toUpperCase(),

        country:
            clean(values.country || 'US', 2)
                .toUpperCase(),

        warehouse:
            clean(values.warehouse, 120),

        public_profile:
            Boolean(values.public_profile),

        open_to_work:
            Boolean(values.public_profile) &&
            Boolean(values.open_to_work)
    };

    // Preserve an existing metro area when
    // an older profile form does not send it.

    if (values.metro_area !== undefined) {

        profile.metro_area =
            clean(values.metro_area, 80);
    }

    if (
        profile.display_name.length < 2 ||
        !profile.city ||
        !profile.region ||
        !/^[A-Z]{2}$/.test(profile.country)
    ) {

        throw new Error(
            'Enter your name, city, state and two-letter country code.'
        );
    }

    // Do not allow the browser to assign
    // or modify public_id.

    return unwrap(

        await db()

            .from('profiles')

            .upsert(profile)

            .select()

            .single()
    );
}

export async function updateProfileVisibility(
    isPublic
) {

    const user = await requireUser();

    const updates = {

        public_profile:
            Boolean(isPublic)
    };

    if (!isPublic) {

        updates.open_to_work = false;
    }

    return unwrap(

        await db()

            .from('profiles')

            .update(updates)

            .eq('id', user.id)

            .select()

            .single()
    );
}

/* =========================================================
   ANONYMOUS PUBLIC PROFILES
   ========================================================= */

function protectedProfile(row) {

    if (!row) return null;

    // Explicit field allowlist.
    // Never forward private profile fields.

    return {

        public_id:
            validatePublicId(row.public_id),

        metro_area:
            clean(row.metro_area, 80),

        region:
            clean(row.region, 80),

        country:
            clean(row.country, 2),

        open_to_work:
            Boolean(row.open_to_work)
    };
}

export async function getPublicProfile(publicId) {

    const id = validatePublicId(publicId);

    const rows = unwrap(

        await db().rpc(

            'get_player_profile',

            {

                p_username: id
            }
        )
    );

    return protectedProfile(
        rows?.[0]
    );
}

export function getProfileUrl(publicId) {

    const id =
        validatePublicId(publicId);

    return new URL(

        '/player/' +
        encodeURIComponent(id),

        window.location.origin

    ).href;
}

export function getRecruitmentUrl(publicId) {

    const url = new URL(
        '/',
        window.location.origin
    );

    url.searchParams.set(
        'recruit',
        validatePublicId(publicId)
    );

    return url.href;
}

/* =========================================================
   UNIVERSAL DEPARTMENT LEADERBOARD
   ========================================================= */

export async function getLeaderboard({

    department = 'forklift',

    mission = null,

    region = null,

    country = null,

    openToWork = false,

    limit = 100

} = {}) {

    validateDepartment(department);

    const rows = unwrap(

        await db().rpc(

            'get_department_leaderboard',

            {

                p_department:
                    department,

                p_mission:
                    mission
                        ? clean(mission, 100)
                        : null,

                p_region:
                    region
                        ? clean(region, 80)
                            .toUpperCase()
                        : null,

                p_country:
                    country
                        ? clean(country, 2)
                            .toUpperCase()
                        : null,

                p_open_to_work:
                    Boolean(openToWork),

                p_limit:
                    boundedLimit(limit)
            }
        )
    ) || [];

    return rows.map(row => ({

        ...protectedProfile(row),

        rank:
            Number(row.rank) || 0,

        department:
            row.department,

        mission_id:
            row.mission_id,

        best_competitive_score:
            Number(
                row.best_competitive_score
            ) || 0,

        best_accuracy:
            Number(
                row.best_accuracy
            ) || 0,

        best_duration_seconds:
            Number(
                row.best_duration_seconds
            ) || 0,

        completed_missions:
            Number(
                row.completed_missions
            ) || 0,

        total_xp:
            Number(row.total_xp) || 0
    }));
}

/* =========================================================
   LEGACY LEADERBOARD COMPATIBILITY

   The old public RPC exposed identifiable
   player information.

   Redirect older callers to the anonymous
   competitive forklift leaderboard.

   Scores remain on the competitive scale.
   ========================================================= */

export async function getLegacyLeaderboard({

    region = null,

    country = null,

    openToWork = false

} = {}) {

    return getLeaderboard({

        department: 'forklift',

        region,

        country,

        openToWork
    });
}

/* =========================================================
   RECRUITER CANDIDATE DISCOVERY
   ========================================================= */

export async function getAvailableCandidates({

    department = 'forklift',

    mission = null,

    region = null,

    country = null,

    limit = 100

} = {}) {

    return getLeaderboard({

        department,

        mission,

        region,

        country,

        limit,

        openToWork: true
    });
}

export async function getCandidateProfile(
    publicId
) {

    const profile =
        await getPublicProfile(publicId);

    if (!profile) {

        throw new Error(
            'Candidate profile unavailable.'
        );
    }

    const skills =
        await getSkillsPassport(publicId);

    return {

        ...profile,

        skills,

        recruitment_price_cents:
            RECRUITMENT_PRICE_CENTS,

        recruitment_price:
            formatMoney(),

        identity_protected: true
    };
}

/* =========================================================
   FORKLIFT SCORE SUBMISSION
   ========================================================= */

export async function submitScore(run) {

    if (
        run?.department &&
        run.department !== 'forklift'
    ) {

        return submitDepartmentScore(run);
    }

    await requireUser();

    if (

        run?.mode !== 'shift' ||

        !run.certificate?.hash ||

        run.completed !== 8 ||

        run.version !== 'wj-shift-v2'

    ) {

        throw new Error(
            'A completed signed v2 forklift shift is required.'
        );
    }

    if (
        replaySize(run.certificate) >
        MAX_REPLAY_BYTES
    ) {

        throw new Error(
            'Replay exceeds the submission size limit.'
        );
    }

    // The server determines verification status.
    // Never trust a browser-provided verified flag.

    const payload = { ...run };

    delete payload.verification_status;

    delete payload.verificationStatus;

    delete payload.player_id;

    return invokeFunction(

        'submit-score',

        payload
    );
}

/* =========================================================
   DEPARTMENT SCORE SUBMISSION
   ========================================================= */

export async function submitDepartmentScore(run) {

    await requireUser();

    const department =
        validateDepartment(run?.department);

    if (department === 'forklift') {

        return submitScore(run);
    }

    if (department !== 'picking') {

        throw new Error(
            'This department is not available yet.'
        );
    }

    if (

        !run.missionId ||

        !run.scoringVersion ||

        !run.replay

    ) {

        throw new Error(
            'Mission result is incomplete.'
        );
    }

    const totalOrders = integer(

        run.totalOrders,

        1,

        10000,

        'total orders'
    );

    const completedOrders = integer(

        run.completedOrders,

        0,

        totalOrders,

        'completed orders'
    );

    if (completedOrders !== totalOrders) {

        throw new Error(
            'Complete the mission before saving your score.'
        );
    }

    const replay = run.replay;

    const replayJson =
        JSON.stringify(replay);

    if (
        new TextEncoder()
            .encode(replayJson).length >
        MAX_REPLAY_BYTES
    ) {

        throw new Error(
            'Mission replay is too large.'
        );
    }

    if (!crypto.subtle) {

        throw new Error(
            'Secure HTTPS access is required to save results.'
        );
    }

    const digest =
        await crypto.subtle.digest(

            'SHA-256',

            new TextEncoder()
                .encode(replayJson)
        );

    const recordHash =
        Array.from(new Uint8Array(digest))

            .map(byte =>
                byte.toString(16)
                    .padStart(2, '0')
            )

            .join('');

    const payload = {

        department,

        mission_id:
            clean(run.missionId, 100),

        scoring_version:
            clean(run.scoringVersion, 100),

        scenario_seed:
            String(run.scenarioSeed ?? ''),

        difficulty:
            clean(
                run.difficulty || 'beginner',
                30
            ),

        competitive_score:

            integer(
                run.competitiveScore,
                0,
                10000,
                'competitive score'
            ),

        accuracy:

            integer(
                run.accuracy,
                0,
                100,
                'accuracy'
            ),

        xp:

            integer(
                run.xp,
                0,
                10000,
                'XP'
            ),

        duration_seconds:

            integer(

                Math.max(
                    1,
                    Math.round(run.elapsedSeconds)
                ),

                1,

                86400,

                'duration'
            ),

        completed_tasks:
            completedOrders,

        total_tasks:
            totalOrders,

        units_processed:

            integer(
                run.unitsPicked ?? 0,
                0,
                1000000,
                'units processed'
            ),

        errors:

            integer(
                run.errors ?? 0,
                0,
                1000000,
                'errors'
            ),

        ranked_eligible:
            Boolean(run.rankedEligible),

        player_rank:
            clean(run.rank, 80),

        score_breakdown:
            run.breakdown || {},

        achievements:
            run.achievements || [],

        performance_metrics: {

            linesPerHour:
                Number(run.linesPerHour) || 0,

            unitsPerHour:
                Number(run.unitsPerHour) || 0,

            locationErrors:
                Number(run.locationErrors) || 0,

            productErrors:
                Number(run.productErrors) || 0,

            quantityErrors:
                Number(run.quantityErrors) || 0
        },

        replay,

        record_hash:
            recordHash
    };

    // This existing RPC must insert pending
    // results only. A hash is not proof
    // of legitimate gameplay.

    return unwrap(

        await db().rpc(

            'submit_department_result',

            {

                p_result: payload
            }
        )
    );
}

/* =========================================================
   PRIVATE TRAINING HISTORY
   ========================================================= */

export async function getMyTrainingHistory({

    department = null,

    limit = 50

} = {}) {

    const user = await requireUser();

    let query = db()

        .from('department_scores')

        .select(`

            id,

            department,

            mission_id,

            competitive_score,

            accuracy,

            xp,

            duration_seconds,

            completed_tasks,

            total_tasks,

            errors,

            verification_status,

            created_at

        `)

        .eq('player_id', user.id)

        .order('created_at', {

            ascending: false
        })

        .limit(
            boundedLimit(limit, 50)
        );

    if (department) {

        query = query.eq(

            'department',

            validateDepartment(department)
        );
    }

    return unwrap(await query) || [];
}

export async function getMyScores() {

    const user = await requireUser();

    return unwrap(

        await db()

            .from('shift_scores')

            .select(`

                id,

                score,

                xp,

                duration_seconds,

                verification_status,

                created_at

            `)

            .eq('player_id', user.id)

            .order('created_at', {

                ascending: false
            })

            .limit(100)

    ) || [];
}

/* =========================================================
   WAREHOUSE SKILLS PASSPORT
   ========================================================= */

export async function getSkillsPassport(publicId) {

    const id =
        validatePublicId(publicId);

    const rows = unwrap(

        await db().rpc(

            'get_player_skills',

            {

                p_username: id
            }
        )
    ) || [];

    return rows.map(row => ({

        department:
            row.department,

        best_competitive_score:
            Number(
                row.best_competitive_score
            ) || 0,

        average_accuracy:
            Number(
                row.average_accuracy
            ) || 0,

        completed_missions:
            Number(
                row.completed_missions
            ) || 0,

        total_xp:
            Number(row.total_xp) || 0,

        best_duration_seconds:
            Number(
                row.best_duration_seconds
            ) || 0,

        last_completed_at:
            row.last_completed_at || null
    }));
}

export async function getMySkillsPassport() {

    const profile =
        await getMyProfile();

    if (!profile?.public_id) {

        return [];
    }

    return getSkillsPassport(
        profile.public_id
    );
}

/* =========================================================
   PRIVATE CANDIDATE CONTACT SETTINGS
   ========================================================= */

export async function getCandidateContactSettings() {

    const user = await requireUser();

    const settings = unwrap(

        await db()

            .from('candidate_contacts')

            .select('*')

            .eq('player_id', user.id)

            .maybeSingle()
    );

    return settings || {

        player_id: user.id,

        email: user.email || '',

        phone: '',

        share_email: true,

        share_phone: false,

        share_warehouse: false,

        recruitment_enabled: false
    };
}

export async function getContactSettings() {

    return getCandidateContactSettings();
}

export async function saveCandidateContactSettings(
    values
) {

    const user = await requireUser();

    const profile =
        await getMyProfile();

    if (!profile) {

        throw new Error(
            'Create your player profile first.'
        );
    }

    const previous =
        await getCandidateContactSettings();

    const merged = {

        ...previous,

        ...values
    };

    const email =
        clean(merged.email, 254);

    const phone =
        validatePhone(merged.phone);

    if (email) {

        validateEmail(email);
    }

    const enabled =
        Boolean(
            merged.recruitment_enabled
        );

    const shareEmail =
        Boolean(merged.share_email);

    const sharePhone =
        Boolean(merged.share_phone);

    if (

        enabled &&

        !(

            (shareEmail && email) ||

            (sharePhone && phone)

        )

    ) {

        throw new Error(
            'Enable at least one valid contact method.'
        );
    }

    const payload = {

        player_id:
            user.id,

        email,

        phone,

        share_email:
            shareEmail,

        share_phone:
            sharePhone,

        share_warehouse:
            Boolean(
                merged.share_warehouse
            ),

        recruitment_enabled:
            enabled,

        updated_at:
            new Date().toISOString()
    };

    const settings = unwrap(

        await db()

            .from('candidate_contacts')

            .upsert(payload)

            .select()

            .single()
    );

    const profileUpdates = {

        open_to_work:
            enabled &&
            Boolean(profile.public_profile)
    };

    if (values.metro_area !== undefined) {

        profileUpdates.metro_area =
            clean(values.metro_area, 80);
    }

    unwrap(

        await db()

            .from('profiles')

            .update(profileUpdates)

            .eq('id', user.id)
    );

    return settings;
}

export async function saveContactSettings(values) {

    return saveCandidateContactSettings(values);
}

export async function setOpenToWork(enabled) {

    const user = await requireUser();

    const profile =
        await getMyProfile();

    if (!profile) {

        throw new Error(
            'Create your player profile first.'
        );
    }

    if (enabled && !profile.public_profile) {

        throw new Error(
            'Publish your anonymous player profile first.'
        );
    }

    if (enabled) {

        const settings =
            await getCandidateContactSettings();

        if (

            !(

                (
                    settings.share_email &&
                    settings.email
                ) ||

                (
                    settings.share_phone &&
                    settings.phone
                )

            )

        ) {

            throw new Error(
                'Configure your private contact settings first.'
            );
        }

        await saveCandidateContactSettings({

            recruitment_enabled: true
        });

    } else {

        unwrap(

            await db()

                .from('candidate_contacts')

                .update({

                    recruitment_enabled: false,

                    updated_at:
                        new Date().toISOString()
                })

                .eq('player_id', user.id)
        );

        unwrap(

            await db()

                .from('profiles')

                .update({

                    open_to_work: false
                })

                .eq('id', user.id)
        );
    }

    return {

        success: true,

        open_to_work:
            Boolean(enabled)
    };
}

/* =========================================================
   STRIPE RECRUITMENT CHECKOUT
   ========================================================= */

export async function createRecruitmentCheckout(
    publicIdOrValues,
    values = {}
) {

    await requireUser();

    // Support both:
    //
    // createRecruitmentCheckout(publicId, values)
    //
    // createRecruitmentCheckout({
    //     candidate_public_id,
    //     company,
    //     ...
    // })

    const input =
        typeof publicIdOrValues === 'object' &&
        publicIdOrValues !== null

            ? publicIdOrValues

            : {

                ...values,

                candidate_public_id:
                    publicIdOrValues
            };

    const publicId = validatePublicId(

        input.candidate_public_id ||
        input.public_id
    );

    if (input.accepted_terms !== true) {

        throw new Error(
            'Accept the recruitment terms before continuing.'
        );
    }

    const payload = {

        purchase_type:
            'candidate_introduction',

        candidate_public_id:
            publicId,

        company:

            requiredText(
                input.company,
                'company name',
                120
            ),

        job_title:

            requiredText(
                input.job_title,
                'job title',
                120
            ),

        job_location:

            requiredText(
                input.job_location,
                'job location',
                120
            ),

        pay_range:

            requiredText(
                input.pay_range,
                'pay range',
                80
            ),

        shift:

            requiredText(
                input.shift,
                'shift',
                120
            ),

        message:

            requiredText(
                input.message,
                'recruitment message',
                2000
            ),

        accepted_terms: true
    };

    // Do not send a browser-controlled price.
    // The Edge Function sets the actual amount.

    const result = await invokeFunction(

        'create-checkout',

        payload
    );

    if (!result) {

        throw new Error(
            'Checkout could not be created.'
        );
    }

    if (result.url) {

        const checkoutUrl =
            new URL(result.url);

        if (

            checkoutUrl.protocol !== 'https:' ||

            checkoutUrl.hostname !==
                'checkout.stripe.com'

        ) {

            throw new Error(
                'Invalid Stripe checkout destination.'
            );
        }
    }

    return result;
}

/* Compatibility aliases */

export async function createCheckout(
    publicIdOrValues,
    values = {}
) {

    return createRecruitmentCheckout(

        publicIdOrValues,

        values
    );
}

export async function createCandidateCheckout(
    publicIdOrValues,
    values = {}
) {

    return createRecruitmentCheckout(

        publicIdOrValues,

        values
    );
}

export async function startRecruitmentCheckout(
    publicIdOrValues,
    values = {}
) {

    const result =
        await createRecruitmentCheckout(

            publicIdOrValues,

            values
        );

    if (

        result.status === 'checkout' &&

        result.url

    ) {

        window.location.assign(
            result.url
        );
    }

    // Existing paid or accepted requests
    // should open the recruiter dashboard
    // instead of charging the recruiter again.

    return result;
}

/* =========================================================
   PLAYER OPPORTUNITY INBOX
   ========================================================= */

export async function getMyOpportunities(
    role = 'candidate'
) {

    await requireUser();

    if (

        role !== 'candidate' &&

        role !== 'recruiter'

    ) {

        throw new Error(
            'Invalid dashboard role.'
        );
    }

    return unwrap(

        await db().rpc(

            'get_my_opportunities',

            {

                p_role: role
            }
        )
    ) || [];
}

export async function getPlayerOpportunities() {

    return getMyOpportunities(
        'candidate'
    );
}

export async function getRecruiterOpportunities() {

    return getMyOpportunities(
        'recruiter'
    );
}

export async function getRecruiterPurchases() {

    return getRecruiterOpportunities();
}

export function isOpportunityExpired(opportunity) {

    return Boolean(

        opportunity?.candidate_status ===
            CANDIDATE_STATUS.PENDING &&

        opportunity?.expires_at &&

        Date.parse(
            opportunity.expires_at
        ) <= Date.now()
    );
}

export function getOpportunityStatus(opportunity) {

    if (!opportunity) {

        return 'Unavailable';
    }

    if (
        opportunity.payment_status ===
        PAYMENT_STATUS.REFUNDED
    ) {

        return 'Refunded';
    }

    if (
        opportunity.payment_status ===
        PAYMENT_STATUS.DISPUTED
    ) {

        return 'Payment disputed';
    }

    if (
        opportunity.payment_status !==
        PAYMENT_STATUS.PAID
    ) {

        return 'Payment pending';
    }

    if (
        opportunity.candidate_status ===
        CANDIDATE_STATUS.ACCEPTED
    ) {

        return 'Introduction accepted';
    }

    if (
        opportunity.candidate_status ===
        CANDIDATE_STATUS.DECLINED
    ) {

        return 'Candidate declined';
    }

    if (

        opportunity.candidate_status ===
            CANDIDATE_STATUS.EXPIRED ||

        isOpportunityExpired(opportunity)

    ) {

        return 'Response expired';
    }

    return 'Awaiting candidate response';
}

export async function getOpportunitySummary(
    role = 'candidate'
) {

    const opportunities =
        await getMyOpportunities(role);

    return {

        total:
            opportunities.length,

        pending:

            opportunities.filter(row =>

                row.payment_status ===
                    PAYMENT_STATUS.PAID &&

                row.candidate_status ===
                    CANDIDATE_STATUS.PENDING &&

                !isOpportunityExpired(row)

            ).length,

        accepted:

            opportunities.filter(row =>

                row.payment_status ===
                    PAYMENT_STATUS.PAID &&

                row.candidate_status ===
                    CANDIDATE_STATUS.ACCEPTED

            ).length,

        declined:

            opportunities.filter(row =>

                row.candidate_status ===
                    CANDIDATE_STATUS.DECLINED

            ).length,

        expired:

            opportunities.filter(row =>

                row.candidate_status ===
                    CANDIDATE_STATUS.EXPIRED ||

                isOpportunityExpired(row)

            ).length,

        refunded:

            opportunities.filter(row =>

                row.payment_status ===
                    PAYMENT_STATUS.REFUNDED

            ).length,

        opportunities
    };
}

/* =========================================================
   CANDIDATE ACCEPT / DECLINE
   ========================================================= */

export async function respondToOpportunity(
    opportunityId,
    accept
) {

    await requireUser();

    if (typeof accept !== 'boolean') {

        throw new Error(
            'Choose whether to accept or decline.'
        );
    }

    return unwrap(

        await db().rpc(

            'respond_to_opportunity',

            {

                p_opportunity_id:
                    validateUUID(opportunityId),

                p_accept:
                    accept
            }
        )
    );
}

export async function acceptOpportunity(
    opportunityId
) {

    return respondToOpportunity(

        opportunityId,

        true
    );
}

export async function declineOpportunity(
    opportunityId
) {

    return respondToOpportunity(

        opportunityId,

        false
    );
}

/* =========================================================
   SECURE CANDIDATE CONTACT UNLOCK

   Never trust a local payment flag.

   Supabase independently verifies payment,
   ownership, consent and active entitlement.
   ========================================================= */

export async function unlockCandidate(
    opportunityId
) {

    await requireUser();

    const result = await invokeFunction(

        'unlock-candidate',

        {

            opportunity_id:
                validateUUID(opportunityId)
        }
    );

    if (!result?.candidate) {

        throw new Error(
            'Contact access is not authorized.'
        );
    }

    // Do not cache candidate contact information
    // in localStorage or sessionStorage.

    return result.candidate;
}

export async function getUnlockedCandidate(
    opportunityId
) {

    return unlockCandidate(opportunityId);
}

export async function getCandidateContact(
    opportunityId
) {

    return unlockCandidate(opportunityId);
}

/* =========================================================
   RECRUITMENT PAYMENT STATUS

   Read from the authenticated recruiter's
   dashboard. Never verify payment from
   URL query parameters alone.
   ========================================================= */

export async function getRecruitmentPaymentStatus(
    opportunityId
) {

    const id =
        validateUUID(opportunityId);

    const opportunities =
        await getRecruiterOpportunities();

    const opportunity =
        opportunities.find(
            row => row.id === id
        );

    if (!opportunity) {

        return null;
    }

    return {

        opportunity_id:
            opportunity.id,

        payment_status:
            opportunity.payment_status,

        candidate_status:
            opportunity.candidate_status,

        amount_cents:
            opportunity.amount_cents,

        status:
            getOpportunityStatus(
                opportunity
            ),

        // UI hint only. Actual authorization
        // is always checked by the server.

        can_request_contact:

            opportunity.payment_status ===
                PAYMENT_STATUS.PAID &&

            opportunity.candidate_status ===
                CANDIDATE_STATUS.ACCEPTED
    };
}

export async function verifyRecruitmentPayment(
    opportunityId
) {

    return getRecruitmentPaymentStatus(
        opportunityId
    );
}

/* =========================================================
   OPPORTUNITY POLLING

   Private RPC-based polling avoids granting
   public access to recruitment database rows.
   ========================================================= */

export function subscribeToOpportunities(

    callback,

    {

        role = 'candidate',

        interval = 30000,

        onError = null

    } = {}

) {

    let disposed = false;

    let loading = false;

    const refresh = async () => {

        if (

            disposed ||

            loading ||

            document.hidden

        ) {

            return;
        }

        loading = true;

        try {

            const opportunities =
                await getMyOpportunities(role);

            if (!disposed) {

                callback(opportunities);
            }

        } catch (error) {

            if (!disposed) {

                onError?.(error);
            }

        } finally {

            loading = false;
        }
    };

    const timer = window.setInterval(

        refresh,

        Math.max(
            10000,
            Number(interval) || 30000
        )
    );

    const visibilityHandler = () => {

        if (!document.hidden) {

            refresh();
        }
    };

    document.addEventListener(

        'visibilitychange',

        visibilityHandler
    );

    refresh();

    return () => {

        disposed = true;

        window.clearInterval(timer);

        document.removeEventListener(

            'visibilitychange',

            visibilityHandler
        );
    };
}

/* =========================================================
   ANONYMOUS SHARING

   No full names.
   No usernames.
   No exact cities.
   No employer names.
   No phone numbers.
   No email addresses.
   ========================================================= */

async function shareContent({

    title,

    text,

    url

}) {

    if (navigator.share) {

        try {

            await navigator.share({

                title,

                text,

                url
            });

            return {

                shared: true,

                copied: false,

                url
            };

        } catch (error) {

            if (
                error.name === 'AbortError'
            ) {

                return {

                    shared: false,

                    copied: false,

                    url
                };
            }
        }
    }

    if (navigator.clipboard?.writeText) {

        try {

            await navigator.clipboard.writeText(

                `${text}\n${url}`
            );

            return {

                shared: false,

                copied: true,

                url
            };

        } catch {
            // Return URL for manual copying.
        }
    }

    return {

        shared: false,

        copied: false,

        url
    };
}

export async function sharePlayerProfile(
    publicId = null
) {

    const profile = publicId

        ? await getPublicProfile(publicId)

        : await getMyProfile();

    if (!profile) {

        throw new Error(
            'Create your player profile first.'
        );
    }

    if (

        !publicId &&

        !profile.public_profile

    ) {

        throw new Error(
            'Publish your anonymous profile before sharing.'
        );
    }

    const url =
        getProfileUrl(profile.public_id);

    const text = [

        'Warehouse Jobz Skills Passport',

        'View warehouse simulation performance and training achievements.',

        'Play. Train. Rank. Get Hired.'

    ].join('\n');

    return shareContent({

        title:
            'Warehouse Jobz Skills Passport',

        text,

        url
    });
}

export async function shareMyScore(score) {

    const profile =
        await getMyProfile();

    if (!profile?.public_profile) {

        throw new Error(
            'Create and publish your anonymous player profile first.'
        );
    }

    const url =
        getProfileUrl(profile.public_id);

    const numericScore =

        typeof score === 'object' &&
        score !== null

            ? score.competitiveScore ??
                score.score ??
                0

            : score;

    const points = Number(numericScore);

    if (

        !Number.isFinite(points) ||

        points < 0 ||

        points > 10000

    ) {

        throw new Error(
            'Invalid game score.'
        );
    }

    const department =

        typeof score === 'object' &&
        score?.department

            ? DEPARTMENT_NAMES[
                score.department
            ] || 'Warehouse Operations'

            : 'Warehouse Operations';

    const text = [

        `I scored ${points.toLocaleString()} points in Warehouse Jobz Simulator!`,

        `Department: ${department}`,

        'Think you can beat my score?',

        'View my anonymous Skills Passport.'

    ].join('\n');

    return shareContent({

        title:
            'Warehouse Jobz Simulator',

        text,

        url
    });
}

export async function shareRecruitmentProfile() {

    const profile =
        await getMyProfile();

    if (!profile?.public_profile) {

        throw new Error(
            'Publish your anonymous profile first.'
        );
    }

    const publicProfile =
        await getPublicProfile(
            profile.public_id
        );

    if (!publicProfile?.open_to_work) {

        throw new Error(
            'Enable recruitment and contact sharing first.'
        );
    }

    return shareContent({

        title:
            'Warehouse Jobz — Open to Work',

        text: [

            'Warehouse candidate available for recruitment.',

            'View my warehouse simulation Skills Passport.',

            'Employers can request a secure introduction.'

        ].join('\n'),

        url:
            getRecruitmentUrl(
                profile.public_id
            )
    });
}

/* =========================================================
   RECRUITMENT ROUTE HANDLING
   ========================================================= */

export function getRecruitmentRoute() {

    const params =
        new URLSearchParams(
            window.location.search
        );

    const recruit =
        params.get('recruit');

    const paymentReturn =
        params.get('recruitment');

    const opportunity =
        params.get('opportunity');

    const dashboard =
        params.get('dashboard');

    let candidateId = null;

    let opportunityId = null;

    if (recruit) {

        try {

            candidateId =
                validatePublicId(recruit);

        } catch {
            // Ignore invalid public IDs.
        }
    }

    if (opportunity) {

        try {

            opportunityId =
                validateUUID(opportunity);

        } catch {
            // Ignore invalid opportunity IDs.
        }
    }

    return {

        candidate_public_id:
            candidateId,

        checkout_returned:
            paymentReturn === 'success',

        opportunity_id:
            opportunityId,

        dashboard:

            ['candidate', 'recruiter']
                .includes(dashboard)

                ? dashboard

                : null
    };
}

export function clearRecruitmentRoute() {

    const url =
        new URL(window.location.href);

    for (const key of [

        'recruit',

        'recruitment',

        'opportunity',

        'session_id',

        'dashboard'

    ]) {

        url.searchParams.delete(key);
    }

    window.history.replaceState(

        {},

        '',

        url.href
    );
}

/* =========================================================
   ONLINE SERVICE HEALTH CHECK
   ========================================================= */

export async function checkOnlineServices() {

    if (!supabaseEnabled) {

        return {

            configured: false,

            authenticated: false,

            version:
                SERVICE_VERSION,

            recruitment_version:
                RECRUITMENT_VERSION
        };
    }

    try {

        const user =
            await getUser();

        return {

            configured: true,

            authenticated:
                Boolean(user),

            version:
                SERVICE_VERSION,

            recruitment_version:
                RECRUITMENT_VERSION,

            recruitment_price_cents:
                RECRUITMENT_PRICE_CENTS
        };

    } catch {

        return {

            configured: true,

            authenticated: false,

            error:
                'Unable to validate authentication.',

            version:
                SERVICE_VERSION
        };
    }
}

/* =========================================================
   DEFAULT SERVICE EXPORT
   ========================================================= */
/* =========================================================
   RECRUITER AUTHENTICATION & CHECKOUT COMPATIBILITY
   ========================================================= */

export async function signInRecruiter(
    email,
    publicId = null
) {

    return signIn(email, {

        recruit: publicId,

        dashboard: publicId
            ? undefined
            : 'recruiter'
    });
}

export async function createRecruiterCheckout(
    publicIdOrValues,
    values = {}
) {

    return createRecruitmentCheckout(
        publicIdOrValues,
        values
    );
} 

export default {

    signInRecruiter,

    createRecruiterCheckout,

    supabase,

    supabaseEnabled,

    SERVICE_VERSION,

    RECRUITMENT_VERSION,

    RECRUITMENT_PRICE,

    RECRUITMENT_PRICE_CENTS,

    RECRUITMENT_CURRENCY,

    DEPARTMENT_IDS,

    DEPARTMENT_NAMES,

    DEPARTMENT_ICONS,

    PAYMENT_STATUS,

    CANDIDATE_STATUS,

    getUser,

    getSession,

    requireUser,

    isAuthenticated,

    signIn,

    signOut,

    onAuthChange,

    normalizeUsername,

    normalizePublicId,

    validatePublicId,

    formatPublicId,

    formatMoney,

    getMyProfile,

    saveProfile,

    updateProfileVisibility,

    getPublicProfile,

    getProfileUrl,

    getRecruitmentUrl,

    getLeaderboard,

    getLegacyLeaderboard,

    getAvailableCandidates,

    getCandidateProfile,

    submitScore,

    submitDepartmentScore,

    getMyTrainingHistory,

    getMyScores,

    getSkillsPassport,

    getMySkillsPassport,

    getCandidateContactSettings,

    saveCandidateContactSettings,

    getContactSettings,

    saveContactSettings,

    setOpenToWork,

    createCheckout,

    createCandidateCheckout,

    createRecruitmentCheckout,

    startRecruitmentCheckout,

    getMyOpportunities,

    getPlayerOpportunities,

    getRecruiterOpportunities,

    getRecruiterPurchases,

    getOpportunitySummary,

    getOpportunityStatus,

    isOpportunityExpired,

    respondToOpportunity,

    acceptOpportunity,

    declineOpportunity,

    unlockCandidate,

    getUnlockedCandidate,

    getCandidateContact,

    getRecruitmentPaymentStatus,

    verifyRecruitmentPayment,

    subscribeToOpportunities,

    sharePlayerProfile,

    shareMyScore,

    shareRecruitmentProfile,

    getRecruitmentRoute,

    clearRecruitmentRoute,

    checkOnlineServices
};
