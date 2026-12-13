
-- =========================================================
-- WAREHOUSE JOBZ SIMULATOR
-- Recruitment Marketplace
-- supabase/recruitment-migration.sql
-- =========================================================

begin;

-- =========================================================
-- 1. ANONYMOUS PLAYER IDENTITIES
-- =========================================================

alter table public.profiles
add column if not exists public_id text;

alter table public.profiles
add column if not exists metro_area
text not null default '';

update public.profiles
set public_id =
    'WJ-' ||
    upper(
        replace(
            gen_random_uuid()::text,
            '-',
            ''
        )
    )
where public_id is null;

alter table public.profiles
alter column public_id
set default (
    'WJ-' ||
    upper(
        replace(
            gen_random_uuid()::text,
            '-',
            ''
        )
    )
);

alter table public.profiles
alter column public_id set not null;

create unique index if not exists
profiles_public_id_unique
on public.profiles(public_id);

-- Prevent players from changing their anonymous ID.

create or replace function public.wj_protect_public_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin

    if tg_op = 'INSERT' then

        new.public_id :=
            'WJ-' ||
            upper(
                replace(
                    gen_random_uuid()::text,
                    '-',
                    ''
                )
            );

    elsif new.public_id is distinct from old.public_id then

        raise exception 'Public player ID cannot be changed';

    end if;

    return new;

end;
$$;

drop trigger if exists
wj_protect_public_id_trigger
on public.profiles;

create trigger wj_protect_public_id_trigger
before insert or update
on public.profiles
for each row
execute function public.wj_protect_public_id();

-- =========================================================
-- 2. PROTECT EXISTING PLAYER IDENTITIES
-- =========================================================

alter table public.profiles
enable row level security;

-- Restrictive policy overrides older permissive
-- public-profile SELECT policies.

drop policy if exists
"Private player identities"
on public.profiles;

create policy "Private player identities"
on public.profiles
as restrictive
for select
to anon, authenticated
using (
    id = (select auth.uid())
);

drop policy if exists
"Players read own private profile"
on public.profiles;

create policy "Players read own private profile"
on public.profiles
for select
to authenticated
using (
    id = (select auth.uid())
);

revoke select
on public.profiles
from anon;

grant select
on public.profiles
to authenticated;

-- =========================================================
-- 3. PRIVATE CANDIDATE CONTACT INFORMATION
-- =========================================================

create table if not exists public.candidate_contacts (

    player_id uuid primary key
        references public.profiles(id)
        on delete cascade,

    email text not null default '',

    phone text not null default '',

    share_email boolean not null default true,

    share_phone boolean not null default false,

    share_warehouse boolean not null default false,

    recruitment_enabled boolean not null default false,

    updated_at timestamptz not null default now(),

    check (length(email) <= 254),

    check (length(phone) <= 40)

);

-- =========================================================
-- 4. RECRUITER PROFILES
-- =========================================================

create table if not exists public.recruiter_profiles (

    id uuid primary key
        references auth.users(id)
        on delete cascade,

    company text not null,

    business_email text not null,

    verified boolean not null default false,

    suspended boolean not null default false,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now()

);

-- =========================================================
-- 5. CANDIDATE INTRODUCTION REQUESTS
-- =========================================================

create table if not exists public.job_opportunities (

    id uuid primary key
        default gen_random_uuid(),

    recruiter_id uuid not null
        references auth.users(id),

    candidate_id uuid not null
        references public.profiles(id),

    company text not null,

    job_title text not null,

    job_location text not null,

    pay_range text not null,

    shift text not null,

    message text not null,

    amount_cents integer not null default 1999
        check (amount_cents = 1999),

    currency text not null default 'usd'
        check (currency = 'usd'),

    payment_status text not null default 'unpaid'
        check (
            payment_status in (
                'unpaid',
                'paid',
                'refunded',
                'disputed'
            )
        ),

    candidate_status text not null default 'pending'
        check (
            candidate_status in (
                'pending',
                'accepted',
                'declined',
                'expired'
            )
        ),

    stripe_session_id text unique,

    stripe_payment_intent text unique,

    terms_version text not null default 'wj-recruitment-v1',

    terms_accepted_at timestamptz not null default now(),

    paid_at timestamptz,

    responded_at timestamptz,

    expires_at timestamptz,

    created_at timestamptz not null default now(),

    check (recruiter_id <> candidate_id)

);

-- One active introduction per recruiter/candidate pair.

create unique index if not exists
job_opportunities_active_pair_idx

on public.job_opportunities (
    recruiter_id,
    candidate_id
)

