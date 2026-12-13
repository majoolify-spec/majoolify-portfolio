-- Command center: shared part. Run first, in every product database.
--
-- A private schema that the public API cannot reach, plus a few functions that
-- each answer one fixed question. Every function checks a long random token and
-- only its fingerprint is stored here. The answers are totals: no name, email
-- or content leaves the database.

create schema if not exists command_center;
revoke all on schema command_center from public;

create table if not exists command_center.settings (
  only_row boolean primary key default true check (only_row),
  token_sha256 text not null check (token_sha256 ~ '^[0-9a-f]{64}$'),
  -- Your own and test accounts, left out of every total.
  ignored_emails text[] not null default '{}'
);
alter table command_center.settings enable row level security;

create or replace function command_center.check_token(p_token text)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (
    select 1 from command_center.settings
    where token_sha256 = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
  ) then
    raise exception 'The command center token is wrong' using errcode = '42501';
  end if;
end;
$$;

-- Records hold dates as text. Anything that is not a date counts as missing.
create or replace function command_center.to_time(p_text text)
returns timestamptz language plpgsql stable set search_path = '' as $$
begin
  return p_text::timestamptz;
exception when others then
  return null;
end;
$$;

-- Some records are JSON saved as text inside JSON.
create or replace function command_center.to_object(p_value jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if pg_catalog.jsonb_typeof(p_value) = 'string' then return (p_value #>> '{}')::jsonb; end if;
  return p_value;
exception when others then
  return null;
end;
$$;

create or replace function command_center.is_ignored(p_user_id text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from auth.users u, command_center.settings s
    where u.id::text = p_user_id and pg_catalog.lower(u.email) = any (s.ignored_emails)
  );
$$;

-- Totals for one product. "people" has one row per account: first day, last
-- activity, came back, reached real use, paid. "uses" has one row per day.
create or replace function command_center.summarize(p_product text, p_people jsonb, p_uses jsonb, p_log text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_result jsonb;
  v_visitors jsonb;
  v_sources jsonb := '[]'::jsonb;
begin
  with people as (
    select * from pg_catalog.jsonb_to_recordset(p_people)
      as r(joined timestamptz, last timestamptz, used boolean, paid boolean)
  ), joined as (
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('date', day, 'count', n) order by day) as list
    from (
      select (joined at time zone 'utc')::date as day, pg_catalog.count(*) as n from people
      where joined > pg_catalog.now() - interval '180 days' group by 1
    ) as days
  )
  select pg_catalog.jsonb_build_object(
    'product', p_product,
    'people', pg_catalog.count(*),
    'active7', pg_catalog.count(*) filter (where last > pg_catalog.now() - interval '7 days'),
    'active30', pg_catalog.count(*) filter (where last > pg_catalog.now() - interval '30 days'),
    'returned', pg_catalog.count(*) filter (where last >= joined + interval '1 day'),
    'used', pg_catalog.count(*) filter (where used),
    'paid', pg_catalog.count(*) filter (where paid),
    'joined', coalesce((select list from joined), '[]'::jsonb),
    'uses', coalesce(p_uses, '[]'::jsonb)
  ) into v_result from people;

  -- The visit log may not exist yet in this database.
  if pg_catalog.to_regclass(p_log) is not null then
    execute pg_catalog.format($q$
      select coalesce(jsonb_agg(jsonb_build_object('date', day, 'count', n) order by day), '[]'::jsonb)
      from (select (occurred_at at time zone 'utc')::date as day, count(distinct visitor) as n
            from %s where name = 'page_view' and surface = 'web' group by 1) as days
    $q$, pg_catalog.to_regclass(p_log)) into v_visitors;
    execute pg_catalog.format($q$
      select coalesce(jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc), '[]'::jsonb)
      from (select coalesce(nullif(source, ''), 'Direct') as name, count(distinct visitor) as n
            from %s where name = 'page_view' and surface = 'web' and occurred_at > now() - interval '30 days'
            group by 1 order by 2 desc limit 8) as names
    $q$, pg_catalog.to_regclass(p_log)) into v_sources;
  end if;
  return v_result || pg_catalog.jsonb_build_object('visitors', v_visitors, 'sources', v_sources);
end;
$$;

revoke all on all tables in schema command_center from public;
revoke all on all functions in schema command_center from public;
