-- Paste all of this into Supabase (SQL Editor, New query) and press Run. Running it again is safe: no data is touched.
-- The panel makes its own tables with these functions and keeps them up to date.
-- Only the secret key of the server gets in: every table has row level security without any policy, so the public key reads nothing.
create table if not exists public.panel_state (id int primary key check (id = 1), holder text, beat timestamptz not null default now(), version bigint not null default 0, writer text, ddl jsonb, seq jsonb);
alter table public.panel_state add column if not exists log_from bigint;
insert into public.panel_state (id) values (1) on conflict do nothing;
update public.panel_state set log_from = version where log_from is null;
-- which rows changed in which version, so that every server only asks for what is new
create table if not exists public.panel_changes (version bigint not null, t text not null, k jsonb not null, primary key (version, t, k));
-- the names of the panel's own tables
create table if not exists public.panel_tabs (t text primary key);
insert into public.panel_tabs select tablename from pg_catalog.pg_tables where schemaname = 'public' and tablename not like 'panel\_%' and exists (select 1 from public.panel_state where ddl is not null) on conflict do nothing;
alter table public.panel_state enable row level security;
alter table public.panel_changes enable row level security;
alter table public.panel_tabs enable row level security;
revoke all on public.panel_state, public.panel_changes, public.panel_tabs from anon, authenticated;