where payment_status in ('unpaid', 'paid')
and candidate_status in ('pending', 'accepted');

create index if not exists
job_opportunities_candidate_idx

on public.job_opportunities (
    candidate_id,
    created_at desc
);

create index if not exists
job_opportunities_recruiter_idx

on public.job_opportunities (
    recruiter_id,
    created_at desc
);

-- =========================================================
-- 6. STRIPE PAYMENT RECORDS
-- =========================================================

create table if not exists public.recruiter_payments (

    id uuid primary key
        default gen_random_uuid(),

    opportunity_id uuid not null unique
        references public.job_opportunities(id),

    recruiter_id uuid not null
        references auth.users(id),

    stripe_session_id text not null unique,

    stripe_payment_intent text not null unique,

    amount_cents integer not null,

    currency text not null,

    status text not null default 'paid'
        check (
            status in (
                'paid',
                'refunded',
                'disputed'
            )
        ),

    created_at timestamptz not null default now()

);

-- =========================================================
-- 7. PAYMENT ENTITLEMENTS
-- =========================================================

create table if not exists public.candidate_unlocks (

    id uuid primary key
        default gen_random_uuid(),

    opportunity_id uuid not null unique
        references public.job_opportunities(id),

    recruiter_id uuid not null
        references auth.users(id),

    candidate_id uuid not null
        references public.profiles(id),

    granted_at timestamptz not null default now(),

    revoked_at timestamptz

);

-- =========================================================
-- 8. WEBHOOK IDEMPOTENCY
-- =========================================================

create table if not exists public.stripe_events (

    event_id text primary key,

    event_type text not null,

    processed_at timestamptz not null default now()

);

-- =========================================================
-- 9. CONTACT ACCESS AUDIT LOG
-- =========================================================

create table if not exists public.contact_access_logs (

    id uuid primary key
        default gen_random_uuid(),

    opportunity_id uuid not null
        references public.job_opportunities(id),

    recruiter_id uuid not null
        references auth.users(id),

    candidate_id uuid not null
        references public.profiles(id),

    accessed_at timestamptz not null default now()

);

-- =========================================================
-- 10. ROW LEVEL SECURITY
-- =========================================================

alter table public.candidate_contacts
enable row level security;

alter table public.recruiter_profiles
enable row level security;

alter table public.job_opportunities
enable row level security;

alter table public.recruiter_payments
enable row level security;

alter table public.candidate_unlocks
enable row level security;

alter table public.stripe_events
enable row level security;

alter table public.contact_access_logs
enable row level security;

revoke all on

    public.candidate_contacts,
    public.recruiter_profiles,
    public.job_opportunities,
    public.recruiter_payments,
    public.candidate_unlocks,
    public.stripe_events,
    public.contact_access_logs

from public, anon, authenticated;

grant select, insert, update, delete on

    public.candidate_contacts,
    public.recruiter_profiles,
    public.job_opportunities,
    public.recruiter_payments,
    public.candidate_unlocks,
    public.stripe_events,
    public.contact_access_logs

to service_role;

-- =========================================================
-- 11. CANDIDATES MANAGE THEIR OWN CONTACT SETTINGS
-- =========================================================

drop policy if exists
"Candidate owns contact settings"
on public.candidate_contacts;

create policy "Candidate owns contact settings"

on public.candidate_contacts

for all

to authenticated

using (
    player_id = (select auth.uid())
)

with check (
    player_id = (select auth.uid())
);

grant select, insert, update
on public.candidate_contacts
to authenticated;

-- =========================================================
-- 12. REPLACE IDENTIFIABLE PUBLIC RPCS
-- =========================================================

drop function if exists
public.get_department_leaderboard(
    text,
    text,
    text,
    text,
    boolean,
    integer
);

create function public.get_department_leaderboard(

    p_department text default 'forklift',

    p_mission text default null,

    p_region text default null,

    p_country text default null,

    p_open_to_work boolean default false,

    p_limit integer default 100

)

returns table (

    rank bigint,

    public_id text,

    metro_area text,

    region text,

    country text,

    open_to_work boolean,

    department text,

    mission_id text,

    best_competitive_score integer,

    best_accuracy integer,

    best_duration_seconds integer,

    completed_missions bigint,

    total_xp bigint

)

language sql
stable
security definer
set search_path = ''

as $$

