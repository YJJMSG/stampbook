"""Database rules test. Run against an EMPTY throwaway database:
   psql $DB -f tests/stub.sql -f supabase/migrations/001_schema.sql -f supabase/migrations/002_seed.sql -f supabase/migrations/003_stampway.sql
   DB="host=/tmp port=5544 user=postgres" python3 tests/test_db.py"""
import os, psycopg2, uuid
DB = os.environ.get('DB', 'host=/tmp port=5544 user=postgres')
con = psycopg2.connect(DB); con.autocommit = True
cur = con.cursor()

def root(q, *a):
    cur.execute(q, a); return cur.fetchall() if cur.description else None

def as_user(uid, q, *a):
    """Run one statement exactly as a signed-in browser would."""
    cur.execute('begin')
    try:
        cur.execute("select set_config('request.jwt.claim.sub', %s, true)", (uid or '',))
        cur.execute('set local role ' + ('authenticated' if uid else 'anon'))
        cur.execute(q, a); r = cur.fetchall() if cur.description else cur.rowcount
        cur.execute('commit'); return r
    except psycopg2.Error as e:
        cur.execute('rollback'); return 'ERR ' + (e.pgcode or '')

def rpc(uid, fn, *a):
    r = as_user(uid, f"select public.{fn}({','.join(['%s'] * len(a))})", *a)
    return r[0][0] if isinstance(r, list) and r else r

def user(n):
    u = str(uuid.uuid4()); root('insert into auth.users values (%s,%s)', u, n + '-' + u[:6] + '@test.example'); return u

n = 0
def ok(name, got, want):
    global n
    assert got == want, f'{name}: got {got!r}, want {want!r}'
    n += 1; print('ok  ', name)

admin, jo, sam, desk, other, nobody = map(user, ['admin', 'jo', 'sam', 'desk', 'other', 'nobody'])
mail = root('select email from auth.users where id=%s', admin)[0][0]
ok('bootstrap admin', root('select private.make_admin(%s)', mail)[0][0], 'done')
ok('user cannot make admins', rpc(jo, 'me')['admin'], False)
ok('make_admin hidden', as_user(jo, "select private.make_admin('x')"), 'ERR 42501')

as_user(admin, "insert into public.employers (name, auto_verify) values ('Auto Hotel', true), ('Manual Hotel', false)")
codes = dict(root('select name, join_code from public.employers'))
ok('user cannot read employer codes', as_user(jo, 'select * from public.employers'), [])
ok('user cannot read staff codes', as_user(jo, 'select * from public.place_codes'), [])
for t in ['stamps', 'profiles', 'admins', 'draws', 'draw_winners']:
    ok(f'table {t} closed', as_user(jo, f'select * from public.{t}'), 'ERR 42501')
    ok(f'table {t} closed to visitors', as_user(None, f'select * from public.{t}'), 'ERR 42501')
ok('cannot insert stamp', as_user(jo, "insert into public.stamps (season_id,user_id,place_id,kind,points) values (1,%s,1,'attraction',9)", jo), 'ERR 42501')
ok('cannot make self admin', as_user(jo, 'insert into public.admins values (%s)', jo), 'ERR 42501')
ok('cannot make self staff', as_user(jo, 'insert into public.place_staff (user_id,place_id) values (%s,1)', jo), 'ERR 42501')
ok('cannot edit places', as_user(jo, 'update public.places set points=10'), 0)
ok('cannot add places', as_user(jo, "insert into public.places (name,kind) values ('x','other')"), 'ERR 42501')
ok('cannot edit rules', as_user(jo, 'update public.seasons set min_total=1'), 0)
ok('cannot read signing key', as_user(jo, 'select * from private.secret'), 'ERR 42501')
ok('cannot compute codes', as_user(jo, "select private.code('A',1)"), 'ERR 42501')
ok('visitors can browse places', len(as_user(None, 'select id from public.places')) >= 30, True)
ok('visitors cannot call me', rpc(None, 'me'), 'ERR 42501')
for f, a in [('admin_stats', ()), ('admin_participants', ()), ('admin_draws', ()), ('admin_staff', ()), ('admin_run_draw', ('x', 1, 1)),
             ('admin_set_status', (jo, 'verified')), ('admin_add_paper_stamp', ('A', 1)), ('admin_set_season', (1,))]:
    ok(f'{f} refused', rpc(jo, f, *a), 'ERR 42501')

ok('wrong employer code', rpc(jo, 'join_challenge', 'Jo', 'NOPE'), {'error': 'bad_code'})
ok('join', rpc(jo, 'join_challenge', 'Jo Lee', codes['Auto Hotel'].lower()), {'ok': True})
ok('join twice', rpc(jo, 'join_challenge', 'Jo Lee', codes['Auto Hotel']), {'error': 'already_joined'})
ok('join pending', rpc(sam, 'join_challenge', 'Sam Ray', codes['Manual Hotel']), {'ok': True})
ok('pending has no code', rpc(sam, 'my_code'), {'error': 'not_verified'})
for _ in range(10): r = rpc(nobody, 'join_challenge', 'No Body', 'GUESS')
ok('guessing is cut off', rpc(nobody, 'join_challenge', 'No Body', codes['Auto Hotel']), {'error': 'too_many'})

