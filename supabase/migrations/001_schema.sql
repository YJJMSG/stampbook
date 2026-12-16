-- Stampbook: schema, access rules and functions.
-- Browsers never write stamps directly. Every stamp goes through check_code() and issue_stamp().
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public;

create table private.secret (id int primary key default 1 check (id = 1), key bytea not null);
insert into private.secret (key) values (extensions.gen_random_bytes(32));

create table public.seasons (
  id int generated always as identity primary key,
  name text not null check (length(name) between 1 and 80),
  starts_on date not null, ends_on date not null check (ends_on >= starts_on),
  pass_until date,
  min_total int not null default 25 check (min_total between 1 and 500),
  min_attraction int not null default 18 check (min_attraction between 0 and 500),
  min_neighbourhood int not null default 2 check (min_neighbourhood between 0 and 500),
  tiers int[] not null default '{25,35,45}',
  is_current boolean not null default false
);
create unique index one_current_season on public.seasons (is_current) where is_current;

create table public.employers (
  id int generated always as identity primary key,
  name text not null unique check (length(name) between 1 and 120),
  join_code text not null unique default upper(encode(extensions.gen_random_bytes(5), 'hex')),
  auto_verify boolean not null default false,
  active boolean not null default true
);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  passport_no text not null unique,
  full_name text not null check (length(full_name) between 2 and 80),
  employer_id int references public.employers (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'blocked')),
  created_at timestamptz not null default now()
);
create index on public.profiles (employer_id);

create table public.places (
  id int generated always as identity primary key,
  name text not null check (length(name) between 1 and 120),
  kind text not null check (kind in ('attraction', 'neighbourhood', 'dayout', 'hotel', 'other')),
  points int not null default 1 check (points between 1 and 10),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  address text not null default '', hours text not null default '',
  how text not null default '', how_zh text not null default '',
  offer text not null default '', notice text not null default '',
  url text not null default '' check (url = '' or url ~ '^https?://'),
  active boolean not null default true
);

create table public.place_codes (
  place_id int primary key references public.places (id) on delete cascade,
  code text not null unique default upper(encode(extensions.gen_random_bytes(5), 'hex'))
);

create table public.place_staff (
  user_id uuid not null references auth.users (id) on delete cascade,
  place_id int not null references public.places (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, place_id)
);
create index on public.place_staff (place_id);

create table public.admins (user_id uuid primary key references auth.users (id) on delete cascade);

create table public.stamps (
  id bigint generated always as identity primary key,
  season_id int not null references public.seasons (id),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  place_id int not null references public.places (id),
  kind text not null, points int not null,
  issued_by uuid references auth.users (id) on delete set null,
  source text not null default 'scan' check (source in ('scan', 'paper')),
  issued_at timestamptz not null default now(),
  voided_at timestamptz, voided_by uuid references auth.users (id) on delete set null, void_reason text
);
create unique index one_live_stamp on public.stamps (season_id, user_id, place_id) where voided_at is null;
create index on public.stamps (place_id, issued_at desc);
create index on public.stamps (user_id);
create index on public.stamps (issued_by);
create index on public.stamps (voided_by);

create table public.notices (
  id int generated always as identity primary key,
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.draws (
  id int generated always as identity primary key,
  season_id int not null references public.seasons (id),
  prize text not null check (length(prize) between 1 and 200),
  min_total int not null, pool_size int not null,
  run_by uuid references auth.users (id) on delete set null,
  run_at timestamptz not null default now()
);
create index on public.draws (season_id);
create index on public.draws (run_by);
create table public.draw_winners (
  draw_id int not null references public.draws (id) on delete cascade,
  passport_no text not null,
  user_id uuid references public.profiles (user_id) on delete set null,
  primary key (draw_id, passport_no)
);
create index on public.draw_winners (user_id);

create table private.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  place_id int not null references public.places (id) on delete cascade,
  staff_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '5 minutes'
);
create table private.scan_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  place_id int references public.places (id) on delete cascade,
  staff_id uuid references auth.users (id) on delete set null,
  result text not null
);
create index on private.scan_log (staff_id, at);
create table private.attempts (user_id uuid not null references auth.users (id) on delete cascade, at timestamptz not null default now());
create index on private.attempts (user_id, at);

-- ---------- helpers ----------
create function private.today() returns date language sql stable set search_path = '' as
$$ select (now() at time zone 'America/Vancouver')::date $$;

