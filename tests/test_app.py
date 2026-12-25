"""Drives the real app in Chrome against the real database rules.
Supabase's web layer (sign-in and REST) is imitated here by answering the page's requests from a local test database.
Set DB and SHOTS, then: python3 tests/test_app.py"""
import os, re, json, base64, time, uuid, urllib.parse as U, psycopg2, psycopg2.extras
from playwright.sync_api import sync_playwright
DB = os.environ.get('DB', 'host=/tmp port=5544 user=postgres dbname=t2'); SHOTS = os.environ.get('SHOTS', '/tmp/shots'); os.makedirs(SHOTS, exist_ok=True)
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
con = psycopg2.connect(DB); con.autocommit = True; cur = con.cursor()
PW = {}
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
def session(uid, email):
    ex = int(time.time()) + 3600; u = {'id': uid, 'email': email, 'aud': 'authenticated', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-12-01T00:00:00Z'}
    return {'access_token': b64({'alg': 'HS256'}) + '.' + b64({'sub': uid, 'exp': ex}) + '.x', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': ex, 'refresh_token': uid, 'user': u}
def run(uid, q, a=()):
    cur.execute('begin')
    try:
        cur.execute("select set_config('request.jwt.claim.sub', %s, true)", (uid or '',)); cur.execute('set local role ' + ('authenticated' if uid else 'anon'))
        cur.execute(q, a); r = cur.fetchall() if cur.description else []; cur.execute('commit'); return 200, r
    except psycopg2.Error as e:
        cur.execute('rollback'); return (403 if e.pgcode == '42501' else 400), {'code': e.pgcode, 'message': e.diag.message_primary, 'details': None, 'hint': None}
I = lambda s: '"' + s.replace('"', '') + '"'
def api(route):
    rq = route.request; u = U.urlparse(rq.url); q = U.parse_qsl(u.query); body = rq.post_data_json if rq.post_data else {}
    cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
    def out(s, d): route.fulfill(status=s, headers={**cors, 'content-type': 'application/json'}, body=json.dumps(d, default=str))
    if rq.method == 'OPTIONS': return route.fulfill(status=200, headers=cors)
    m = re.match(r'Bearer [^.]+\.([^.]+)\.', rq.headers.get('authorization', '')); uid = json.loads(base64.urlsafe_b64decode(m[1] + '==')).get('sub') if m else None
    p = u.path
    if p == '/auth/v1/signup':
        if body['email'].startswith('outside'): return out(400, {'code': 400, 'error_code': 'email_address_not_authorized', 'msg': 'Email address not authorized'})
        if body['email'].startswith('again'): return out(200, {'id': str(uuid.uuid4()), 'email': body['email'], 'identities': []})  # what Supabase answers for a confirmed account
        if body['email'] in PW: return out(422, {'code': 422, 'msg': 'User already registered'})
        i = str(uuid.uuid4()); cur.execute('insert into auth.users values (%s,%s)', (i, body['email'])); PW[body['email']] = (i, body['password']); return out(200, session(i, body['email']))
    if p == '/auth/v1/token':
        a = PW.get(body.get('email')); return out(200, session(a[0], body['email'])) if a and a[1] == body['password'] else out(400, {'code': 400, 'msg': 'Invalid login credentials'})
    if p.startswith('/auth/v1/'): return out(200, {})
    if p.startswith('/rest/v1/rpc/'):
        f = p.split('/')[-1]; s, r = run(uid, f"select to_jsonb(x) from public.{I(f)}({','.join(I(k) + ' => %s' for k in body)}) x", list(body.values()))
        if s != 200: return out(s, r)
        r = [x[0] for x in r]; return out(200, r if f in ('admin_participants', 'admin_staff') else r[0] if r else None)
    tb = I(p.split('/')[-1]); w = [(k, v[3:]) for k, v in q if v.startswith('eq.')]; W = (' where ' + ' and '.join(f'{I(k)}=%s' for k, _ in w)) if w else ''; wv = [v for _, v in w]
    if rq.method == 'GET':
        o = dict(q).get('order'); o = f" order by {I(o.split('.')[0])} {'desc' if 'desc' in o else 'asc'}" if o else ''
        s, r = run(uid, f'select to_jsonb(x) from public.{tb} x{W}{o}', wv); 
        if s == 200: r = [x[0] for x in r]; r = (r[0] if r else None) if 'object' in rq.headers.get('accept', '') else r
        return out(s, r)
    if rq.method == 'POST': s, r = run(uid, f"insert into public.{tb} ({','.join(map(I, body))}) values ({','.join(['%s'] * len(body))})", list(body.values()))
    elif rq.method == 'PATCH': s, r = run(uid, f"update public.{tb} set {','.join(I(k) + '=%s' for k in body)}{W}", list(body.values()) + wv)
    else: s, r = run(uid, f'delete from public.{tb}{W}', wv)
    return out(s, r) if s != 200 else route.fulfill(status=204, headers=cors)
def site(route):
    p = U.urlparse(route.request.url).path.lstrip('/') or 'index.html'
    if p == 'config.js': return route.fulfill(body="window.STAMPBOOK={url:'https://demo.supabase.co',key:'k',name:'Stampbook',contact:''}", content_type='text/javascript')
    f = os.path.join(WEB, p); route.fulfill(path=f) if os.path.isfile(f) else route.fulfill(status=404)
def sql(q, *a): cur.execute(q, a); return cur.fetchall() if cur.description else None

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome')); errs = []
    def phone(name, w=390, hh=844, **k):
        c = br.new_context(viewport={'width': w, 'height': hh}, locale=k.get('locale', 'en-CA'), color_scheme=k.get('scheme', 'light'), service_workers='block', accept_downloads=True)
        c.route('**/*', lambda r: r.abort()); c.route('https://app.test/**', site); c.route('https://demo.supabase.co/**', api)
        g = c.new_page(); g.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
        g.on('console', lambda m: errs.append(f'{name}: {m.text}') if m.type == 'error' and 'ERR_FAILED' not in m.text and 'status of 4' not in m.text else None)
        g.goto('https://app.test/'); g.wait_for_selector('#pl li'); return g
    def shot(g, n): g.wait_for_timeout(250); g.screenshot(path=f'{SHOTS}/{n}.png'); w = g.evaluate('document.documentElement.scrollWidth-innerWidth'); assert w <= 0, f'{n} overflows {w}'
    def signup(g, mail): g.goto('https://app.test/#account-new'); g.fill('#em', mail); g.fill('#pw', 'correct-horse'); g.click('form .go'); g.wait_for_selector('nav a[href="#account"]:has-text("Account")')
    def ok(s): print('ok  ', s)

    jo = phone('jo'); assert jo.locator('#pl li').count() == 30; shot(jo, '1-places')
    jo.fill('#q', 'grouse'); assert jo.locator('#pl li').count() == 1; jo.click('#pl button'); shot(jo, '2-place'); jo.click('[data-a=save]'); jo.click('[data-a=close]'); jo.fill('#q', ''); jo.click('[data-v=saved]'); assert jo.locator('#pl li').count() == 1; jo.click('[data-v=saved]'); ok('browse, search, save')

    ad = phone('admin', 1280, 900); signup(ad, 'boss@test.example'); sql("select private.make_admin('boss@test.example')"); ad.reload(); ad.wait_for_selector('a[href="#manage"]')
    ad.goto('https://app.test/#manage-employers'); ad.click('[data-a=eedit]'); ad.fill('#f1', 'Harbour <b>Hotel</b>'); ad.click('dialog .go'); ad.wait_for_selector('text=Harbour <b>Hotel</b>'); ok('add employer, markup shown as text')
    code = sql('select join_code from public.employers')[0][0]

    signup(jo, 'jo@test.example'); jo.wait_for_selector('#jn'); jo.fill('#jn', 'Jo Lee'); jo.fill('#jc', 'WRONG'); jo.click('form .go'); jo.wait_for_selector('text=That code is not right'); jo.fill('#jc', code); jo.click('form .go'); jo.wait_for_selector('text=Waiting for the organizer'); shot(jo, '3-waiting'); ok('join, waiting')
    ad.goto('https://app.test/#manage-overview'); ad.click('[data-a=pend]'); ad.wait_for_selector('text=Jo Lee'); ad.click('[data-to=verified]'); ad.wait_for_selector('text=Nobody here'); ok('approve')

    staff = sql("select c.code,p.id from public.place_codes c join public.places p on p.id=c.place_id where p.name='Science World'")[0]
    de = phone('desk'); signup(de, 'desk@test.example'); de.goto('https://app.test/#account'); de.fill('#sc1', staff[0]); de.click('form[data-s=staff] button'); de.wait_for_selector('#sCam'); shot(de, '4-scan'); ok('desk joins')
    jo.goto('https://app.test/#places'); jo.reload(); jo.wait_for_selector('a[href="#code"]'); jo.click('a[href="#code"]'); jo.wait_for_selector('#qr svg'); shot(jo, '5-code')
    # Feed the participant's on-screen QR to the desk camera.
    svg = jo.inner_html('#qr svg'); box = jo.get_attribute('#qr svg', 'viewBox')
    de.evaluate("""([s,b])=>{const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b}" width="300" height="300">${s}</svg>`);
      navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=640;c.height=480;const x=c.getContext('2d');const d=()=>{x.fillStyle='#ddd';x.fillRect(0,0,640,480);x.fillStyle='#fff';x.fillRect(150,70,340,340);x.drawImage(i,170,90,300,300)};setInterval(d,60);d();return c.captureStream(15)}}""", [svg, box])
    de.click('#sCam'); de.wait_for_selector('#iss', timeout=15000); assert 'Jo Lee' in de.inner_text('#sc') and de.is_disabled('#iss'); de.check('#c1'); assert de.is_disabled('#iss'); de.check('#c2'); shot(de, '6-check'); de.click('#iss'); de.wait_for_selector('text=received 1 stamp'); ok('camera scan and stamp')
    jo.wait_for_selector('.st svg', timeout=9000); ok('participant sees it without refreshing')
    def typed(n, c): de.click('#again') if de.locator('#again').count() else None; de.fill('#mn', n); de.fill('#mc', c); de.click('#sMan button')
    no = sql('select passport_no from public.profiles')[0][0]; typed(no, sql('select private.code(%s, private.slot())', no)[0][0]); de.wait_for_selector('text=Already stamped here'); typed(no, sql('select private.code(%s, private.slot()-6)', no)[0][0]); de.wait_for_selector('text=Old code'); shot(de, '7-old'); ok('repeat and old code refused')
    de.click('[data-undo]'); de.wait_for_selector('text=Stamp removed'); ok('undo')

    ad.goto('https://app.test/#manage-people'); ad.click('[data-id=""][data-a=pst]'); ad.click('[data-a=paper]'); ad.select_option('#pp', label='Canada Place'); ad.click('dialog .go'); ad.wait_for_selector('text=1 stamp'); ok('paper stamp')
    ad.goto('https://app.test/#manage-rules'); ad.click('[data-a=zedit][data-id]'); ad.fill('#f5', '3'); ad.fill('#f6', '1'); ad.fill('#f8', '3, 10'); ad.fill('#f4', '2028-03-31'); ad.click('dialog .go'); ad.wait_for_selector('text=Pass: 3 stamps')
    ad.goto('https://app.test/#manage-people'); ad.click('[data-a=paper]'); ad.select_option('#pp', label='West End'); ad.click('dialog .go'); ad.wait_for_selector('text=Pass earned'); shot(ad, '8-people'); ok('rules changed, pass earned')
    with ad.expect_download() as d: ad.click('[data-a=csv]')
    assert 'Jo Lee' in open(d.value.path(), encoding='utf-8-sig').read(); ok('download list')
    ad.goto('https://app.test/#manage-draws'); ad.fill('#dp', 'Dinner for two'); ad.click('form .go'); ad.click('#dy'); ad.wait_for_selector('section:has-text("Jo Lee")'); shot(ad, '9-draw'); ok('draw')
    ad.goto('https://app.test/#manage-notices'); ad.fill('#nb', 'Science World closes at 2 pm today.'); ad.click('form .go'); ad.wait_for_selector('#ad li')
    ad.goto('https://app.test/#manage-places'); ad.wait_for_selector('#ad li'); ad.click('#ad li [data-a=pedit]'); ad.fill('#f8', 'Free admission for two'); shot(ad, '10-edit'); ad.click('dialog .go'); ad.wait_for_selector('text=Saved'); ok('notice, edit place')
    # Questions, day plan, one-day closure, pass offers and stamp review.
    jo.goto('https://app.test/#places'); jo.reload(); jo.wait_for_selector('#pl li'); jo.fill('#q', 'gastown'); jo.click('#pl button'); jo.wait_for_selector('#quiz [data-ans]'); shot(jo, '15-quiz'); jo.click('#quiz >> text=Water'); jo.wait_for_selector('#quiz .no'); jo.click('#quiz >> text=Steam'); jo.wait_for_selector('text=Clue 2 of 2'); jo.click('#quiz >> text=Water Street'); jo.wait_for_selector('text=Challenge done'); jo.click('[data-a=close]'); jo.fill('#q', ''); ok('neighbourhood questions')
    jo.goto('https://app.test/#plan'); jo.wait_for_selector('.tl li'); c0 = jo.locator('.tl li').count(); jo.select_option('#ph', '10'); assert jo.locator('.tl li').count() > c0; shot(jo, '16-plan'); jo.click('.tl .x'); ok('day plan')
    ad.goto('https://app.test/#manage-places'); ad.wait_for_selector('#ad li'); r0 = ad.locator('#ad li', has_text='Grouse Mountain'); r0.locator('[data-a=shut]').click(); ad.locator('#ad li', has_text='Grouse Mountain').locator('text=Closed today').wait_for(); ad.locator('#ad li', has_text='Grouse Mountain').locator('[data-a=qlist]').click(); ad.fill('#f1', 'What <i>animal</i>?'); ad.fill('#f2', 'Bear\nWolf\nCat'); ad.click('dialog .go'); ad.locator('#ad li', has_text='Grouse Mountain').locator('text=questions: 1').wait_for()
    assert (lambda x: x[1][x[2] - 1])(sql("select id, options, answer from public.place_questions where question like 'What <i>%%'")[0]) == 'Bear'; ok('close for the day, add a question')
    u = sql("select user_id, season_id from public.stamps limit 1")[0]
    for nm, ago in (('Fort Langley National Historic Site', 9), ('Museum of Vancouver', 4)): sql("insert into public.stamps (season_id,user_id,place_id,kind,points,issued_at) select %s,%s,id,kind,points,now()-make_interval(mins=>%s) from public.places where name=%s", u[1], u[0], ago, nm)
    ad.goto('https://app.test/#manage-review'); ad.wait_for_selector('text=1 to review'); shot(ad, '17-review'); ad.click('[data-a=fvoid]'); ad.wait_for_selector('text=Nothing to review'); ad.goto('https://app.test/#manage-people'); ad.click('[data-a=record]'); ad.wait_for_selector('dialog >> text=Voided'); shot(ad, '18-record'); ad.click('dialog [data-a=close]'); ok('review and stamp record')
    jo.reload(); jo.goto('https://app.test/#pass'); jo.wait_for_selector('[data-a=useoffer]'); jo.click('[data-a=useoffer]'); jo.wait_for_selector('text=Used today'); shot(jo, '19-pass'); ok('pass offer')
    ad.goto('https://app.test/#manage-overview'); ad.reload(); ad.wait_for_selector('.cols'); shot(ad, '11-overview')
    jo.goto('https://app.test/#places'); jo.reload(); jo.wait_for_selector('.note'); jo.click('a[href="#passport"]'); jo.wait_for_selector('text=You won: Dinner for two'); shot(jo, '12-passport')
    jo.click('[data-a=lang]'); jo.wait_for_selector('text=你中奖了'); shot(jo, '13-chinese'); jo.click('[data-a=lang]')
    jo.goto('https://app.test/#account'); jo.click('[data-a=signout]'); jo.wait_for_selector('a:has-text("Sign in")'); jo.goto('https://app.test/#account'); jo.fill('#em', 'jo@test.example'); jo.fill('#pw', 'wrong-password'); jo.click('form .go'); jo.wait_for_selector('text=Email or password is not right'); jo.fill('#pw', 'correct-horse'); jo.click('form .go'); jo.wait_for_selector('a[href="#code"]'); ok('sign out, sign in')
    jo.goto('https://app.test/#account'); jo.click('[data-a=delme]'); jo.click('[data-a=delyes]'); jo.wait_for_selector('text=Account deleted'); assert sql("select count(*) from auth.users where email='jo@test.example'")[0][0] == 0; ok('delete account')
    dk = phone('dark', scheme='dark', locale='zh-CN'); shot(dk, '14-dark')
    rg = phone('again', locale='zh-CN'); rg.goto('https://app.test/#account-new'); rg.fill('#em', 'outside@test.example'); rg.fill('#pw', 'correct-horse'); rg.click('form .go'); rg.wait_for_selector('text=系统还不能给这个邮箱发邮件'); rg.fill('#em', 'again@test.example'); rg.click('form .go'); rg.wait_for_selector('text=没收到邮件'); shot(rg, '21-again'); rg.click('text=去登录'); rg.wait_for_selector('[data-a=forgot]'); ok('repeat sign-up explained')
    dm = phone('demo'); dm.goto('https://app.test/demo/index.html'); dm.wait_for_selector('.scatter svg'); shot(dm, '20-demo'); ok('demo page')
    assert not errs, errs; print('no page errors')