P = dict(root('select name, id from public.places'))
sc = dict(root('select place_id, code from public.place_codes'))
sw, we, cp = P['Science World'], P['West End'], P['Canada Place']
ok('staff joins by code', rpc(desk, 'redeem_staff_code', sc[sw]), {'ok': True})
c = rpc(jo, 'my_code')
ok('code looks right', (len(c['passport_no']), len(c['code']), 0 < c['ms_left'] <= 30000), (7, 6, True))
ok('participant cannot check codes', rpc(jo, 'check_code', sw, c['passport_no'], c['code']), 'ERR 42501')
ok('staff limited to own place', rpc(desk, 'check_code', we, c['passport_no'], c['code']), 'ERR 42501')
wrong = '%06d' % ((int(c['code']) + 1) % 1000000)
ok('wrong code', rpc(desk, 'check_code', sw, c['passport_no'], wrong)['result'], 'bad_code')
old = root("select private.code(%s, private.slot() - 5)", c['passport_no'])[0][0]
ok('old screenshot', rpc(desk, 'check_code', sw, c['passport_no'], old)['result'], 'expired')
def check(staff, place, who):
    k = rpc(who, 'my_code'); return rpc(staff, 'check_code', place, k['passport_no'], k['code'])
t = check(desk, sw, jo)
ok('good code', (t['result'], t['name'], t['employer']), ('ok', 'Jo Lee', 'Auto Hotel'))
ok('ticket tied to staff', rpc(admin, 'issue_stamp', t['ticket'])['result'], 'expired')
s = rpc(desk, 'issue_stamp', t['ticket'])
ok('stamp issued', (s['result'], s['points']), ('ok', 1))
ok('ticket used once', rpc(desk, 'issue_stamp', t['ticket'])['result'], 'expired')
ok('no second stamp', check(desk, sw, jo)['result'], 'already')
ok('recent shows undo', rpc(desk, 'place_recent', sw)[0]['can_undo'], True)
ok('stranger cannot undo', rpc(jo, 'void_stamp', s['stamp'], ''), {'error': 'too_late'})
ok('staff undo', rpc(desk, 'void_stamp', s['stamp'], 'mistake'), {'ok': True})
ok('total back to none', rpc(jo, 'me')['totals'], None)
t = check(desk, sw, jo); s = rpc(desk, 'issue_stamp', t['ticket'])
root("update public.stamps set issued_at = now() - interval '20 minutes' where id=%s", s['stamp'])
ok('undo window closes', rpc(desk, 'void_stamp', s['stamp'], ''), {'error': 'too_late'})
rpc(desk, 'join_challenge', 'Des K', codes['Auto Hotel'])
ok('no self stamping', check(desk, sw, desk)['result'], 'self')
t = check(admin, cp, jo)
root("update private.tickets set expires_at = now() - interval '1 second'")
ok('slow ticket lapses', rpc(admin, 'issue_stamp', t['ticket'])['result'], 'expired')
t = check(admin, cp, jo); rpc(admin, 'admin_set_status', jo, 'blocked')
ok('blocked mid-scan', rpc(admin, 'issue_stamp', t['ticket'])['result'], 'not_verified')
rpc(admin, 'admin_set_status', jo, 'verified')
root("update public.seasons set starts_on='2020-01-01', ends_on='2020-02-01'")
ok('closed season', check(admin, cp, jo)['result'], 'closed')
root("update public.seasons set starts_on='2026-12-01', ends_on='2099-06-30'")

