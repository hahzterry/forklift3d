-- Run once AFTER the previous schema.sql.
begin;
alter table public.profiles add column if not exists warehouse text not null default '' check (char_length(warehouse)<=120);
alter function public.get_leaderboard(text,text,boolean,integer) rename to get_leaderboard_base;
alter function public.get_player_profile(text) rename to get_player_profile_base;
create function public.get_leaderboard(p_region text default null,p_country text default null,p_open_to_work boolean default false,p_limit integer default 100)
returns table(rank bigint,username text,display_name text,city text,region text,country text,open_to_work boolean,best_score integer,completed_shifts bigint,total_xp bigint,average_score numeric,warehouse text)
language sql stable security invoker set search_path='' as $$ select b.*,p.warehouse from public.get_leaderboard_base(p_region,p_country,p_open_to_work,p_limit) b join public.profiles p on p.username=b.username where p.public_profile order by b.rank $$;
create function public.get_player_profile(p_username text)
returns table(username text,display_name text,city text,region text,country text,open_to_work boolean,best_score integer,completed_shifts bigint,total_xp bigint,average_score numeric,warehouse text)
language sql stable security invoker set search_path='' as $$ select b.*,p.warehouse from public.get_player_profile_base(p_username) b join public.profiles p on p.username=b.username where p.public_profile $$;
revoke all on function public.get_leaderboard(text,text,boolean,integer),public.get_player_profile(text) from public;
grant execute on function public.get_leaderboard(text,text,boolean,integer),public.get_player_profile(text) to anon,authenticated;
commit;
