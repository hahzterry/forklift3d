
-- =========================================================
-- WAREHOUSE JOBZ SIMULATOR
-- Multi-Department Database Migration
-- supabase/department-migration.sql
-- =========================================================

begin;

-- =========================================================
-- 1. PROFILE COMPATIBILITY
-- =========================================================

alter table public.profiles
add column if not exists warehouse
text not null default '';

-- =========================================================
-- 2. FORKLIFT COMPETITIVE SCORE COMPATIBILITY
-- =========================================================

alter table public.shift_scores
add column if not exists competitive_score
integer not null default 0;

alter table public.shift_scores
add column if not exists scoring_version
text;

alter table public.shift_scores
add column if not exists critical_violations
integer not null default 0;

-- =========================================================
-- 3. DEPARTMENT CATALOG
-- =========================================================

create table if not exists public.warehouse_departments (

    id text primary key,

    name text not null,

    description text not null default '',

    available boolean not null default false,

    sort_order integer not null default 0,

    created_at timestamptz not null default now()
);

insert into public.warehouse_departments
    (id, name, description, available, sort_order)
values

(
    'forklift',
    'Forklift Operations',
    'Equipment operation and warehouse safety.',
    true,
    1
),

(
    'picking',
    'Order Picking',
    'RF scanning, order accuracy and productivity.',
    true,
    2
),

(
    'inbound',
    'Inbound Receiving',
    'Receiving, inspection and LPN verification.',
    false,
    3
),

(
    'packing',
    'Packing',
    'Packaging and shipment preparation.',
    false,
    4
),

(
    'inventory',
    'Inventory Control',
    'Cycle counting and discrepancy resolution.',
    false,
    5
),

(
    'outbound',
    'Outbound Shipping',
    'Shipment staging and verification.',
    false,
    6
),

(
    'quality',
    'Quality Assurance',
    'Product inspection and defect detection.',
    false,
    7
),

(
    'dock',
    'Dock & Yard Management',
    'Trailer scheduling and dock operations.',
    false,
    8
),

(
    'management',
    'Warehouse Management',
    'Labor planning and operational decisions.',
    false,
    9
)

on conflict (id)
do update set

    name = excluded.name,

    description = excluded.description,

    available = excluded.available,

    sort_order = excluded.sort_order;

-- =========================================================
-- 4. MISSION CATALOG
-- =========================================================

create table if not exists public.warehouse_missions (

    department text not null
        references public.warehouse_departments(id),

    id text not null,

    name text not null,

    scoring_version text not null,

    difficulty text not null,

    required_tasks integer not null
        check (required_tasks > 0),

    target_seconds integer not null
        check (target_seconds > 0),

    ranked boolean not null default false,

    available boolean not null default true,

    primary key (department, id)
);

insert into public.warehouse_missions (

    department,

    id,

    name,

    scoring_version,

    difficulty,

    required_tasks,

    target_seconds,

    ranked,

    available

)
values

(
    'picking',
    'picking-training',
    'First Day on the Floor',
    'wj-picking-v1',
    'beginner',
    5,
    180,
    false,
    true
),

(
    'picking',
    'perfect-pick',
    'Perfect Pick Challenge',
    'wj-picking-v1',
    'intermediate',
    10,
    240,
    true,
    true
),

(
    'picking',
    'peak-season',
    'Peak Season Madness',
    'wj-picking-v1',
    'advanced',
    20,
    480,
    true,
    true
),

(
    'picking',
    'picking-championship',
    'Picking Championship',
    'wj-picking-v1',
    'expert',
    50,
    1200,
    true,
    true
)

on conflict (department, id)
do update set

    name = excluded.name,

    scoring_version = excluded.scoring_version,

    difficulty = excluded.difficulty,

    required_tasks = excluded.required_tasks,

    target_seconds = excluded.target_seconds,

    ranked = excluded.ranked,

    available = excluded.available;

-- =========================================================
-- 5. UNIVERSAL DEPARTMENT RESULTS
-- =========================================================