-- [{ "t": "clients", "cols": { "id": "bigint", "business": "text" }, "pk": ["id"] }]
drop function if exists public.panel_claim(text);
drop function if exists public.panel_release(text);
drop function if exists public.panel_push(text, jsonb, jsonb, jsonb);
drop function if exists public.panel_tables(text, jsonb);
create or replace function public.panel_tables(p_tables jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare x jsonb; c record;
begin
  perform pg_catalog.pg_advisory_xact_lock(471147);
  for x in select * from jsonb_array_elements(p_tables) loop
    if x->>'t' like 'panel\_%' then raise exception 'reserved name'; end if;
    execute format('create table if not exists public.%I (%s, primary key (%s))', x->>'t',
      (select string_agg(format('%I %s', key, case value when 'bigint' then 'bigint' when 'double' then 'double precision' else 'text' end), ', ') from jsonb_each_text(x->'cols')),
      (select string_agg(format('%I', v), ', ' order by n) from jsonb_array_elements_text(x->'pk') with ordinality as p(v, n)));
    for c in select key, value from jsonb_each_text(x->'cols') loop
      execute format('alter table public.%I add column if not exists %I %s', x->>'t', c.key, case c.value when 'bigint' then 'bigint' when 'double' then 'double precision' else 'text' end);
    end loop;
    execute format('alter table public.%I enable row level security', x->>'t');
    execute format('revoke all on public.%I from anon, authenticated', x->>'t');
    execute format('grant all on public.%I to service_role', x->>'t');
    insert into public.panel_tabs values (x->>'t') on conflict do nothing;
  end loop;
  notify pgrst, 'reload schema';
end $$;

-- What changed since version p_since. Without it, or when that is too long ago: everything. STABLE: all of it is read at one moment.
create or replace function public.panel_sync(p_since bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s public.panel_state; x record; j jsonb; up jsonb; l jsonb := '[]'; fits text;
begin
  select * into s from public.panel_state where id = 1;
  if p_since = s.version then return jsonb_build_object('version', s.version); end if;
  if p_since is null or p_since < s.log_from or p_since > s.version then
    for x in select t from public.panel_tabs order by t loop
      execute format('select coalesce(jsonb_agg(to_jsonb(a)), ''[]'') from public.%I a', x.t) into up;
      l := l || jsonb_build_object('t', x.t, 'up', up);
    end loop;
    return jsonb_build_object('version', s.version, 'full', true, 'writer', s.writer, 'ddl', s.ddl, 'seq', s.seq, 'tables', l);
  end if;
  for x in select t, jsonb_agg(distinct k) keys from public.panel_changes where version > p_since group by t loop
    select string_agg(format('a.%I = (c.k->>%s)::%s', a.attname, u.n - 1, pg_catalog.format_type(a.atttypid, a.atttypmod)), ' and ' order by u.n) into fits
      from pg_catalog.pg_index i cross join lateral unnest(i.indkey::int2[]) with ordinality as u(num, n) join pg_catalog.pg_attribute a on a.attrelid = i.indrelid and a.attnum = u.num
      where i.indrelid = format('public.%I', x.t)::regclass and i.indisprimary;
    execute format('select coalesce(jsonb_agg(to_jsonb(a)), ''[]'') from jsonb_array_elements($1) as c(k) join public.%I a on %s', x.t, fits) into up using x.keys;
    l := l || jsonb_build_object('t', x.t, 'keys', x.keys, 'up', up);
  end loop;
  return jsonb_build_object('version', s.version, 'ddl', s.ddl, 'seq', s.seq, 'tables', l);
end $$;

-- All changes of one request go in together or not at all, and only if nobody else changed anything since version p_version.
-- [{ "t": "clients", "pk": ["id"], "up": [rows], "del": [keys] }]
create or replace function public.panel_save(p_version bigint, p_changes jsonb, p_ddl jsonb, p_seq jsonb, p_writer text) returns bigint language plpgsql security definer set search_path = '' as $$
declare x jsonb; cols text; sets text; pk text; mark text; v bigint;
begin
  select version into v from public.panel_state where id = 1 for update;
  if v <> p_version then raise exception 'panel_moved'; end if;
  v := v + 1;
  for x in select * from jsonb_array_elements(p_changes) loop
    if not exists (select 1 from public.panel_tabs where t = x->>'t') then raise exception 'unknown table'; end if;
    select string_agg(format('%I', c), ', ' order by n), string_agg(format('r->%L', c), ', ' order by n) into pk, mark from jsonb_array_elements_text(x->'pk') with ordinality as p(c, n);
    if jsonb_array_length(x->'del') > 0 then
      execute format('delete from public.%I a using jsonb_populate_recordset(null::public.%I, $1) b where %s', x->>'t', x->>'t', (select string_agg(format('a.%I = b.%I', c, c), ' and ') from jsonb_array_elements_text(x->'pk') c)) using x->'del';
    end if;
    if jsonb_array_length(x->'up') > 0 then
      select string_agg(format('%I', k), ', '), string_agg(format('%I = excluded.%I', k, k), ', ') filter (where not (x->'pk') ? k) into cols, sets from jsonb_object_keys(x->'up'->0) k;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) on conflict (%s) do %s', x->>'t', cols, cols, x->>'t', pk, coalesce('update set ' || sets, 'nothing')) using x->'up';
    end if;
    execute format('insert into public.panel_changes select $1, $2, jsonb_build_array(%s) from jsonb_array_elements($3) r on conflict do nothing', mark) using v, x->>'t', (x->'up') || (x->'del');
  end loop;
  update public.panel_state set version = v, writer = p_writer, holder = null, beat = now(), ddl = coalesce(p_ddl, ddl), seq = p_seq where id = 1;
  if v % 200 = 0 then
    delete from public.panel_changes where version <= v - 5000;
    update public.panel_state set log_from = greatest(log_from, v - 5000) where id = 1;
  end if;
  return v;
end $$;
revoke all on function public.panel_tables(jsonb), public.panel_sync(bigint), public.panel_save(bigint, jsonb, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.panel_tables(jsonb), public.panel_sync(bigint), public.panel_save(bigint, jsonb, jsonb, jsonb, text) to service_role;
grant all on public.panel_state, public.panel_changes, public.panel_tabs to service_role;
-- the files: pictures, scripts, documents; private, up to 50 MB each
insert into storage.buckets (id, name, public, file_size_limit) values ('panel', 'panel', false, 52428800) on conflict (id) do update set public = false, file_size_limit = 52428800;
notify pgrst, 'reload schema';
