
-- =========================================================
-- WAREHOUSE JOBZ FORKLIFT
-- Supabase Database Schema
-- =========================================================

create table public.profiles (
    id uuid primary key
        references auth.users(id) on delete cascade,

    username text not null unique
        check (
            username ~ '^[a-z0-9][a-z0-9-]{2,29}$'
        ),

    display_name text not null
        check (
            char_length(display_name) between 2 and 80
        ),

    city text not null default '',
    region text not null default '',
    country text not null default 'US',

    public_profile boolean not null default false,
    open_to_work boolean not null default false,

    created_at timestamptz not null default now()
);

create table public.shift_scores (
    id uuid primary key default gen_random_uuid(),

    player_id uuid not null
        references public.profiles(id) on delete cascade,

    score integer not null
        check (score between 0 and 100),

    xp integer not null default 0
        check (xp between 0 and 1000),

    duration_seconds integer not null
        check (duration_seconds >= 0),

    completed_tasks integer not null
        check (completed_tasks between 0 and 8),

    violations integer not null default 0
        check (violations >= 0),

    mode text not null default 'shift'
        check (mode in ('shift', 'free')),

    task_version text not null,

    replay jsonb,

    record_hash text not null
        check (char_length(record_hash) between 16 and 256),

    verification_status text not null default 'pending'
        check (
            verification_status in (
                'pending',
                'verified',
                'rejected'
            )
        ),

    created_at timestamptz not null default now(),

    unique (player_id, record_hash)
);

create table public.recruiter_inquiries (
    id uuid primary key default gen_random_uuid(),

    recruiter_id uuid not null
        references auth.users(id) on delete cascade,

    candidate_id uuid not null
        references public.profiles(id) on delete cascade,

    company text not null
        check (char_length(company) between 2 and 120),

    message text not null
        check (char_length(message) between 10 and 2000),

    created_at timestamptz not null default now(),

    check (recruiter_id <> candidate_id)
);

create index shift_scores_player_idx
    on public.shift_scores(player_id);

create index shift_scores_rank_idx
    on public.shift_scores(
        verification_status,
        score desc
    );

create index profiles_region_idx
    on public.profiles(region, country);

-- =========================================================
-- ROW LEVEL SECURITY
-- =========================================================

alter table public.profiles
    enable row level security;

alter table public.shift_scores
    enable row level security;

alter table public.recruiter_inquiries
    enable row level security;

create policy "Public or own profile"
on public.profiles
for select
to anon, authenticated
using (
    public_profile = true
    or auth.uid() = id
);

create policy "Create own profile"
on public.profiles
for insert
to authenticated
with check (auth.uid() = id);

create policy "Update own profile"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "Read own submissions"
on public.shift_scores
for select
to authenticated
using (auth.uid() = player_id);

create policy "Submit pending shift"
on public.shift_scores
for insert
to authenticated
with check (
    auth.uid() = player_id
    and verification_status = 'pending'
);

-- No player UPDATE policy on shift_scores.
-- Verification must happen through a trusted server.

create policy "Read own recruiter inquiries"
on public.recruiter_inquiries
for select
to authenticated
using (
    auth.uid() = recruiter_id
    or auth.uid() = candidate_id
);

create policy "Send recruiter inquiry"
on public.recruiter_inquiries
for insert
to authenticated
with check (
    auth.uid() = recruiter_id
    and exists (
        select 1
        from public.profiles p
        where p.id = candidate_id
          and p.public_profile = true
          and p.open_to_work = true
    )
);

-- =========================================================
-- VERIFIED LEADERBOARD
-- =========================================================

create or replace function public.get_leaderboard(
    p_region text default null,
    p_country text default null,
    p_open_to_work boolean default false,
    p_limit integer default 100
)
returns table (
    rank bigint,
    username text,
    display_name text,
    city text,
    region text,
    country text,
    open_to_work boolean,
    best_score integer,
    completed_shifts bigint,
    total_xp bigint,
    average_score numeric
)
language sql
stable
security definer
set search_path = ''
as $$
    with stats as (
        select
            p.username,
            p.display_name,
            p.city,
            p.region,
            p.country,
            p.open_to_work,
            max(s.score)::integer as best_score,
            count(s.id) as completed_shifts,
            sum(s.xp)::bigint as total_xp,
            round(avg(s.score), 1) as average_score
        from public.profiles p
        join public.shift_scores s
            on s.player_id = p.id
        where p.public_profile = true
          and s.verification_status = 'verified'
          and s.mode = 'shift'
          and s.completed_tasks = 8
          and s.task_version = 'wj-shift-v2'
          and (
              p_region is null
              or lower(p.region) = lower(p_region)
          )
          and (
              p_country is null
              or upper(p.country) = upper(p_country)
          )
          and (
              p_open_to_work = false
              or p.open_to_work = true
          )
        group by
            p.id,
            p.username,
            p.display_name,
            p.city,
            p.region,
            p.country,
            p.open_to_work
    )
    select
        row_number() over (
            order by
                stats.best_score desc,
                stats.average_score desc,
                stats.completed_shifts desc,
                stats.username asc
        ),
        stats.*
    from stats
    order by
        stats.best_score desc,
        stats.average_score desc,
        stats.completed_shifts desc,
        stats.username asc
    limit least(greatest(coalesce(p_limit, 100), 1), 100);
$$;

revoke all on function public.get_leaderboard(
    text, text, boolean, integer
) from public;

grant execute on function public.get_leaderboard(
    text, text, boolean, integer
) to anon, authenticated;

-- =========================================================
-- PUBLIC RECRUITMENT PROFILE
-- =========================================================

create or replace function public.get_player_profile(
    p_username text
)
returns table (
    username text,
    display_name text,
    city text,
    region text,
    country text,
    open_to_work boolean,
    best_score integer,
    completed_shifts bigint,
    total_xp bigint,
    average_score numeric
)
language sql
stable
security definer
set search_path = ''
as $$
    select
        p.username,
        p.display_name,
        p.city,
        p.region,
        p.country,
        p.open_to_work,
        max(s.score)::integer,
        count(s.id),
        coalesce(sum(s.xp), 0)::bigint,
        round(avg(s.score), 1)
    from public.profiles p
    left join public.shift_scores s
        on s.player_id = p.id
        and s.verification_status = 'verified'
        and s.mode = 'shift'
        and s.completed_tasks = 8
        and s.task_version = 'wj-shift-v2'
    where p.username = lower(p_username)
      and p.public_profile = true
    group by
        p.id,
        p.username,
        p.display_name,
        p.city,
        p.region,
        p.country,
        p.open_to_work;
$$;

revoke all on function public.get_player_profile(text)
from public;

grant execute on function public.get_player_profile(text)
to anon, authenticated;

-- Explicit client permissions.

revoke all on public.profiles
from anon, authenticated;

grant select on public.profiles
to anon, authenticated;

grant insert, update on public.profiles
to authenticated;

revoke all on public.shift_scores
from anon, authenticated;

grant select on public.shift_scores
to authenticated;

grant insert (
    player_id,
    score,
    xp,
    duration_seconds,
    completed_tasks,
    violations,
    mode,
    task_version,
    replay,
    record_hash
) on public.shift_scores
to authenticated;

revoke all on public.recruiter_inquiries
from anon, authenticated;

grant select, insert on public.recruiter_inquiries
to authenticated;