with eligible as (

    select

        r.*,

        p.public_id,

        p.metro_area,

        p.region,

        p.country,

        (
            p.open_to_work
            and coalesce(
                c.recruitment_enabled,
                false
            )
            and (
                (
                    c.share_email
                    and c.email <> ''
                )
                or
                (
                    c.share_phone
                    and c.phone <> ''
                )
            )
        ) as available_for_work

    from public.wj_verified_competitive_results r

    join public.profiles p
        on p.id = r.player_id

    left join public.candidate_contacts c
        on c.player_id = p.id

    where

        p.public_profile = true

        and r.ranked_eligible = true

        and r.department = p_department

        and (

            p_mission is null

            or r.mission_id = p_mission

        )

        and (

            p_region is null

            or upper(p.region) = upper(p_region)

        )

        and (

            p_country is null

            or upper(p.country) = upper(p_country)

        )

        and (

            not coalesce(p_open_to_work, false)

            or (

                p.open_to_work

                and coalesce(
                    c.recruitment_enabled,
                    false
                )

                and (
                    (c.share_email and c.email <> '')
                    or
                    (c.share_phone and c.phone <> '')
                )

            )

        )

),

totals as (

    select

        e.player_id,

        count(*) as missions,

        sum(e.xp)::bigint as xp

    from eligible e

    group by e.player_id

),

best as (

    select distinct on (e.player_id)

        e.*

    from eligible e

    order by

        e.player_id,

        e.competitive_score desc,

        e.accuracy desc,

        e.duration_seconds asc,

        e.id

)

select

    row_number() over (

        order by

            b.competitive_score desc,

            b.accuracy desc,

            b.duration_seconds asc,

            b.id

    ),

    b.public_id,

    b.metro_area,

    b.region,

    b.country,

    b.available_for_work,

    b.department,

    b.mission_id,

    b.competitive_score,

    b.accuracy,

    b.duration_seconds,

    t.missions,

    t.xp

from best b

join totals t
    on t.player_id = b.player_id

order by

    b.competitive_score desc,

    b.accuracy desc,

    b.duration_seconds asc,

    b.id

limit greatest(
    1,
    least(
        coalesce(p_limit, 100),
        100
    )
);

$$;

-- =========================================================
-- 13. ANONYMOUS PUBLIC SKILLS PASSPORT
-- =========================================================

drop function if exists
public.get_player_profile(text);

create function public.get_player_profile(
    p_username text
)

returns table (

    public_id text,

    metro_area text,

    region text,

    country text,

    open_to_work boolean

)

language sql
stable
security definer
set search_path = ''

as $$

select

    p.public_id,

    p.metro_area,

    p.region,

    p.country,

    (
        p.open_to_work

        and coalesce(
            c.recruitment_enabled,
            false
        )

        and (
            (c.share_email and c.email <> '')
            or
            (c.share_phone and c.phone <> '')
        )
    )

from public.profiles p

left join public.candidate_contacts c
    on c.player_id = p.id

where

    p.public_id = upper(p_username)

    and p.public_profile = true;

$$;

-- Preserve the previous RPC argument name for
-- compatibility with the existing frontend.

create or replace function public.get_player_skills(
    p_username text
)

returns table (

    department text,

    best_competitive_score integer,

    average_accuracy numeric,

    completed_missions bigint,

    total_xp bigint,

    best_duration_seconds integer,

    last_completed_at timestamptz

)

language sql
stable
security definer
set search_path = ''

as $$

select

    r.department,

    max(r.competitive_score)::integer,

    round(avg(r.accuracy), 2),

    count(*)::bigint,

    sum(r.xp)::bigint,

    min(r.duration_seconds)::integer,

    max(r.created_at)

from public.wj_verified_competitive_results r

join public.profiles p
    on p.id = r.player_id

where

    p.public_id = upper(p_username)

    and p.public_profile = true

group by r.department

order by max(r.competitive_score) desc;

$$;

-- =========================================================
-- 14. REMOVE OLD IDENTITY-LEAKING RPC ACCESS
-- =========================================================

do $$

declare

    f record;

begin

    for f in

        select

            p.proname,

            pg_get_function_identity_arguments(
                p.oid
            ) as args

        from pg_proc p

        join pg_namespace n
            on n.oid = p.pronamespace

        where n.nspname = 'public'

        and p.proname in (

            'get_leaderboard',

            'get_leaderboard_base',

            'get_player_profile_base'

        )

    loop

        execute format(

            'revoke execute on function public.%I(%s)
             from public, anon, authenticated',

            f.proname,

            f.args

        );

    end loop;

end;

$$;

revoke all on function
public.get_department_leaderboard(
    text,text,text,text,boolean,integer
)
from public;

grant execute on function
public.get_department_leaderboard(
    text,text,text,text,boolean,integer
)
to anon, authenticated;

revoke all on function
public.get_player_profile(text)
from public;

grant execute on function
public.get_player_profile(text)
to anon, authenticated;