create table if not exists public.department_scores (

    id uuid primary key
        default gen_random_uuid(),

    player_id uuid not null
        references public.profiles(id)
        on delete cascade,

    department text not null
        references public.warehouse_departments(id),

    mission_id text not null,

    scoring_version text not null,

    scenario_seed text not null default '',

    difficulty text not null default 'beginner',

    competitive_score integer not null
        check (
            competitive_score between 0 and 10000
        ),

    accuracy integer not null default 0
        check (accuracy between 0 and 100),

    xp integer not null default 0
        check (xp between 0 and 10000),

    duration_seconds integer not null
        check (
            duration_seconds between 1 and 86400
        ),

    completed_tasks integer not null
        check (completed_tasks >= 0),

    total_tasks integer not null
        check (total_tasks > 0),

    units_processed integer not null default 0
        check (units_processed >= 0),

    errors integer not null default 0
        check (errors >= 0),

    ranked_eligible boolean not null default false,

    player_rank text not null default '',

    score_breakdown jsonb not null default '{}'::jsonb,

    achievements jsonb not null default '[]'::jsonb,

    performance_metrics jsonb not null
        default '{}'::jsonb,

    replay jsonb not null,

    record_hash text not null
        check (
            record_hash ~ '^[a-f0-9]{64}$'
        ),

    verification_status text not null
        default 'pending'
        check (
            verification_status in (
                'pending',
                'verified',
                'rejected'
            )
        ),

    verification_notes text,

    verified_at timestamptz,

    created_at timestamptz not null default now(),

    constraint department_scores_task_count
        check (
            completed_tasks <= total_tasks
        ),

    constraint department_scores_mission_fk
        foreign key (department, mission_id)
        references public.warehouse_missions(
            department,
            id
        ),

    constraint department_scores_unique_replay
        unique (
            player_id,
            department,
            record_hash
        )
);

-- =========================================================
-- 6. DATABASE INDEXES
-- =========================================================

create index if not exists
department_scores_player_history_idx

on public.department_scores (
    player_id,
    created_at desc
);

create index if not exists
department_scores_ranked_idx

on public.department_scores (

    department,

    mission_id,

    competitive_score desc,

    accuracy desc,

    duration_seconds asc

)

where

    verification_status = 'verified'

    and ranked_eligible = true;

create index if not exists
department_scores_pending_idx

on public.department_scores (
    created_at
)

where verification_status = 'pending';

create index if not exists
warehouse_profiles_location_idx

on public.profiles (
    country,
    region,
    city
)

where public_profile = true;

-- =========================================================
-- 7. ROW LEVEL SECURITY
-- =========================================================

alter table public.warehouse_departments
enable row level security;

alter table public.warehouse_missions
enable row level security;

alter table public.department_scores
enable row level security;

drop policy if exists
"Read warehouse departments"
on public.warehouse_departments;

create policy "Read warehouse departments"

on public.warehouse_departments

for select

to anon, authenticated

using (true);

drop policy if exists
"Read warehouse missions"
on public.warehouse_missions;

create policy "Read warehouse missions"

on public.warehouse_missions

for select

to anon, authenticated

using (true);

drop policy if exists
"Players read their own department scores"
on public.department_scores;

create policy
"Players read their own department scores"

on public.department_scores

for select

to authenticated

using (
    player_id = (select auth.uid())
);

-- No browser INSERT, UPDATE or DELETE policy.
-- Submissions must use the controlled RPC.

revoke all

on public.department_scores

from anon, authenticated;

grant select

on public.department_scores

to authenticated;

grant select, insert, update, delete

on public.department_scores

to service_role;

grant select

on public.warehouse_departments,
   public.warehouse_missions

to anon, authenticated;

-- =========================================================
-- 8. CONTROLLED DEPARTMENT SUBMISSION
-- =========================================================

create or replace function
public.submit_department_result(
    p_result jsonb
)

returns jsonb

language plpgsql

security definer

set search_path = ''

as $$

declare

    v_player uuid;

    v_mission public.warehouse_missions%rowtype;

    v_result_id uuid;

    v_status text;

    v_department text;

    v_mission_id text;

    v_completed integer;

    v_accuracy integer;

    v_score integer;

    v_duration integer;

    v_errors integer;

    v_hash text;

    v_ranked boolean;