create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;

create function private.need_admin() returns void language plpgsql stable set search_path = '' as
$$ begin if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if; end $$;

create function private.works_at(p int) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_admin() or exists (select 1 from public.place_staff where user_id = (select auth.uid()) and place_id = p) $$;

create function private.slot() returns bigint language sql volatile set search_path = '' as
$$ select floor(extract(epoch from clock_timestamp()) / 30)::bigint $$;

create function private.code(p_no text, p_slot bigint) returns text language sql stable security definer set search_path = '' as
$$ select lpad(((('x' || substr(encode(extensions.hmac(convert_to(p_no || ':' || p_slot, 'UTF8'), key, 'sha256'), 'hex'), 1, 15))::bit(60)::bigint) % 1000000)::text, 6, '0') from private.secret $$;

create function private.new_passport_no() returns text language plpgsql volatile set search_path = '' as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea; r text;
begin
  loop
    b := extensions.gen_random_bytes(7); r := '';
    for i in 0..6 loop r := r || substr(a, 1 + get_byte(b, i) % 31, 1); end loop;
    exit when not exists (select 1 from public.profiles where passport_no = r);
  end loop;
  return r;
end $$;

create function private.too_many() returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  if (select count(*) from private.attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then return true; end if;
  insert into private.attempts (user_id) values (auth.uid());
  return false;
end $$;

-- One row per participant with live totals and whether the pass rules are met.
create function private.totals(p_season int) returns table (user_id uuid, total int, attraction int, neighbourhood int, passed boolean)
language sql stable set search_path = '' as $$
  select s.user_id, sum(s.points)::int,
    coalesce(sum(s.points) filter (where s.kind = 'attraction'), 0)::int,
    coalesce(sum(s.points) filter (where s.kind in ('neighbourhood', 'dayout')), 0)::int,
    sum(s.points) >= min(z.min_total)
      and coalesce(sum(s.points) filter (where s.kind = 'attraction'), 0) >= min(z.min_attraction)
      and coalesce(sum(s.points) filter (where s.kind in ('neighbourhood', 'dayout')), 0) >= min(z.min_neighbourhood)
  from public.stamps s join public.seasons z on z.id = s.season_id
  where s.season_id = p_season and s.voided_at is null group by s.user_id $$;

create function private.add_code() returns trigger language plpgsql security definer set search_path = '' as
$$ begin insert into public.place_codes (place_id) values (new.id); return new; end $$;
create trigger place_code after insert on public.places for each row execute function private.add_code();

-- ---------- participant ----------
create function public.me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'admin', private.is_admin(),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'how', p.how, 'how_zh', p.how_zh, 'points', p.points) order by p.name)
       from public.places p where p.active and (private.is_admin() or exists (select 1 from public.place_staff x where x.place_id = p.id and x.user_id = auth.uid()))), '[]'),
    'profile', (select jsonb_build_object('name', f.full_name, 'passport_no', f.passport_no, 'status', f.status, 'employer', e.name)
       from public.profiles f left join public.employers e on e.id = f.employer_id where f.user_id = auth.uid()),
    'stamps', coalesce((select jsonb_agg(jsonb_build_object('place_id', s.place_id, 'name', p.name, 'kind', s.kind, 'points', s.points, 'at', s.issued_at) order by s.issued_at desc)
       from public.stamps s join public.places p on p.id = s.place_id join public.seasons z on z.id = s.season_id and z.is_current
       where s.user_id = auth.uid() and s.voided_at is null), '[]'),
    'totals', (select to_jsonb(t) - 'user_id' from private.totals((select id from public.seasons where is_current)) t where t.user_id = auth.uid()),
    'wins', coalesce((select jsonb_agg(d.prize) from public.draw_winners w join public.draws d on d.id = w.draw_id
       join public.seasons z on z.id = d.season_id and z.is_current where w.user_id = auth.uid()), '[]')) $$;