revoke all on function
public.get_player_skills(text)
from public;

grant execute on function
public.get_player_skills(text)
to anon, authenticated;

-- =========================================================
-- 15. PRIVATE OPPORTUNITY INBOX
-- =========================================================

create or replace function
public.get_my_opportunities(
    p_role text default 'candidate'
)

returns table (

    id uuid,

    public_id text,

    company text,

    job_title text,

    job_location text,

    pay_range text,

    shift text,

    message text,

    payment_status text,

    candidate_status text,

    amount_cents integer,

    created_at timestamptz,

    expires_at timestamptz

)

language sql
stable
security definer
set search_path = ''

as $$

select

    o.id,

    p.public_id,

    o.company,

    o.job_title,

    o.job_location,

    o.pay_range,

    o.shift,

    o.message,

    o.payment_status,

    o.candidate_status,

    o.amount_cents,

    o.created_at,

    o.expires_at

from public.job_opportunities o

join public.profiles p
    on p.id = o.candidate_id

where

    auth.uid() is not null

    and (

        (

            p_role = 'candidate'

            and o.candidate_id = auth.uid()

            and o.payment_status = 'paid'

        )

        or

        (

            p_role = 'recruiter'

            and o.recruiter_id = auth.uid()

        )

    )

order by o.created_at desc

limit 100;

$$;

revoke all on function
public.get_my_opportunities(text)
from public;

grant execute on function
public.get_my_opportunities(text)
to authenticated;

-- =========================================================
-- 16. CANDIDATE ACCEPT / DECLINE
-- =========================================================

create or replace function
public.respond_to_opportunity(

    p_opportunity_id uuid,

    p_accept boolean

)

returns jsonb

language plpgsql
security definer
set search_path = ''

as $$

declare

    o public.job_opportunities%rowtype;

begin

    select *

    into o

    from public.job_opportunities

    where id = p_opportunity_id

    and candidate_id = auth.uid()

    for update;

    if not found then

        raise exception 'Opportunity unavailable';

    end if;

    if o.payment_status <> 'paid'

        or o.candidate_status <> 'pending'

        or o.expires_at is null

        or o.expires_at <= now()

    then

        raise exception 'Opportunity is no longer active';

    end if;

    if p_accept is null then

        raise exception 'Response required';

    end if;

    if p_accept and not exists (

        select 1

        from public.candidate_contacts c

        join public.profiles p
            on p.id = c.player_id

        where c.player_id = auth.uid()

        and c.recruitment_enabled = true

        and p.open_to_work = true

        and (
            (c.share_email and c.email <> '')
            or
            (c.share_phone and c.phone <> '')
        )

    ) then

        raise exception
            'Enable recruitment and save contact settings first';

    end if;

    update public.job_opportunities

    set

        candidate_status = case

            when p_accept then 'accepted'

            else 'declined'

        end,

        responded_at = now()

    where id = o.id;

    if p_accept then

        insert into public.candidate_unlocks (

            opportunity_id,

            recruiter_id,

            candidate_id

        )

        values (

            o.id,

            o.recruiter_id,

            o.candidate_id

        )

        on conflict (opportunity_id)
        do nothing;

    end if;

    return jsonb_build_object(

        'success', true,

        'candidate_status',

        case

            when p_accept then 'accepted'

            else 'declined'

        end

    );

end;

$$;

revoke all on function
public.respond_to_opportunity(uuid,boolean)
from public;

grant execute on function
public.respond_to_opportunity(uuid,boolean)
to authenticated;

-- =========================================================
-- 17. ATOMIC STRIPE PAYMENT FULFILLMENT
-- =========================================================

create or replace function
public.fulfill_recruitment_payment(

    p_event_id text,

    p_opportunity_id uuid,

    p_session_id text,

    p_payment_intent text,

    p_amount integer,

    p_currency text

)

returns jsonb

language plpgsql
security definer
set search_path = ''

as $$

declare

    o public.job_opportunities%rowtype;

