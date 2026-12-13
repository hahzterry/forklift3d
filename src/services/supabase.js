
import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL;

const KEY =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseEnabled = Boolean(URL && KEY);

export const supabase = supabaseEnabled
    ? createClient(URL, KEY, {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
        },
    })
    : null;

export const GAME_URL = (
    import.meta.env.VITE_PUBLIC_GAME_URL ||
    window.location.origin
).replace(/\/+$/, '');

function client() {

    if (!supabase) {
        throw new Error(
            'Online services are not configured.'
        );
    }

    return supabase;
}

function unwrap(result) {

    if (result.error) {
        throw result.error;
    }

    return result.data;
}

export function normalizeUsername(value) {

    return String(value || '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 30);
}

// =========================================================
// AUTHENTICATION
// =========================================================

export async function getUser() {

    if (!supabase) return null;

    const { data, error } =
        await supabase.auth.getSession();

    if (error) throw error;

    return data.session?.user || null;
}

export async function requireUser() {

    const user = await getUser();

    if (!user) {
        throw new Error(
            'Sign in to your Warehouse Jobz account first.'
        );
    }

    return user;
}

export async function signIn(email) {

    const address = String(email || '').trim();

    if (!address.includes('@')) {
        throw new Error('Enter a valid email address.');
    }

    return unwrap(
        await client().auth.signInWithOtp({
            email: address,
            options: {
                shouldCreateUser: true,
                emailRedirectTo: `${GAME_URL}/`,
            },
        })
    );
}

export async function signOut() {

    const { error } =
        await client().auth.signOut();

    if (error) throw error;
}

export function onAuthChange(callback) {

    if (!supabase) return () => {};

    const { data } =
        supabase.auth.onAuthStateChange(
            (event, session) => {
                callback(
                    session?.user || null,
                    event
                );
            }
        );

    return () => data.subscription.unsubscribe();
}

// =========================================================
// PLAYER PROFILES
// =========================================================

export async function getMyProfile() {

    const user = await getUser();

    if (!user) return null;

    return unwrap(
        await client()
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .maybeSingle()
    );
}

export async function saveProfile(values) {

    const user = await requireUser();

    const username = normalizeUsername(
        values.username
    );

    const displayName = String(
        values.display_name || ''
    ).trim();

    if (username.length < 3) {
        throw new Error(
            'Username must contain at least three characters.'
        );
    }

    if (
        displayName.length < 2 ||
        displayName.length > 80
    ) {
        throw new Error(
            'Enter a name between 2 and 80 characters.'
        );
    }

    const isPublic = Boolean(
        values.public_profile
    );

    const profile = {
        id: user.id,

        username,

        display_name: displayName,

        city: String(
            values.city || ''
        ).trim().slice(0, 80),

        region: String(
            values.region || ''
        ).trim().slice(0, 80),

        country: String(
            values.country || 'US'
        ).toUpperCase().slice(0, 2),

        public_profile: isPublic,

        open_to_work:
            isPublic &&
            Boolean(values.open_to_work),
    };

    const result = await client()
        .from('profiles')
        .upsert(profile, {
            onConflict: 'id',
        })
        .select()
        .single();

    if (result.error?.code === '23505') {
        throw new Error(
            'That username is already taken.'
        );
    }

    return unwrap(result);
}

export async function getPublicProfile(username) {

    const data = unwrap(
        await client().rpc(
            'get_player_profile',
            {
                p_username:
                    normalizeUsername(username),
            }
        )
    );

    return data?.[0] || null;
}

export function getProfileUrl(username) {

    return `${GAME_URL}/player/${
        encodeURIComponent(
            normalizeUsername(username)
        )
    }`;
}

// =========================================================
// SCORE SUBMISSION
// =========================================================

export async function submitScore({
    score,
    xp,
    durationSeconds,
    completedTasks,
    violations,
    certificate,
    taskVersion = 'wj-shift-v2',
    mode = 'shift',
}) {

    const user = await requireUser();

    const profile = await getMyProfile();

    if (!profile) {
        throw new Error(
            'Create your player profile before saving scores.'
        );
    }

    if (mode !== 'shift') {
        throw new Error(
            'Free Drive does not qualify for ranked scores.'
        );
    }

    if (
        !Number.isInteger(score) ||
        score < 0 ||
        score > 100
    ) {
        throw new Error('Invalid safety score.');
    }

    if (completedTasks !== 8) {
        throw new Error(
            'Complete all eight missions to submit a ranked shift.'
        );
    }

    if (
        !certificate?.hash ||
        !certificate?.record
    ) {
        throw new Error(
            'A signed simulation record is required.'
        );
    }

    const replaySize =
        new TextEncoder().encode(
            JSON.stringify(certificate)
        ).length;

    if (replaySize > 5_000_000) {
        throw new Error(
            'Simulation record exceeds the submission size limit.'
        );
    }

    const payload = {
        player_id: user.id,

        score,

        xp: Math.max(
            0,
            Math.min(1000, Math.round(xp || 0))
        ),

        duration_seconds: Math.max(
            0,
            Math.round(durationSeconds || 0)
        ),

        completed_tasks: completedTasks,

        violations: Math.max(
            0,
            Math.round(violations || 0)
        ),

        mode,
        task_version: taskVersion,

        replay: certificate,
        record_hash: certificate.hash,
    };

    const result = await client()
        .from('shift_scores')
        .insert(payload)
        .select('id, verification_status, created_at')
        .single();

    if (result.error?.code === '23505') {

        return unwrap(
            await client()
                .from('shift_scores')
                .select(
                    'id, verification_status, created_at'
                )
                .eq('player_id', user.id)
                .eq(
                    'record_hash',
                    certificate.hash
                )
                .single()
        );
    }

    return unwrap(result);
}

export async function getMyScores() {

    const user = await requireUser();

    return unwrap(
        await client()
            .from('shift_scores')
            .select(`
                id,
                score,
                xp,
                duration_seconds,
                completed_tasks,
                violations,
                verification_status,
                created_at
            `)
            .eq('player_id', user.id)
            .order('created_at', {
                ascending: false,
            })
            .limit(100)
    );
}

// =========================================================
// LEADERBOARD
// =========================================================

export async function getLeaderboard({
    region = null,
    country = null,
    openToWork = false,
    limit = 100,
} = {}) {

    return unwrap(
        await client().rpc(
            'get_leaderboard',
            {
                p_region: region,
                p_country: country,
                p_open_to_work: openToWork,
                p_limit: Math.min(
                    100,
                    Math.max(1, limit)
                ),
            }
        )
    ) || [];
}

// =========================================================
// RECRUITER INQUIRIES
// =========================================================

export async function sendRecruiterInquiry({
    username,
    company,
    message,
}) {

    const user = await requireUser();

    const candidate = unwrap(
        await client()
            .from('profiles')
            .select('id, public_profile, open_to_work')
            .eq(
                'username',
                normalizeUsername(username)
            )
            .eq('public_profile', true)
            .eq('open_to_work', true)
            .single()
    );

    if (!candidate) {
        throw new Error(
            'This player is not accepting inquiries.'
        );
    }

    return unwrap(
        await client()
            .from('recruiter_inquiries')
            .insert({
                recruiter_id: user.id,
                candidate_id: candidate.id,
                company: String(company).trim(),
                message: String(message).trim(),
            })
            .select('id, created_at')
            .single()
    );
}

export async function getMyInquiries() {

    const user = await requireUser();

    return unwrap(
        await client()
            .from('recruiter_inquiries')
            .select('*')
            .eq('candidate_id', user.id)
            .order('created_at', {
                ascending: false,
            })
            .limit(100)
    );
}

// =========================================================
// SHARE PLAYER PROFILE
// =========================================================

export async function shareMyScore(score) {

    const profile = await getMyProfile();

    if (!profile) {
        throw new Error(
            'Create your player profile to share your score.'
        );
    }

    if (!profile.public_profile) {
        throw new Error(
            'Enable your public player profile before sharing.'
        );
    }

    const url = getProfileUrl(
        profile.username
    );

    const text = [
        `${profile.display_name} scored ${score}/100`,
        'in Warehouse Jobz Forklift!',
        profile.open_to_work
            ? 'Open to warehouse opportunities.'
            : '',
        'View my verified simulation performance:',
    ].filter(Boolean).join('\n');

    if (navigator.share) {

        try {
            await navigator.share({
                title:
                    `${profile.display_name} | Warehouse Jobz Forklift`,
                text,
                url,
            });

            return {
                shared: true,
                url,
            };

        } catch (error) {

            if (error.name === 'AbortError') {
                return {
                    shared: false,
                    cancelled: true,
                    url,
                };
            }
        }
    }

    if (navigator.clipboard) {

        await navigator.clipboard.writeText(
            `${text}\n${url}`
        );

        return {
            shared: true,
            copied: true,
            url,
        };
    }

    return {
        shared: false,
        url,
    };
}

export default supabase;
