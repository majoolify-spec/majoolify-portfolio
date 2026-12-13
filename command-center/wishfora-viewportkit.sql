-- Command center: totals of Wishfora and ViewportKit, and the dashboard's own
-- saved numbers. Run after shared.sql, in the database both products share.

-- ---- What the dashboard saves ---------------------------------------------

create table if not exists command_center.sources (
  id text primary key check (id ~ '^[a-zA-Z]{2,30}$'),
  record jsonb not null check (pg_catalog.pg_column_size(record) <= 2000000)
);
create table if not exists command_center.readings (
  date date not null,
  product text not null,
  metric text not null,
  value double precision not null,
  primary key (date, product, metric)
);
create table if not exists command_center.notes (
  id text primary key,
  title text not null check (pg_catalog.length(title) between 1 and 200),
  product text not null,
  date date,
  created_at timestamptz not null default pg_catalog.now()
);
create table if not exists command_center.done (
  id text primary key check (pg_catalog.length(id) <= 200),
  done_at timestamptz not null default pg_catalog.now()
);
alter table command_center.sources enable row level security;
alter table command_center.readings enable row level security;
alter table command_center.notes enable row level security;
alter table command_center.done enable row level security;

create or replace function public.command_center_load(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform command_center.check_token(p_token);
  return pg_catalog.jsonb_build_object(
    'sources', coalesce((select pg_catalog.jsonb_object_agg(id, record) from command_center.sources), '{}'::jsonb),
    'notes', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', id, 'title', title, 'product', product, 'date', date) order by created_at) from command_center.notes), '[]'::jsonb),
    'done', coalesce((select pg_catalog.jsonb_agg(id) from command_center.done), '[]'::jsonb),
    'readings', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('date', date, 'product', product, 'metric', metric, 'value', value) order by date) from command_center.readings where date > current_date - 400), '[]'::jsonb)
  );
end;
$$;

create or replace function public.command_center_save_source(p_token text, p_id text, p_record jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform command_center.check_token(p_token);
  insert into command_center.sources (id, record) values (p_id, p_record)
  on conflict (id) do update set record = excluded.record;
end;
$$;

create or replace function public.command_center_save_readings(p_token text, p_rows jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform command_center.check_token(p_token);
  insert into command_center.readings (date, product, metric, value)
  select r.date, r.product, r.metric, r.value
  from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, product text, metric text, value double precision)
  on conflict (date, product, metric) do update set value = excluded.value;
end;
$$;

create or replace function public.command_center_set_done(p_token text, p_id text, p_done boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform command_center.check_token(p_token);
  if p_done then
    insert into command_center.done (id) values (p_id) on conflict (id) do nothing;
  else
    delete from command_center.done where id = p_id;
  end if;
end;
$$;

create or replace function public.command_center_add_note(p_token text, p_id text, p_title text, p_product text, p_date date)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform command_center.check_token(p_token);
  insert into command_center.notes (id, title, product, date) values (p_id, p_title, p_product, p_date);
end;
$$;

create or replace function public.command_center_remove_note(p_token text, p_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform command_center.check_token(p_token);
  delete from command_center.notes where id = p_id;
  delete from command_center.done where id = 'note:' || p_id;
end;
$$;

-- ---- Totals ---------------------------------------------------------------

create or replace function command_center.wishfora_totals()
returns jsonb language sql stable set search_path = '' as $$
  with cards as (
    select card ->> 'ownerUserId' as owner,
      command_center.to_time(card ->> 'createdAt') as created,
      command_center.to_time(card ->> 'updatedAt') as updated,
      coalesce(card ->> 'shareId', '') <> '' as sent
    from public.kv_store_e59e68a9 k,
      lateral pg_catalog.jsonb_array_elements(case pg_catalog.jsonb_typeof(k.value) when 'array' then k.value else '[]'::jsonb end) as card
    where k.key = 'cards-registry'
  ), kept as (
    -- Cards made without an account count as use, but not as people.
    select * from cards where created is not null and (owner is null or not command_center.is_ignored(owner))
  ), people as (
    select owner, min(created) as joined, max(greatest(created, updated)) as last, bool_or(sent) as used
    from kept where exists (select 1 from auth.users u where u.id::text = owner) group by owner
  ), uses as (
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('date', day, 'count', n) order by day) as list
    from (
      select (created at time zone 'utc')::date as day, count(*) as n from kept
      where sent and created > now() - interval '180 days' group by 1
    ) as days
  )
  select command_center.summarize('Wishfora',
    coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('joined', joined, 'last', last, 'used', used,
      'paid', exists (select 1 from public.billing_entitlements b where b.user_id = owner and b.transaction_id is not null))) from people), '[]'::jsonb),
    (select list from uses), 'public.wishfora_insight_events');
$$;

create or replace function command_center.viewportkit_totals()
returns jsonb language sql stable set search_path = '' as $$
  with captures as (
    select user_id as owner, updated_at as at, count as n from public.capture_usage_hourly
    where count > 0 and not command_center.is_ignored(user_id)
  ), projects as (
    select command_center.to_object(value) as project from public.kv_store_c29348ec where key like 'project:%'
  ), traces as (
    select owner, at as first, at as last, true as used from captures
    union all
    select project ->> 'owner', command_center.to_time(project ->> 'createdAt'),
      greatest(command_center.to_time(project ->> 'createdAt'), command_center.to_time(project ->> 'updatedAt')), false
    from projects where not command_center.is_ignored(project ->> 'owner')
  ), people as (
    select owner, min(first) as joined, max(last) as last, bool_or(used) as used from traces
    where first is not null and exists (select 1 from auth.users u where u.id::text = owner) group by owner
  ), uses as (
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('date', day, 'count', n) order by day) as list
    from (
      select (at at time zone 'utc')::date as day, sum(n) as n from captures
      where at > now() - interval '180 days' group by 1
    ) as days
  )
  select command_center.summarize('ViewportKit',
    coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('joined', joined, 'last', last, 'used', used,
      'paid', exists (select 1 from public.kv_store_c29348ec s where s.key = 'subscription:' || owner
        and coalesce(command_center.to_object(s.value) ->> 'paddleSubscriptionId', '') <> ''))) from people), '[]'::jsonb),
    (select list from uses), 'public.viewportkit_insight_events');
$$;

create or replace function public.command_center_totals(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform command_center.check_token(p_token);
  return pg_catalog.jsonb_build_array(command_center.wishfora_totals(), command_center.viewportkit_totals());
end;
$$;

revoke all on all tables in schema command_center from public;
revoke all on all functions in schema command_center from public;

-- Only the public API role may call these, and each call still needs the token.
do $$
declare v_name text;
begin
  foreach v_name in array array[
    'command_center_load(text)', 'command_center_save_source(text, text, jsonb)', 'command_center_save_readings(text, jsonb)',
    'command_center_set_done(text, text, boolean)', 'command_center_add_note(text, text, text, text, date)',
    'command_center_remove_note(text, text)', 'command_center_totals(text)'
  ] loop
    execute 'revoke all on function public.' || v_name || ' from public, authenticated';
    execute 'grant execute on function public.' || v_name || ' to anon';
  end loop;
end;
$$;
notify pgrst, 'reload schema';
