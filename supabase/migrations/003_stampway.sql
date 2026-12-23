-- Adds place questions, one-day closures, a hotel cap, offer use, stamp review and fuller reports.
-- Only adds to 001: no table, column or row is removed.
alter table public.seasons add column max_hotel int check (max_hotel between 0 and 500); -- null means no cap
alter table public.places add column closed_on date;

create table public.place_questions (
  id int generated always as identity primary key,
  place_id int not null references public.places (id) on delete cascade,
  question text not null check (length(question) between 1 and 300), question_zh text not null default '',
  options text[] not null check (cardinality(options) between 2 and 6), options_zh text[] not null default '{}',
  answer int not null check (answer >= 1),
  check (answer <= cardinality(options)),
  check (cardinality(options_zh) in (0, cardinality(options)))
);
create index on public.place_questions (place_id);

create table private.quiz_done (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  question_id int not null references public.place_questions (id) on delete cascade,
  season_id int not null references public.seasons (id) on delete cascade,
  primary key (user_id, question_id, season_id)
);
create index on private.quiz_done (question_id);
create table private.quiz_tries (user_id uuid not null references public.profiles (user_id) on delete cascade, at timestamptz not null default now());
create index on private.quiz_tries (user_id, at);

create table public.offer_uses (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  place_id int not null references public.places (id) on delete cascade,
  season_id int not null references public.seasons (id) on delete cascade,
  used_on date not null,
  primary key (user_id, place_id, season_id, used_on)
);
create index on public.offer_uses (place_id);
create index on public.offer_uses (season_id);

create table private.flag_reviews (
  stamp_id bigint primary key references public.stamps (id) on delete cascade,
  reviewed_by uuid references auth.users (id) on delete set null, at timestamptz not null default now()
);

-- ---------- helpers ----------
create or replace function private.totals(p_season int) returns table (user_id uuid, total int, attraction int, neighbourhood int, passed boolean)
language sql stable set search_path = '' as $$
  with a as (
    select s.user_id,
      coalesce(sum(s.points) filter (where s.kind = 'attraction'), 0)::int as att,
      coalesce(sum(s.points) filter (where s.kind in ('neighbourhood', 'dayout')), 0)::int as hood,
      coalesce(sum(s.points) filter (where s.kind = 'hotel'), 0)::int as hot,
      coalesce(sum(s.points) filter (where s.kind = 'other'), 0)::int as oth
    from public.stamps s where s.season_id = p_season and s.voided_at is null group by s.user_id),
  b as (select a.*, z.min_total, z.min_attraction, z.min_neighbourhood, att + hood + oth + least(hot, coalesce(z.max_hotel, hot)) as tot
    from a cross join public.seasons z where z.id = p_season)
  select b.user_id, tot, att, hood, tot >= min_total and att >= min_attraction and hood >= min_neighbourhood from b $$;

create function private.quiz_left(p_user uuid, p_place int) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.place_questions q where q.place_id = p_place and not exists (
    select 1 from private.quiz_done d join public.seasons z on z.id = d.season_id and z.is_current where d.user_id = p_user and d.question_id = q.id) $$;

-- Straight-line kilometres.
create function private.km(a_lat float8, a_lng float8, b_lat float8, b_lng float8) returns float8 language sql immutable set search_path = '' as $$
  select 12742 * asin(least(1, sqrt(power(sin(radians(b_lat - a_lat) / 2), 2) + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2)))) $$;

-- Two scanned stamps in a row, over 3 km apart, that would need more than 120 km/h. Paper stamps carry no visit time.
create function private.flags(p_season int) returns table (stamp_id bigint, user_id uuid, place_a int, at_a timestamptz, place_b int, at_b timestamptz, dist float8)
language sql stable set search_path = '' as $$
  with s as (select x.id, x.user_id, x.place_id, x.issued_at, p.lat, p.lng,
      lag(x.place_id) over w as p0, lag(x.issued_at) over w as t0, lag(p.lat) over w as la0, lag(p.lng) over w as ln0
    from public.stamps x join public.places p on p.id = x.place_id
    where x.season_id = p_season and x.voided_at is null and x.source = 'scan'
    window w as (partition by x.user_id order by x.issued_at, x.id)),
  d as (select s.*, private.km(la0, ln0, lat, lng) as k from s where p0 is not null)
  select d.id, d.user_id, p0, t0, place_id, issued_at, k from d
  where k > 3 and k / greatest(extract(epoch from issued_at - t0) / 3600, 1.0 / 60) > 120
    and not exists (select 1 from private.flag_reviews r where r.stamp_id = d.id) $$;

-- ---------- participant ----------
create or replace function public.me() returns jsonb language sql stable security definer set search_path = '' as $$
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
       join public.seasons z on z.id = d.season_id and z.is_current where w.user_id = auth.uid()), '[]'),
    'quiz', coalesce((select jsonb_object_agg(q.place_id, private.quiz_left(auth.uid(), q.place_id)) from (select distinct place_id from public.place_questions) q), '{}'),
    'used_today', coalesce((select jsonb_agg(o.place_id) from public.offer_uses o join public.seasons z on z.id = o.season_id and z.is_current
       where o.user_id = auth.uid() and o.used_on = private.today()), '[]')) $$;