create function public.join_challenge(p_name text, p_code text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare e public.employers;
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_name is null or length(trim(p_name)) not between 2 and 80 then return '{"error":"bad_name"}'; end if;
  if private.too_many() then return '{"error":"too_many"}'; end if;
  select * into e from public.employers where join_code = upper(trim(p_code)) and active;
  if not found then return '{"error":"bad_code"}'; end if;
  insert into public.profiles (user_id, passport_no, full_name, employer_id, status)
  values (auth.uid(), private.new_passport_no(), trim(p_name), e.id, case when e.auto_verify then 'verified' else 'pending' end)
  on conflict (user_id) do nothing;
  if not found then return '{"error":"already_joined"}'; end if;
  return '{"ok":true}';
end $$;

create function public.my_code() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare f public.profiles; s bigint := private.slot();
begin
  select * into f from public.profiles where user_id = auth.uid();
  if not found or f.status <> 'verified' then return '{"error":"not_verified"}'; end if;
  return jsonb_build_object('passport_no', f.passport_no, 'code', private.code(f.passport_no, s),
    'ms_left', ceil(((s + 1) * 30 - extract(epoch from clock_timestamp())) * 1000));
end $$;

create function public.redeem_staff_code(p_code text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p int;
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if private.too_many() then return '{"error":"too_many"}'; end if;
  select place_id into p from public.place_codes where code = upper(trim(p_code));
  if not found then return '{"error":"bad_code"}'; end if;
  insert into public.place_staff (user_id, place_id) values (auth.uid(), p) on conflict do nothing;
  return '{"ok":true}';
end $$;

create function public.delete_my_account() returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if private.is_admin() and (select count(*) from public.admins) = 1 then raise exception 'last_admin'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- staff ----------
create function public.check_code(p_place int, p_no text, p_code text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare f public.profiles; z public.seasons; s bigint := private.slot(); r text; t uuid; emp text;
begin
  if not private.works_at(p_place) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from private.scan_log where staff_id = auth.uid() and result = 'bad_code' and at > now() - interval '10 minutes') >= 20
    then return '{"result":"too_many"}'; end if;
  select * into z from public.seasons where is_current;
  select * into f from public.profiles where passport_no = upper(trim(p_no));
  if f.user_id is null then r := 'bad_code';
  elsif p_code is distinct from private.code(f.passport_no, s) and p_code is distinct from private.code(f.passport_no, s - 1) then
    r := case when exists (select 1 from generate_series(2, 40) g where p_code = private.code(f.passport_no, s - g)) then 'expired' else 'bad_code' end;
  elsif f.user_id = auth.uid() then r := 'self';
  elsif f.status <> 'verified' then r := 'not_verified';
  elsif z.id is null or private.today() not between z.starts_on and z.ends_on
    or not exists (select 1 from public.places where id = p_place and active) then r := 'closed';
  elsif exists (select 1 from public.stamps where season_id = z.id and user_id = f.user_id and place_id = p_place and voided_at is null) then r := 'already';
  else r := 'ok'; end if;
  insert into private.scan_log (place_id, staff_id, result) values (p_place, auth.uid(), r);
  if r <> 'ok' then return jsonb_build_object('result', r); end if;
  insert into private.tickets (user_id, place_id, staff_id) values (f.user_id, p_place, auth.uid()) returning id into t;
  select name into emp from public.employers where id = f.employer_id;
  return jsonb_build_object('result', 'ok', 'ticket', t, 'name', f.full_name, 'employer', emp);
end $$;

create function public.issue_stamp(p_ticket uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare t private.tickets; i bigint; p public.places;
begin
  delete from private.tickets where id = p_ticket and staff_id = auth.uid() returning * into t;
  if t.id is null or t.expires_at < now() or not private.works_at(t.place_id) then return '{"result":"expired"}'; end if;
  if not exists (select 1 from public.profiles where user_id = t.user_id and status = 'verified') then return '{"result":"not_verified"}'; end if;
  select * into p from public.places where id = t.place_id and active;
  if p.id is null then return '{"result":"closed"}'; end if;
  insert into public.stamps (season_id, user_id, place_id, kind, points, issued_by)
  select z.id, t.user_id, p.id, p.kind, p.points, auth.uid() from public.seasons z
  where z.is_current and private.today() between z.starts_on and z.ends_on
  on conflict do nothing returning id into i;
  if i is null then return '{"result":"already"}'; end if;
  return jsonb_build_object('result', 'ok', 'stamp', i, 'points', p.points);
end $$;

create function public.place_recent(p_place int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.works_at(p_place) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x) from (
    select s.id, f.full_name as name, s.issued_at as at,
      private.is_admin() or (s.issued_by = auth.uid() and s.issued_at > now() - interval '15 minutes') as can_undo
    from public.stamps s join public.profiles f on f.user_id = s.user_id
    where s.place_id = p_place and s.voided_at is null and s.issued_at > now() - interval '24 hours' order by s.issued_at desc limit 20) x), '[]');
end $$;

create function public.void_stamp(p_stamp bigint, p_reason text default '') returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.stamps s set voided_at = now(), voided_by = auth.uid(), void_reason = left(p_reason, 200)
  where s.id = p_stamp and s.voided_at is null
    and (private.is_admin() or (s.issued_by = auth.uid() and s.source = 'scan' and s.issued_at > now() - interval '15 minutes' and private.works_at(s.place_id)));
  if not found then return '{"error":"too_late"}'; end if;
  return '{"ok":true}';
end $$;

-- ---------- organizer ----------
create function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare z int := (select id from public.seasons where is_current);
begin
  perform private.need_admin();
  return jsonb_build_object(
    'participants', (select count(*) from public.profiles where status = 'verified'),
    'pending', (select count(*) from public.profiles where status = 'pending'),
    'points', (select coalesce(sum(points), 0) from public.stamps where season_id = z and voided_at is null),
    'passes', (select count(*) from private.totals(z) t join public.profiles f on f.user_id = t.user_id where t.passed and f.status = 'verified'),
    'refused', (select count(*) from private.scan_log where result in ('bad_code', 'expired', 'already', 'self', 'not_verified')
       and at >= (select starts_on from public.seasons where id = z)),
    'places', coalesce((select jsonb_agg(x) from (select p.name, count(*)::int as n from public.stamps s join public.places p on p.id = s.place_id
       where s.season_id = z and s.voided_at is null group by p.id order by n desc, p.name) x), '[]'),
    'days', coalesce((select jsonb_agg(x) from (select (issued_at at time zone 'America/Vancouver')::date as day, count(*)::int as n from public.stamps
       where season_id = z and voided_at is null group by 1 order by 1 desc limit 45) x), '[]'),
    'employers', coalesce((select jsonb_agg(x) from (select e.name, count(distinct f.user_id)::int as people, count(distinct s.user_id)::int as active
       from public.employers e join public.profiles f on f.employer_id = e.id
       left join public.stamps s on s.user_id = f.user_id and s.season_id = z and s.voided_at is null group by e.id order by people desc, e.name limit 100) x), '[]'));
end $$;

create function public.admin_participants(p_q text default '', p_status text default '', p_limit int default 50, p_offset int default 0)
returns table (user_id uuid, passport_no text, full_name text, email text, employer text, status text, total int, attraction int, neighbourhood int, passed boolean, found bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return query select f.user_id, f.passport_no, f.full_name, u.email::text, e.name, f.status,
    coalesce(t.total, 0), coalesce(t.attraction, 0), coalesce(t.neighbourhood, 0), coalesce(t.passed, false), count(*) over ()
  from public.profiles f join auth.users u on u.id = f.user_id left join public.employers e on e.id = f.employer_id
  left join private.totals((select id from public.seasons where is_current)) t on t.user_id = f.user_id
  where (p_status = '' or f.status = p_status)
    and (p_q = '' or strpos(lower(f.full_name || ' ' || f.passport_no || ' ' || coalesce(u.email, '') || ' ' || coalesce(e.name, '')), lower(p_q)) > 0)
  order by f.status = 'pending' desc, f.full_name, f.user_id limit least(p_limit, 1000) offset greatest(p_offset, 0);
end $$;

create function public.admin_set_status(p_user uuid, p_status text) returns void language plpgsql volatile security definer set search_path = '' as
$$ begin perform private.need_admin(); update public.profiles set status = p_status where user_id = p_user; end $$;

create function public.admin_add_paper_stamp(p_no text, p_place int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare u uuid; i bigint;
begin
  perform private.need_admin();
  select user_id into u from public.profiles where passport_no = upper(trim(p_no));
  if u is null then return '{"error":"no_passport"}'; end if;
  insert into public.stamps (season_id, user_id, place_id, kind, points, issued_by, source)
  select z.id, u, p.id, p.kind, p.points, auth.uid(), 'paper' from public.seasons z, public.places p where z.is_current and p.id = p_place
  on conflict do nothing returning id into i;
  if i is null then return '{"error":"already"}'; end if;
  return '{"ok":true}';
end $$;

create function public.admin_staff() returns table (user_id uuid, place_id int, place text, email text) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return query select s.user_id, s.place_id, p.name, u.email::text from public.place_staff s
    join public.places p on p.id = s.place_id join auth.users u on u.id = s.user_id order by p.name, u.email;
end $$;

create function public.admin_run_draw(p_prize text, p_min_total int, p_winners int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare z int; d int; ids uuid[];
begin
  perform private.need_admin();
  -- The lock keeps two draws from picking the same person at once.
  select id into z from public.seasons where is_current for update;
  if z is null then return '{"error":"no_season"}'; end if;
  if p_winners is null or p_winners not between 1 and 500 or length(trim(coalesce(p_prize, ''))) < 1 then return '{"error":"bad_input"}'; end if;
  select array_agg(f.user_id) into ids from private.totals(z) t join public.profiles f on f.user_id = t.user_id
    where t.passed and t.total >= p_min_total and f.status = 'verified'
      and not exists (select 1 from public.draw_winners w join public.draws x on x.id = w.draw_id where x.season_id = z and w.user_id = f.user_id);
  if ids is null then return '{"error":"nobody"}'; end if;
  insert into public.draws (season_id, prize, min_total, pool_size, run_by) values (z, trim(p_prize), p_min_total, cardinality(ids), auth.uid()) returning id into d;
  insert into public.draw_winners (draw_id, passport_no, user_id)
    select d, f.passport_no, f.user_id from public.profiles f where f.user_id = any (ids) order by extensions.gen_random_bytes(16) limit p_winners;
  return jsonb_build_object('ok', true, 'pool', cardinality(ids));
end $$;

create function public.admin_draws() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return coalesce((select jsonb_agg(x) from (select d.id, d.prize, d.min_total, d.pool_size, d.run_at,
    (select jsonb_agg(jsonb_build_object('no', w.passport_no, 'name', f.full_name, 'email', u.email)) from public.draw_winners w
      left join public.profiles f on f.user_id = w.user_id left join auth.users u on u.id = w.user_id where w.draw_id = d.id) as winners
    from public.draws d join public.seasons z on z.id = d.season_id and z.is_current order by d.id desc) x), '[]');
end $$;

create function public.admin_set_season(p_id int) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.need_admin();
  if not exists (select 1 from public.seasons where id = p_id) then raise exception 'no_season'; end if;
  update public.seasons set is_current = false where is_current;
  update public.seasons set is_current = true where id = p_id;
end $$;

-- Run once from the SQL editor: select private.make_admin('you@example.com');
create function private.make_admin(p_email text) returns text language plpgsql volatile set search_path = '' as $$
begin
  insert into public.admins (user_id) select id from auth.users where lower(email) = lower(p_email) on conflict do nothing;
  return case when found then 'done' else 'no such user, or already an admin' end;
end $$;

-- ---------- access ----------
do $$ declare t text; begin
  foreach t in array array['seasons','employers','profiles','places','place_codes','place_staff','admins','stamps','notices','draws','draw_winners'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;
revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;

grant select on public.seasons, public.places, public.notices to anon, authenticated;
grant insert, update, delete on public.places, public.notices to authenticated;
grant insert, update on public.seasons to authenticated;
grant select, insert, update on public.employers to authenticated;
grant select, update on public.place_codes to authenticated;
grant select, delete on public.place_staff to authenticated;

create policy read on public.seasons for select to anon, authenticated using (true);
create policy add on public.seasons for insert to authenticated with check ((select private.is_admin()));
create policy edit on public.seasons for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy read on public.places for select to anon, authenticated using (active or (select private.is_admin()));
create policy add on public.places for insert to authenticated with check ((select private.is_admin()));
create policy edit on public.places for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy remove on public.places for delete to authenticated using ((select private.is_admin()));
create policy read on public.notices for select to anon, authenticated using (true);
create policy add on public.notices for insert to authenticated with check ((select private.is_admin()));
create policy remove on public.notices for delete to authenticated using ((select private.is_admin()));
create policy admin_all on public.employers for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.place_codes for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.place_staff for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('me','join_challenge','my_code','redeem_staff_code','delete_my_account','check_code','issue_stamp','place_recent','void_stamp',
      'admin_stats','admin_participants','admin_set_status','admin_add_paper_stamp','admin_staff','admin_run_draw','admin_draws','admin_set_season') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