begin

    v_player := auth.uid();

    if v_player is null then

        raise exception
            'Authentication required';

    end if;

    if not exists (

        select 1

        from public.profiles p

        where p.id = v_player

    ) then

        raise exception
            'Create a player profile first';

    end if;

    if p_result is null

        or jsonb_typeof(p_result) <> 'object'

        or octet_length(p_result::text) > 5200000

    then

        raise exception
            'Invalid result payload';

    end if;

    v_department :=
        p_result ->> 'department';

    v_mission_id :=
        p_result ->> 'mission_id';

    -- Picking is currently the only additional
    -- department with an implemented game.

    if v_department is distinct from 'picking'
    then

        raise exception
            'Department not supported';

    end if;

    select m.*

    into v_mission

    from public.warehouse_missions m

    join public.warehouse_departments d
        on d.id = m.department

    where

        m.department = v_department

        and m.id = v_mission_id

        and m.available = true

        and d.available = true;

    if not found then

        raise exception
            'Invalid or unavailable mission';

    end if;

    if (p_result ->> 'scoring_version')

        is distinct from
        v_mission.scoring_version

    then

        raise exception
            'Unsupported scoring version';

    end if;

    if (p_result ->> 'difficulty')

        is distinct from
        v_mission.difficulty

    then

        raise exception
            'Invalid mission difficulty';

    end if;

    v_completed :=
        (p_result ->> 'completed_tasks')::integer;

    v_accuracy :=
        (p_result ->> 'accuracy')::integer;

    v_score :=
        (p_result ->> 'competitive_score')::integer;

    v_duration :=
        (p_result ->> 'duration_seconds')::integer;

    v_errors :=
        (p_result ->> 'errors')::integer;

    v_hash :=
        p_result ->> 'record_hash';

    if

        v_completed is distinct from
            v_mission.required_tasks

        or

        (p_result ->> 'total_tasks')::integer

            is distinct from
            v_mission.required_tasks

    then

        raise exception
            'Mission is not complete';

    end if;

    if v_accuracy is null

        or v_accuracy not between 0 and 100

        or v_score is null

        or v_score not between 0 and 10000

        or v_duration is null

        or v_duration not between 1 and 86400

        or v_errors is null

        or v_errors < 0

    then

        raise exception
            'Invalid score metrics';

    end if;

    if v_hash is null

        or v_hash !~ '^[a-f0-9]{64}$'

    then

        raise exception
            'Invalid replay hash';

    end if;

    if jsonb_typeof(p_result -> 'replay')

        is distinct from 'object'

        or jsonb_typeof(
            p_result -> 'replay' -> 'events'
        ) is distinct from 'array'

    then

        raise exception
            'Replay events are required';

    end if;

    if jsonb_array_length(
        p_result -> 'replay' -> 'events'
    ) > 20000

    then

        raise exception
            'Too many replay events';

    end if;

    v_ranked :=

        v_mission.ranked

        and v_accuracy >= 90

        and v_completed =
            v_mission.required_tasks;

    insert into public.department_scores (

        player_id,

        department,

        mission_id,

        scoring_version,

        scenario_seed,

        difficulty,

        competitive_score,

        accuracy,

        xp,

        duration_seconds,

        completed_tasks,

        total_tasks,

        units_processed,

        errors,

        ranked_eligible,

        player_rank,

        score_breakdown,

        achievements,

        performance_metrics,

        replay,

        record_hash,

        verification_status

    )

    values (

        v_player,

        v_department,

        v_mission_id,

        v_mission.scoring_version,

        left(
            coalesce(
                p_result ->> 'scenario_seed',
                ''
            ),
            100
        ),

        v_mission.difficulty,

        v_score,

        v_accuracy,

        (p_result ->> 'xp')::integer,

        v_duration,

        v_completed,

        v_mission.required_tasks,

        coalesce(
            (p_result ->> 'units_processed')::integer,
            0
        ),

        v_errors,

        v_ranked,

        left(
            coalesce(
                p_result ->> 'player_rank',
                ''
            ),
            80
        ),

        coalesce(
            p_result -> 'score_breakdown',
            '{}'::jsonb
        ),

        coalesce(
            p_result -> 'achievements',
            '[]'::jsonb
        ),

        coalesce(
            p_result -> 'performance_metrics',
            '{}'::jsonb
        ),

        p_result -> 'replay',

        v_hash,

        'pending'

    )

    on conflict (
        player_id,
        department,
        record_hash
    )

    do nothing

    returning id, verification_status

    into v_result_id, v_status;

    if v_result_id is null then

        select s.id, s.verification_status

        into v_result_id, v_status

        from public.department_scores s

        where

            s.player_id = v_player

            and s.department = v_department

            and s.record_hash = v_hash;

    end if;

    return jsonb_build_object(

        'success', true,

        'id', v_result_id,

        'department', v_department,

        'verification_status', v_status

    );

end;

$$;

revoke all

on function public.submit_department_result(jsonb)

from public, anon, authenticated;

grant execute

on function public.submit_department_result(jsonb)

to authenticated;

-- =========================================================
-- 9. UNIFIED VERIFIED COMPETITIVE RESULTS
-- =========================================================

create or replace view
public.wj_verified_competitive_results

with (security_invoker = true)

as

select

    s.id,

    s.player_id,

    s.department,

    s.mission_id,

    s.scoring_version,

    s.competitive_score,

    s.accuracy,

    s.xp,

    s.duration_seconds,

    s.created_at,

    s.ranked_eligible