-- Questions still to answer at one place. The answer itself is never sent.
create function public.place_quiz(p_place int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return jsonb_build_object('total', (select count(*) from public.place_questions where place_id = p_place),
    'left', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'question', q.question, 'question_zh', q.question_zh, 'options', q.options, 'options_zh', q.options_zh) order by q.id)
      from public.place_questions q where q.place_id = p_place and not exists (select 1 from private.quiz_done d join public.seasons z on z.id = d.season_id and z.is_current
        where d.user_id = auth.uid() and d.question_id = q.id)), '[]'));
end $$;

create function public.answer_question(p_question int, p_choice int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare a int; z int := (select id from public.seasons where is_current);
begin
  if z is null or not exists (select 1 from public.profiles where user_id = auth.uid() and status <> 'blocked') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from private.quiz_tries where user_id = auth.uid() and at > now() - interval '10 minutes') >= 30 then return '{"error":"slow_down"}'; end if;
  select answer into a from public.place_questions where id = p_question;
  if a is null then return '{"error":"gone"}'; end if;
  if a is distinct from p_choice then
    insert into private.quiz_tries (user_id) values (auth.uid());
    return '{"right":false}';
  end if;
  insert into private.quiz_done (user_id, question_id, season_id) values (auth.uid(), p_question, z) on conflict do nothing;
  return '{"right":true}';
end $$;

create function public.use_offer(p_place int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare z int := (select id from public.seasons where is_current);
begin
  if not exists (select 1 from private.totals(z) t join public.profiles f on f.user_id = t.user_id where t.user_id = auth.uid() and t.passed and f.status = 'verified')
    then return '{"error":"no_pass"}'; end if;
  if not exists (select 1 from public.places where id = p_place and active and offer <> '') then return '{"error":"gone"}'; end if;
  insert into public.offer_uses (user_id, place_id, season_id, used_on) values (auth.uid(), p_place, z, private.today()) on conflict do nothing;
  return '{"ok":true}';
end $$;

-- ---------- staff ----------
create or replace function public.check_code(p_place int, p_no text, p_code text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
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
    or not exists (select 1 from public.places where id = p_place and active and closed_on is distinct from private.today()) then r := 'closed';
  elsif exists (select 1 from public.stamps where season_id = z.id and user_id = f.user_id and place_id = p_place and voided_at is null) then r := 'already';
  elsif private.quiz_left(f.user_id, p_place) > 0 then r := 'task';
  else r := 'ok'; end if;
  insert into private.scan_log (place_id, staff_id, result) values (p_place, auth.uid(), r);
  if r <> 'ok' then return jsonb_build_object('result', r); end if;
  insert into private.tickets (user_id, place_id, staff_id) values (f.user_id, p_place, auth.uid()) returning id into t;
  select name into emp from public.employers where id = f.employer_id;
  return jsonb_build_object('result', 'ok', 'ticket', t, 'name', f.full_name, 'employer', emp);
end $$;

-- ---------- organizer ----------
create function public.admin_insights() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare z public.seasons;
begin
  perform private.need_admin();
  select * into z from public.seasons where is_current;
  return (with t as (select f.user_id, coalesce(x.total, 0) as total, coalesce(x.passed, false) as passed
      from public.profiles f left join private.totals(z.id) x on x.user_id = f.user_id where f.status = 'verified')
    select jsonb_build_object(
      'spread', (select jsonb_agg(jsonb_build_object('from', b * 5, 'n', (select count(*) from t where least(total / 5, 9) = b)) order by b) from generate_series(0, 9) b),
      'near', (select count(*) from t where not passed and total >= z.min_total - 5),
      'pass_used', (select count(distinct o.user_id) from public.offer_uses o join t on t.user_id = o.user_id and t.passed where o.season_id = z.id),
      'flags', (select count(*) from private.flags(z.id)),
      'weeks', coalesce((select jsonb_agg(w) from (select 1 + ((s.issued_at at time zone 'America/Vancouver')::date - z.starts_on) / 7 as week, sum(s.points)::int as n
         from public.stamps s where s.season_id = z.id and s.voided_at is null and (s.issued_at at time zone 'America/Vancouver')::date >= z.starts_on group by 1 order by 1) w), '[]'),
      'quiet', coalesce((select jsonb_agg(q) from (select p.name, count(s.id)::int as n from public.places p
         left join public.stamps s on s.place_id = p.id and s.season_id = z.id and s.voided_at is null where p.active group by p.id order by n, p.name limit 8) q), '[]')));
end $$;

create function public.admin_flags() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('stamp', x.stamp_id, 'user_id', x.user_id, 'name', f.full_name, 'passport_no', f.passport_no, 'employer', e.name,
      'place_a', a.name, 'at_a', x.at_a, 'place_b', b.name, 'at_b', x.at_b, 'km', round(x.dist::numeric, 1)) order by x.at_b desc)
    from private.flags((select id from public.seasons where is_current)) x join public.profiles f on f.user_id = x.user_id left join public.employers e on e.id = f.employer_id
    join public.places a on a.id = x.place_a join public.places b on b.id = x.place_b), '[]');