no = c['passport_no']
attr = [r[0] for r in root("select id from public.places where kind='attraction' and points=1 and id<>%s order by id", sw)]
for p in attr[:16]: assert rpc(admin, 'admin_add_paper_stamp', no, p) == {'ok': True}
ok('paper duplicate', rpc(admin, 'admin_add_paper_stamp', no, attr[0]), {'error': 'already'})
for p in attr[16:23]: rpc(admin, 'admin_add_paper_stamp', no, p)
m = rpc(jo, 'me')['totals']
ok('24 attractions', (m['total'], m['attraction'], m['passed']), (24, 24, False))
fl = P['Fort Langley National Historic Site']; rpc(admin, 'admin_add_paper_stamp', no, fl)
ok('26 without neighbourhood is not a pass', rpc(jo, 'me')['totals']['passed'], False)
ok('draw with nobody', rpc(admin, 'admin_run_draw', 'Dinner', 25, 1), {'error': 'nobody'})
ok('hunt must be finished first', check(admin, we, jo)['result'], 'task')
q = rpc(jo, 'place_quiz', we); ok('two clues, answers not sent', (q['total'], len(q['left']), 'answer' in q['left'][0]), (2, 2, False))
ok('questions table hidden', as_user(jo, 'select * from public.place_questions'), [])
ok('participant cannot add questions', as_user(jo, "insert into public.place_questions (place_id, question, options, answer) values (%s,'x','{a,b}',1)", we), 'ERR 42501')
key = dict(root('select id, answer from public.place_questions'))
ok('wrong answer', rpc(jo, 'answer_question', q['left'][0]['id'], key[q['left'][0]['id']] % 3 + 1), {'right': False})
for x in q['left']: ok('right answer', rpc(jo, 'answer_question', x['id'], key[x['id']]), {'right': True})
ok('hunt finished', rpc(jo, 'me')['quiz'][str(we)], 0)
ok('stranger has no quiz', rpc(nobody, 'place_quiz', we), 'ERR 42501')
rpc(admin, 'admin_close_today', we, True); ok('closed today', check(admin, we, jo)['result'], 'closed'); rpc(admin, 'admin_close_today', we, False)
ok('no offer use before the pass', rpc(jo, 'use_offer', sw), {'error': 'no_pass'})
t = check(admin, we, jo); rpc(admin, 'issue_stamp', t['ticket'])
m = rpc(jo, 'me')['totals']; ok('pass earned', (m['total'], m['neighbourhood'], m['passed']), (28, 2, True))
root("update public.places set offer='Free entry' where id=%s", sw)
ok('offer use', (rpc(jo, 'use_offer', sw), rpc(jo, 'use_offer', sw), root('select count(*) from public.offer_uses')[0][0], rpc(jo, 'me')['used_today']), ({'ok': True}, {'ok': True}, 1, [sw]))
# Science World 20 minutes ago, then a stop 40 km away.
zoo = P['Greater Vancouver Zoo']; root('delete from public.stamps where user_id=%s and place_id=%s', jo, zoo)
sid = root("insert into public.stamps (season_id,user_id,place_id,kind,points,issued_at) select season_id,user_id,%s,'attraction',2,(select max(issued_at) from public.stamps where user_id=%s and source='scan') + interval '3 minutes' from public.stamps where user_id=%s limit 1 returning id", zoo, jo, jo)[0][0]
g = rpc(admin, 'admin_flags'); ok('impossible trip flagged', (len(g), g[0]['stamp'], g[0]['km'] > 30), (1, sid, True))
ok('flag blocks the draw', rpc(admin, 'admin_run_draw', 'Dinner', 25, 1), {'error': 'nobody'})
ok('review is for organizers', (rpc(jo, 'admin_flags'), rpc(jo, 'admin_accept_flag', sid), rpc(jo, 'admin_insights'), rpc(jo, 'admin_stamps', jo), rpc(jo, 'admin_reissue', jo), rpc(jo, 'admin_close_today', sw, True)), ('ERR 42501',) * 6)
ok('organizer voids it', rpc(admin, 'void_stamp', sid, 'review'), {'ok': True}); ok('queue empty', rpc(admin, 'admin_flags'), [])
i = rpc(admin, 'admin_insights'); ok('insights', (sum(b['n'] for b in i['spread']), i['pass_used'], i['flags'], len(i['quiet'])), (root("select count(*) from public.profiles where status='verified'")[0][0], 1, 0, 8))
root("update public.places set kind='hotel' where id=%s", cp); ht = root("insert into public.stamps (season_id,user_id,place_id,kind,points,source) select season_id,user_id,id,'hotel',3,'paper' from public.places, (select season_id,user_id from public.stamps where user_id=%s limit 1) x where name='Cambie Village' returning id", jo)[0][0]
b4 = rpc(jo, 'me')['totals']['total']; root('update public.seasons set max_hotel=1'); ok('hotel cap', rpc(jo, 'me')['totals']['total'], b4 - 2); root('update public.seasons set max_hotel=null'); root('delete from public.stamps where id=%s', ht)
k = rpc(jo, 'my_code'); new = rpc(admin, 'admin_reissue', jo)['passport_no']; ok('old passport number dies', (new != no, rpc(desk, 'check_code', sw, k['passport_no'], k['code'])['result']), (True, 'bad_code'))
ok('tier respected', rpc(admin, 'admin_run_draw', 'Trip', 45, 1), {'error': 'nobody'})
ok('draw', rpc(admin, 'admin_run_draw', 'Dinner', 25, 3), {'ok': True, 'pool': 1})
ok('one win each', rpc(admin, 'admin_run_draw', 'Lunch', 25, 1), {'error': 'nobody'})
ok('winner sees prize', rpc(jo, 'me')['wins'], ['Dinner'])
st = rpc(admin, 'admin_stats'); ok('stats', (st['points'], st['passes'], st['pending']), (28, 1, 1))
r = as_user(admin, "select full_name, total, passed from public.admin_participants('jo lee')")
ok('search', r, [('Jo Lee', 28, True)])
ok('staff list', len(as_user(admin, 'select * from public.admin_staff()')), 1)
ok('last admin stays', rpc(admin, 'delete_my_account'), 'ERR P0001')
rpc(jo, 'delete_my_account')
ok('account and stamps gone', root('select count(*) from public.stamps where user_id=%s', jo)[0][0], 0)
ok('login gone', root('select count(*) from auth.users where id=%s', jo)[0][0], 0)
print(n, 'checks passed')