from public.department_scores s

where

    s.verification_status = 'verified'

    and s.completed_tasks = s.total_tasks

union all

select

    f.id,

    f.player_id,

    'forklift'::text as department,

    'full-shift'::text as mission_id,

    f.scoring_version,

    f.competitive_score,

    f.score as accuracy,

    f.xp,

    f.duration_seconds,

    f.created_at,

    true as ranked_eligible

from public.shift_scores f

where

    f.verification_status = 'verified'

    and f.mode = 'shift'

    and f.completed_tasks = 8

    and f.critical_violations = 0

    and f.score >= 80

    and f.competitive_score between 1 and 10000

    and f.scoring_version = 'wj-competitive-v1';

-- Do not expose the unified underlying result view
-- directly to public clients.

revoke all

on public.wj_verified_competitive_results

from public, anon, authenticated;

-- =========================================================
-- 10. UNIVERSAL DEPARTMENT LEADERBOARD
-- =========================================================

create or replace function
public.get_department_leaderboard(

    p_department text default 'forklift',

    p_mission text default null,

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

    warehouse text,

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

            p.username,

            p.display_name,

            p.city,

            p.region,

            p.country,

            p.warehouse,

            p.open_to_work

        from public.wj_verified_competitive_results r

        join public.profiles p
            on p.id = r.player_id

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

                or upper(p.region) =
                    upper(p_region)

            )

            and (

                p_country is null

                or upper(p.country) =
                    upper(p_country)

            )

            and (

                not coalesce(p_open_to_work, false)

                or p.open_to_work = true

            )

    ),

    player_totals as (

        select

            e.player_id,

            count(*) as completed_missions,

            sum(e.xp)::bigint as total_xp

        from eligible e

        group by e.player_id

    ),

    best_runs as (

        select distinct on (e.player_id)

            e.*

        from eligible e

        order by

            e.player_id,

            e.competitive_score desc,

            e.accuracy desc,

            e.duration_seconds asc,

            e.created_at asc,

            e.id asc

    ),

    ranked as (

        select

            row_number() over (

                order by

                    b.competitive_score desc,

                    b.accuracy desc,

                    b.duration_seconds asc,

                    b.created_at asc,

                    b.id asc

            ) as rank,

            b.username,

            b.display_name,

            b.city,

            b.region,

            b.country,

            b.warehouse,

            b.open_to_work,

            b.department,

            b.mission_id,

            b.competitive_score,

            b.accuracy,

            b.duration_seconds,

            t.completed_missions,

            t.total_xp

        from best_runs b

        join player_totals t
            on t.player_id = b.player_id

    )

    select

        r.rank,

        r.username,

        r.display_name,

        r.city,

        r.region,

        r.country,

        r.warehouse,

        r.open_to_work,

        r.department,

        r.mission_id,

        r.competitive_score,

        r.accuracy,

        r.duration_seconds,

        r.completed_missions,

        r.total_xp

    from ranked r

    order by r.rank

    limit greatest(
        1,
        least(
            coalesce(p_limit, 100),
            100
        )
    );

$$;

revoke all

on function public.get_department_leaderboard(
    text,
    text,
    text,
    text,
    boolean,
    integer
)

from public;

grant execute

on function public.get_department_leaderboard(
    text,
    text,
    text,
    text,
    boolean,
    integer
)

to anon, authenticated;

-- =========================================================
-- 11. PUBLIC WAREHOUSE SKILLS PASSPORT
-- =========================================================

create or replace function
public.get_player_skills(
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

        p.username = lower(p_username)

        and p.public_profile = true

    group by r.department

    order by

        max(r.competitive_score) desc,

        r.department;

$$;

revoke all

on function public.get_player_skills(text)

from public;

grant execute

on function public.get_player_skills(text)

to anon, authenticated;

-- =========================================================
-- 12. PROTECT EXISTING FORKLIFT SUBMISSIONS
-- =========================================================

-- Existing forklift scores should be submitted through
-- the authenticated submit-score Edge Function.

revoke insert, update, delete

on public.shift_scores

from anon, authenticated;

-- Remove any older column-level write grants too.

do $$

declare

    v_column record;

begin

    for v_column in

        select column_name

        from information_schema.columns

        where table_schema = 'public'

        and table_name = 'shift_scores'

    loop

        execute format(

            'revoke insert (%I), update (%I)
             on public.shift_scores
             from anon, authenticated',

            v_column.column_name,

            v_column.column_name

        );

    end loop;

end;

$$;

grant select, insert, update, delete

on public.shift_scores

to service_role;

commit;
