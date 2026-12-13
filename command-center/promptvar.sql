-- Command center: totals of PromptVar. Run after shared.sql, in its database.

create or replace function command_center.promptvar_totals()
returns jsonb language sql stable set search_path = '' as $$
  with accounts as (
    select person ->> 'id' as owner,
      command_center.to_time(person ->> 'createdAt') as joined,
      greatest(command_center.to_time(person ->> 'lastLoginAt'), command_center.to_time(person #>> '{metadata,lastActiveAt}')) as seen
    from (select command_center.to_object(value) as person from public.kv_store_58f0b410 where key ~ '^user:[^:]+$') as records
    where coalesce(person ->> 'role', '') <> 'admin' and coalesce(person ->> 'status', '') not in ('deleted', 'deleting')
      and not command_center.is_ignored(person ->> 'id')
  ), runs as (
    -- execution:timeline:<account>:<time>:<run>
    select pg_catalog.split_part(key, ':', 3) as owner,
      command_center.to_time(pg_catalog.substring(key, '^execution:timeline:[^:]+:(.+Z):')) as at
    from public.kv_store_58f0b410 where key like 'execution:timeline:%'
  ), people as (
    select a.owner, a.joined, greatest(a.joined, a.seen, max(r.at)) as last, count(r.at) > 0 as used
    from accounts a left join runs r on r.owner = a.owner
    where a.joined is not null group by a.owner, a.joined, a.seen
  ), uses as (
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('date', day, 'count', n) order by day) as list
    from (
      select (at at time zone 'utc')::date as day, count(*) as n from runs
      where at > now() - interval '180 days' and owner in (select owner from accounts) group by 1
    ) as days
  ), payers as (
    select distinct pg_catalog.split_part(key, ':', 2) as owner from public.kv_store_58f0b410
    where key like 'invoice:%' and command_center.to_object(value) ->> 'status' = 'paid'
  )
  select command_center.summarize('PromptVar',
    coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('joined', joined, 'last', last, 'used', used,
      'paid', owner in (select owner from payers))) from people), '[]'::jsonb),
    (select list from uses), 'public.promptvar_insight_events');
$$;

create or replace function public.command_center_totals(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform command_center.check_token(p_token);
  return pg_catalog.jsonb_build_array(command_center.promptvar_totals());
end;
$$;

revoke all on all functions in schema command_center from public;
-- Only the public API role may call this, and each call still needs the token.
revoke all on function public.command_center_totals(text) from public, authenticated;
grant execute on function public.command_center_totals(text) to anon;
notify pgrst, 'reload schema';