begin

    if exists (

        select 1

        from public.stripe_events

        where event_id = p_event_id

    ) then

        return jsonb_build_object(
            'duplicate', true
        );

    end if;

    select *

    into o

    from public.job_opportunities

    where id = p_opportunity_id

    for update;

    if not found then

        raise exception 'Unknown opportunity';

    end if;

    if p_amount is distinct from o.amount_cents

        or p_currency is distinct from o.currency

        or p_payment_intent is null

        or p_session_id is null

        or (

            o.stripe_session_id is not null

            and o.stripe_session_id <> p_session_id

        )

    then

        raise exception 'Payment mismatch';

    end if;

    if o.payment_status = 'unpaid' then

        insert into public.recruiter_payments (

            opportunity_id,

            recruiter_id,

            stripe_session_id,

            stripe_payment_intent,

            amount_cents,

            currency

        )

        values (

            o.id,

            o.recruiter_id,

            p_session_id,

            p_payment_intent,

            p_amount,

            p_currency

        );

        update public.job_opportunities

        set

            payment_status = 'paid',

            stripe_session_id = p_session_id,

            stripe_payment_intent = p_payment_intent,

            paid_at = now(),

            expires_at = now() + interval '72 hours'

        where id = o.id;

    end if;

    insert into public.stripe_events (

        event_id,

        event_type

    )

    values (

        p_event_id,

        'recruitment_payment'

    )

    on conflict do nothing;

    return jsonb_build_object(
        'success', true
    );

end;

$$;

revoke all on function
public.fulfill_recruitment_payment(
    text,uuid,text,text,integer,text
)
from public, anon, authenticated;

grant execute on function
public.fulfill_recruitment_payment(
    text,uuid,text,text,integer,text
)
to service_role;

-- =========================================================
-- 18. REFUNDS AND DISPUTES
-- =========================================================

create or replace function
public.revoke_recruitment_payment(

    p_event_id text,

    p_payment_intent text,

    p_status text

)

returns jsonb

language plpgsql
security definer
set search_path = ''

as $$

declare

    v_opportunity uuid;

begin

    if p_status not in (
        'refunded',
        'disputed'
    ) then

        raise exception 'Invalid payment status';

    end if;

    if exists (

        select 1

        from public.stripe_events

        where event_id = p_event_id

    ) then

        return jsonb_build_object(
            'duplicate', true
        );

    end if;

    select id

    into v_opportunity

    from public.job_opportunities

    where stripe_payment_intent = p_payment_intent

    for update;

    if v_opportunity is null then

        return jsonb_build_object(
            'matched', false
        );

    end if;

    update public.job_opportunities

    set payment_status = p_status

    where id = v_opportunity;

    update public.recruiter_payments

    set status = p_status

    where opportunity_id = v_opportunity;

    update public.candidate_unlocks

    set revoked_at = now()

    where opportunity_id = v_opportunity

    and revoked_at is null;

    insert into public.stripe_events (

        event_id,

        event_type

    )

    values (

        p_event_id,

        p_status

    )

    on conflict do nothing;

    return jsonb_build_object(
        'success', true
    );

end;

$$;

revoke all on function
public.revoke_recruitment_payment(
    text,text,text
)
from public, anon, authenticated;

grant execute on function
public.revoke_recruitment_payment(
    text,text,text
)
to service_role;

-- =========================================================
-- 19. SECURE CONTACT ACCESS
-- =========================================================

create or replace function
public.get_unlocked_candidate(
    p_opportunity_id uuid
)

returns jsonb

language plpgsql
security definer
set search_path = ''

as $$

declare

    v_contact jsonb;

    v_candidate uuid;

begin

    select

        p.id,

        jsonb_build_object(

            'public_id', p.public_id,

            'display_name', p.display_name,

            'city', p.city,

            'region', p.region,

            'email',

                case

                    when c.share_email

                    then c.email

                    else null

                end,

            'phone',

                case

                    when c.share_phone

                    then c.phone

                    else null

                end,

            'warehouse',

                case

                    when c.share_warehouse

                    then p.warehouse

                    else null

                end

        )

    into v_candidate, v_contact

    from public.job_opportunities o

    join public.candidate_unlocks u

        on u.opportunity_id = o.id

        and u.recruiter_id = o.recruiter_id

        and u.candidate_id = o.candidate_id

    join public.profiles p

        on p.id = o.candidate_id

    join public.candidate_contacts c

        on c.player_id = p.id

    join public.recruiter_profiles r

        on r.id = o.recruiter_id

    where

        o.id = p_opportunity_id

        and o.recruiter_id = auth.uid()

        and o.payment_status = 'paid'

        and o.candidate_status = 'accepted'

        and u.revoked_at is null

        and r.suspended = false

        and c.recruitment_enabled = true;

    if v_contact is null then

        raise exception 'Contact access is not authorized';

    end if;

    insert into public.contact_access_logs (

        opportunity_id,

        recruiter_id,

        candidate_id

    )

    values (

        p_opportunity_id,

        auth.uid(),

        v_candidate

    );

    return v_contact;

end;

$$;

revoke all on function
public.get_unlocked_candidate(uuid)
from public;

grant execute on function
public.get_unlocked_candidate(uuid)
to authenticated;

commit;