end $$;

create function public.admin_accept_flag(p_stamp bigint) returns void language plpgsql volatile security definer set search_path = '' as $$
begin perform private.need_admin(); insert into private.flag_reviews (stamp_id, reviewed_by) values (p_stamp, auth.uid()) on conflict do nothing; end $$;

create function public.admin_stamps(p_user uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', p.name, 'points', s.points, 'at', s.issued_at, 'source', s.source, 'voided', s.voided_at is not null) order by s.issued_at desc)
    from public.stamps s join public.places p on p.id = s.place_id join public.seasons z on z.id = s.season_id and z.is_current where s.user_id = p_user), '[]');
end $$;

-- A lost or shared passport gets a new number. Codes made from the old number stop working at once.
create function public.admin_reissue(p_user uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare n text := private.new_passport_no();
begin
  perform private.need_admin();
  update public.profiles set passport_no = n where user_id = p_user;
  if not found then return '{"error":"no_passport"}'; end if;
  return jsonb_build_object('passport_no', n);
end $$;

create function public.admin_close_today(p_place int, p_closed boolean) returns void language plpgsql volatile security definer set search_path = '' as $$
begin perform private.need_admin(); update public.places set closed_on = case when p_closed then private.today() end where id = p_place; end $$;

create or replace function public.admin_run_draw(p_prize text, p_min_total int, p_winners int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare z int; d int; ids uuid[];
begin
  perform private.need_admin();
  -- The lock keeps two draws from picking the same person at once.
  select id into z from public.seasons where is_current for update;
  if z is null then return '{"error":"no_season"}'; end if;
  if p_winners is null or p_winners not between 1 and 500 or length(trim(coalesce(p_prize, ''))) < 1 then return '{"error":"bad_input"}'; end if;
  select array_agg(f.user_id) into ids from private.totals(z) t join public.profiles f on f.user_id = t.user_id
    where t.passed and t.total >= p_min_total and f.status = 'verified'
      and f.user_id not in (select g.user_id from private.flags(z) g)
      and not exists (select 1 from public.draw_winners w join public.draws x on x.id = w.draw_id where x.season_id = z and w.user_id = f.user_id);
  if ids is null then return '{"error":"nobody"}'; end if;
  insert into public.draws (season_id, prize, min_total, pool_size, run_by) values (z, trim(p_prize), p_min_total, cardinality(ids), auth.uid()) returning id into d;
  insert into public.draw_winners (draw_id, passport_no, user_id)
    select d, f.passport_no, f.user_id from public.profiles f where f.user_id = any (ids) order by extensions.gen_random_bytes(16) limit p_winners;
  return jsonb_build_object('ok', true, 'pool', cardinality(ids));
end $$;

-- ---------- access ----------
alter table public.place_questions enable row level security;
alter table public.offer_uses enable row level security;
revoke all on public.place_questions, public.offer_uses from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on function private.quiz_left(uuid, int), private.km(float8, float8, float8, float8), private.flags(int) from public, anon, authenticated;
grant select, insert, update, delete on public.place_questions to authenticated;
create policy admin_all on public.place_questions for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('place_quiz', 'answer_question', 'use_offer', 'admin_insights', 'admin_flags', 'admin_accept_flag', 'admin_stamps', 'admin_reissue', 'admin_close_today') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ---------- sample questions ----------
-- Only for places whose listing already asks for a hunt or an on-site challenge. Replace them with each partner's own.
insert into public.place_questions (place_id, question, question_zh, options, options_zh, answer)
select p.id, q.question, q.question_zh, q.options, q.options_zh, q.answer from (values
  (1, 'Gastown', 'What powers the whistle on the street clock?', '街头那座钟靠什么鸣笛？', array['Water', 'Steam', 'A battery'], array['水', '蒸汽', '电池'], 2),
  (2, 'Gastown', 'Which street does the clock stand on?', '这座钟在哪条街上？', array['Water Street', 'Robson Street', 'Denman Street'], array['Water Street', 'Robson Street', 'Denman Street'], 1),
  (3, 'West End', 'What are the bronze figures at Morton Park doing?', 'Morton Park 的铜像人物在做什么？', array['Sleeping', 'Dancing', 'Laughing'], array['睡觉', '跳舞', '大笑'], 3),
  (4, 'West End', 'Which bay is at the foot of Denman Street?', 'Denman Street 尽头是哪个海湾？', array['English Bay', 'Deep Bay', 'Boundary Bay'], array['English Bay', 'Deep Bay', 'Boundary Bay'], 1),
  (5, 'Vancouver Police Museum & Archives', 'What did this building once house?', '这栋楼以前是做什么用的？', array['A brewery', 'The city morgue', 'A theatre'], array['啤酒厂', '市立停尸房', '剧院'], 2)
) as q (n, place, question, question_zh, options, options_zh, answer) join public.places p on p.name = q.place order by q.n;
