'use strict';
(() => {
const C = window.STAMPBOOK, $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('sb.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('sb.' + k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem('sb.' + k); } catch {} } };
let lang = store.get('lang', /^zh/i.test(navigator.language) ? 'zh' : 'en');
const t = (en, zh) => lang === 'zh' ? zh : en;
const db = C.url ? supabase.createClient(C.url, C.key, { auth: { flowType: 'pkce' } }) : null;

const S = { user: null, me: null, places: store.get('places', []), season: store.get('season', null), notices: [], saved: new Set(store.get('saved', [])), pos: null, kind: '', q: '', only: '', recover: false };
let stop = []; // things to shut down when leaving a screen: timers, camera, map
const leave = f => stop.push(f);

// ---------- small helpers ----------
let toastT;
function toast(m) { $('#toast').innerHTML = `<p>${h(m)}</p>`; clearTimeout(toastT); toastT = setTimeout(() => $('#toast').innerHTML = '', 4500); }
const ERR = {
  bad_code: ['That code is not right. Check it and try again.', '代码不对，请核对后再试。'], bad_name: ['Enter your full name.', '请填写全名。'],
  too_many: ['Too many tries. Wait an hour, then try again.', '尝试次数过多，请一小时后再试。'], already_joined: ['You have already joined.', '你已经加入了。'],
  too_late: ['This stamp can no longer be undone here. Ask the organizer.', '这个章已过撤销时间，请联系主办方。'], no_passport: ['No passport has that number.', '没有这个护照号。'],
  already: ['This person already has a stamp from here.', '此人已有这里的章。'], nobody: ['Nobody qualifies for this draw yet.', '目前没有人符合这次抽奖的条件。'],
  bad_input: ['Check the prize and the number of winners.', '请检查奖品名称和中奖人数。'], no_season: ['Set a current season first.', '请先设定当前活动季。'], last_admin: ['You are the only organizer. Add another before deleting this account.', '你是唯一的管理员，请先添加另一位再删除账号。']
};
const why = k => ERR[k] ? t(...ERR[k]) : null;
function explain(e) {
  const m = e?.message || '';
  for (const k in ERR) if (m === k) return why(k);
  if (/Invalid login/i.test(m)) return t('Email or password is not right.', '邮箱或密码不对。');
  if (/already registered/i.test(m)) return t('This email already has an account. Sign in instead.', '这个邮箱已注册，请直接登录。');
  if (/not confirmed/i.test(m)) return t('Open the link in your confirmation email first.', '请先打开确认邮件里的链接。');
  if (/password/i.test(m)) return t('Use a longer password, at least 8 characters.', '密码太短，至少 8 位。');
  if (/fetch|network|load failed/i.test(m)) return t('No connection. Check your signal and try again.', '没有网络，请检查信号后再试。');
  if (e?.code === '42501') return t('Your account does not have access to this.', '你的账号没有这个权限。');
  if (e?.code === '23503') return t('This is in use, so it cannot be deleted. Turn it off instead.', '已有记录在使用它，不能删除，请改为停用。');
  if (e?.code === '23505') return t('That name is already used.', '这个名称已存在。');
  return t('That did not work. Try again.', '操作没有成功，请重试。');
}
const un = async p => { const { data, error } = await p; if (error) throw error; return data; };
const rpc = async (f, a) => { const d = await un(db.rpc(f, a)); if (d?.error) throw new Error(d.error); return d; };
const when = d => new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-CA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d));
const day = d => d ? new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-CA', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')) : '';
const pts = n => lang === 'zh' ? `${n} 个章` : `${n} ${n === 1 ? 'stamp' : 'stamps'}`;
const KIND = () => ({ attraction: t('Attraction', '景点'), neighbourhood: t('Neighbourhood', '街区'), dayout: t('Day out', '一日游'), hotel: t('Hotel', '酒店'), other: t('Other', '其他') });
const bar = (l, a, b) => `<div><div class="row"><span>${l}</span><b>${a} / ${b}</b></div><div class="bar"><i style="width:${b ? Math.min(100, a / b * 100) : 100}%"></i></div></div>`;
const km = p => { if (!S.pos || p.lat == null) return null; const r = Math.PI / 180, a = Math.sin((p.lat - S.pos[0]) * r / 2) ** 2 + Math.cos(p.lat * r) * Math.cos(S.pos[0] * r) * Math.sin((p.lng - S.pos[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)); };
const done = id => S.me?.stamps?.some(s => s.place_id === id);

// ---------- loading ----------
async function loadPublic() {
  try {
    const [p, z, n] = await Promise.all([un(db.from('places').select('*').order('name')), un(db.from('seasons').select('*').eq('is_current', true).maybeSingle()), un(db.from('notices').select('*').order('id', { ascending: false }).limit(5))]);
    S.places = p; S.season = z; S.notices = n; store.set('places', p); store.set('season', z);
  } catch (e) { toast(explain(e)); }
}
async function loadMe() {
  if (!S.user) { S.me = null; return; }
  try { S.me = await rpc('me'); store.set('me', { id: S.user.id, me: S.me }); }
  catch (e) { const c = store.get('me', null); S.me = c?.id === S.user.id ? c.me : null; toast(explain(e)); }
}

// ---------- frame ----------
const I = {
  places: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3.500"/><path d="M9 17h6"/>',
  code: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z"/>', scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16"/>',
  manage: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', account: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'
};
function frame(cur) {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  $('#top').innerHTML = `<b>${h(C.name)}</b><button data-a="lang">${t('中文', 'English')}</button>`;
  const pf = S.me?.profile, n = [['places', t('Places', '地点')]];
  if (S.user) { if (pf || !(S.me?.admin || S.me?.staff?.length)) n.push(['passport', t('Passport', '护照')]); if (pf) n.push(['code', t('My code', '我的码')]); if (S.me?.staff?.length) n.push(['scan', t('Scan', '扫码')]); if (S.me?.admin) n.push(['manage', t('Manage', '管理')]); }
  n.push(['account', S.user ? t('Account', '账号') : t('Sign in', '登录')]);
  $('#nav').innerHTML = n.map(([k, l]) => `<a href="#${k}" ${k === cur ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>${l}</a>`).join('');
}
const V = {};
let shown = '', turn = 0;
async function go(focus) {
  stop.splice(0).forEach(f => f()); turn++;
  let [r, sub] = location.hash.slice(1).split('-'); if (!V[r]) r = 'places';
  if (S.recover) r = 'account';
  if (!S.user && r !== 'places') r = 'account';
  if ((r === 'scan' && !S.me?.staff?.length) || (r === 'manage' && !S.me?.admin) || (r === 'code' && !S.me?.profile)) r = 'passport';
  frame(r); const v = $('#view'); v.className = r === 'manage' ? 'admin' : '';
  if (shown !== r + sub) { scrollTo(0, 0); shown = r + sub; }
  await V[r](v, sub); if (focus) v.focus({ preventScroll: true });
}

// ---------- places ----------
V.places = v => {
  const z = S.season;
  v.innerHTML = `${S.notices.map(n => `<p class="note">${h(n.body)}</p>`).join('')}
  <div><h1>${t('Places to visit', '可以去的地点')}</h1>${z ? `<p class="s">${h(z.name)}${t(', ', '，')}${day(z.starts_on)} ${t('to', '至')} ${day(z.ends_on)}</p>` : ''}</div>
  <div id="map" role="application" aria-label="${t('Map of places', '地点地图')}"></div>
  <label>${t('Search places', '搜索地点')}<input id="q" type="search" value="${h(S.q)}"></label>
  <div class="wrap" id="flt"></div><ul class="list" id="pl"></ul>`;
  const map = L.map('map', { scrollWheelZoom: false, zoomAnimation: false }).setView([49.27, -123.11], 11), g = L.layerGroup().addTo(map); let fitted = false;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  leave(() => map.remove());
  const draw = () => {
    const K = KIND(); let a = S.places.filter(p => p.active && (!S.kind || p.kind === S.kind) && (!S.q || (p.name + ' ' + p.address).toLowerCase().includes(S.q.toLowerCase())) && (S.only !== 'saved' || S.saved.has(p.id)) && (S.only !== 'todo' || !done(p.id)));
    if (S.pos) a = [...a].sort((x, y) => (km(x) ?? 1e9) - (km(y) ?? 1e9));
    const b = (k, v2, l) => `<button data-f="${k}" data-v="${v2}" aria-pressed="${S[k] === v2}">${l}</button>`;
    $('#flt').innerHTML = [...new Set(S.places.map(p => p.kind))].map(k => b('kind', k, K[k])).join('') + b('only', 'saved', t('Saved', '已收藏')) + (S.me?.profile ? b('only', 'todo', t('Not stamped yet', '还没盖章')) : '') + `<button data-a="near">${S.pos ? t('Sorted by distance', '已按距离排序') : t('Nearest first', '按距离排序')}</button>`;
    $('#pl').innerHTML = a.map(p => { const d = km(p); return `<li><button data-a="place" data-id="${p.id}"><span class="grow"><b>${h(p.name)}</b><br><small>${K[p.kind]}${t(', ', '，')}${pts(p.points)}${d != null ? t(', ', '，') + d.toFixed(1) + ' km' : ''}</small>${p.notice ? `<br><small class="bad">${h(p.notice)}</small>` : ''}</span>${done(p.id) ? `<span class="good">${t('Stamped', '已盖章')}</span>` : ''}</button></li>`; }).join('') || `<li class="it">${t('No places match. Clear a filter to see more.', '没有符合的地点，取消一个筛选试试。')}</li>`;
    g.clearLayers(); const on = a.filter(p => p.lat != null && p.lng != null);
    on.forEach(p => L.marker([p.lat, p.lng], { title: p.name, alt: p.name, icon: L.divIcon({ className: '', iconSize: [26, 26], html: `<span class="pin ${done(p.id) ? 'd' : p.kind === 'attraction' ? '' : 'n'}">${p.points}</span>` }) }).on('click', () => placeDialog(p.id)).addTo(g));
    if (S.pos) L.circleMarker(S.pos, { radius: 8, color: '#fff', weight: 3, fillColor: '#b3261e', fillOpacity: 1 }).addTo(g);
    if (on.length && !fitted) { map.fitBounds(on.filter(p => p.lat > 49.2 && p.lng < -123).map(p => [p.lat, p.lng]).concat(S.pos ? [S.pos] : []).concat(on.length < 4 ? on.map(p => [p.lat, p.lng]) : []) , { padding: [24, 24], maxZoom: 14, animate: false }); fitted = true; }
  };
  V.places.draw = draw; draw(); $('#q').oninput = e => { S.q = e.target.value; draw(); };
};
function placeDialog(id) {
  const p = S.places.find(x => x.id === id); if (!p) return; const K = KIND(), how = lang === 'zh' && p.how_zh || p.how;
  dialog(`<div><h2>${h(p.name)}</h2><p class="s">${K[p.kind]}${t(', ', '，')}${pts(p.points)}</p></div>${p.notice ? `<p class="warn bad">${h(p.notice)}</p>` : ''}
  ${how ? `<div><h3>${t('How to earn the stamp', '怎样拿到章')}</h3><p>${h(how)}</p></div>` : ''}${p.hours ? `<div><h3>${t('Hours', '时间')}</h3><p>${h(p.hours)}</p></div>` : ''}${p.offer ? `<div><h3>${t('Pass holder offer', '持卡优惠')}</h3><p>${h(p.offer)}</p></div>` : ''}${p.address ? `<p class="s">${h(p.address)}</p>` : ''}
  <div class="wrap"><button data-a="save" data-id="${id}" aria-pressed="${S.saved.has(id)}">${S.saved.has(id) ? t('Saved', '已收藏') : t('Save', '收藏')}</button><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.address && p.address.includes(',') ? p.name + ', ' + p.address : p.name + ', Vancouver')}">${t('Directions', '路线')}</a>${/^https?:/.test(p.url) ? `<a class="btn" target="_blank" rel="noopener" href="${h(p.url)}">${t('Website', '网站')}</a>` : ''}<button data-a="close">${t('Close', '关闭')}</button></div>`);
}
function dialog(html) { const d = $('#dlg'); d.innerHTML = `<div class="box" style="background:none;padding:0">${html}</div>`; if (!d.open) d.showModal(); }

// ---------- passport ----------
V.passport = v => {
  const m = S.me, f = m?.profile, z = S.season;
  if (!m) { v.innerHTML = `<h1>${t('Could not load your passport', '护照没有加载出来')}</h1><button class="go" data-a="reload">${t('Try again', '重试')}</button>`; return; }
  if (!f) {
    v.innerHTML = `<div><h1>${t('Join the challenge', '加入活动')}</h1><p>${t('Ask your manager for your employer code.', '请向你的经理索取雇主代码。')}</p></div>
    <form data-s="join"><label>${t('Full name, as on your photo ID', '全名，与带照片的证件一致')}<input id="jn" required minlength="2" maxlength="80" autocomplete="name"></label><label>${t('Employer code', '雇主代码')}<input id="jc" required autocapitalize="characters" autocomplete="off"></label><button class="go">${t('Join', '加入')}</button></form>
    <p class="s">${t('Working a desk that gives out stamps? Add your staff code under Account.', '你是负责盖章的前台？请到“账号”里输入员工代码。')}</p>`; return;
  }
  const T = m.totals || { total: 0, attraction: 0, neighbourhood: 0, passed: false }, tier = (z?.tiers || []).filter(x => T.total >= x).pop(), next = (z?.tiers || []).find(x => x > T.total);
  v.innerHTML = `<div><h1>${h(f.name)}</h1><p class="s">${h(f.employer || '')}${t(', passport ', '，护照号 ')}${h(f.passport_no)}</p></div>
  ${f.status === 'pending' ? `<p class="note">${t('Waiting for the organizer to confirm your employer. Your code appears after that.', '正在等待主办方确认你的在职身份，确认后才会显示你的码。')}</p>` : f.status === 'blocked' ? `<p class="warn bad">${t('This passport is on hold. Contact the organizer.', '这本护照已暂停使用，请联系主办方。')}</p>` : ''}
  ${m.wins.map(w => `<p class="note"><b>${t('You won: ', '你中奖了：')}${h(w)}</b></p>`).join('')}
  ${T.passed && f.status === 'verified' ? `<div class="note"><h2>${t('Privilege pass', '特权通行证')}</h2><p>${h(f.name)}</p><p>${z.pass_until ? t('Valid until ', '有效期至 ') + day(z.pass_until) : t('Earned for ', '已获得：') + h(z.name)}</p><p>${t('Show this with your photo ID.', '使用时请同时出示带照片的证件。')}</p></div>` : ''}
  <div class="box"><div><span class="big">${T.total}</span><p>${t('stamps collected', '个章')}</p></div>${z ? bar(t('All stamps', '总章数'), T.total, z.min_total) + bar(t('Attractions', '景点'), T.attraction, z.min_attraction) + bar(t('Neighbourhoods and days out', '街区和一日游'), T.neighbourhood, z.min_neighbourhood) : ''}
  ${T.passed && tier ? `<p>${t(`You are in the ${tier}-stamp draw.`, `你已进入 ${tier} 章抽奖档。`)}</p>` : ''}${next ? `<p class="s">${t(`${next - T.total} more to reach ${next}.`, `再集 ${next - T.total} 个到 ${next} 章。`)}</p>` : ''}</div>
  ${m.stamps.length ? `<div class="stamps">${m.stamps.map((s, i) => `<div class="st" style="transform:rotate(${(s.place_id * 7 % 17) - 8}deg)" title="${h(when(s.at))}">${h(s.name)}</div>`).join('')}</div>` : `<p>${t('No stamps yet. Pick a place, visit it, and show your code at the desk.', '还没有章。选一个地点去参观，然后在前台出示你的码。')}</p>`}
  ${T.passed && S.places.some(p => p.offer) ? `<div><h2>${t('Offers for pass holders', '持卡优惠')}</h2><ul class="list">${S.places.filter(p => p.offer).map(p => `<li class="it"><span><b>${h(p.name)}</b><br>${h(p.offer)}</span></li>`).join('')}</ul></div>` : ''}`;
};

// ---------- my code ----------
V.code = v => {
  if (S.me.profile.status !== 'verified') return V.passport(v);
  v.innerHTML = `<div><h1>${t('Show this at the desk', '在前台出示')}</h1><p>${t('It changes every 30 seconds. Screenshots stop working.', '每 30 秒更换一次，截图会失效。')}</p></div><div class="qr" id="qr"><span>${t('Getting your code', '正在获取')}</span></div><p class="s">${t('Have your photo ID ready.', '请准备好带照片的证件。')}</p>`;
  let T1, T2, dead = false; leave(() => { dead = true; clearTimeout(T1); clearInterval(T2); });
  const tick = async () => {
    try {
      const c = await rpc('my_code'); if (dead) return; const q = qrcode(0, 'M'); q.addData(`SB1:${c.passport_no}:${c.code}`); q.make();
      $('#qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }) + `<b>${c.code}</b><span>${t('Passport', '护照号')} ${h(c.passport_no)}</span>`; T1 = setTimeout(tick, Math.max(1000, +c.ms_left + 250));
    } catch (e) { if (dead) return; $('#qr').innerHTML = `<span>${h(explain(e))}</span>`; T1 = setTimeout(tick, 4000); }
  }; tick();
  const n = S.me.stamps.length; // notice a new stamp while the code is on screen
  T2 = setInterval(async () => { if (document.hidden) return; try { const m = await rpc('me'); if (dead) return; if (m.stamps.length > n) { S.me = m; store.set('me', { id: S.user.id, me: m }); toast(t('Stamped: ', '已盖章：') + m.stamps[0].name); location.hash = 'passport'; } } catch {} }, 5000);
};

// ---------- staff ----------
const SCAN = { bad_code: ['Code not recognized', '无法识别这个码', 'Ask them to reopen My code, then scan again.', '请对方重新打开“我的码”再扫。'], expired: ['Old code', '过期的码', 'This may be a screenshot. Ask them to open their live code.', '可能是截图，请对方打开实时的码。'], self: ['Your own passport', '这是你自己的护照', 'Ask a colleague to stamp it.', '请让同事为你盖章。'], not_verified: ['Passport not active', '护照未生效', 'Ask them to contact the organizer.', '请对方联系主办方。'], closed: ['Stamps are closed', '现在不能盖章', 'The season or this place is not open.', '活动季或本地点未开放。'], already: ['Already stamped here', '这里已经盖过', 'Each person gets one stamp per place.', '每人每个地点只能盖一次。'], too_many: ['Too many wrong codes', '错误次数过多', 'Wait 10 minutes, then try again.', '请 10 分钟后再试。'] };
V.scan = v => {
  const A = S.me.staff; let id = store.get('desk', A[0].id); if (!A.some(p => p.id === id)) id = A[0].id; const p = A.find(x => x.id === id);
  v.innerHTML = `<h1>${t('Give a stamp', '盖章')}</h1>${A.length > 1 ? `<label>${t('This desk is at', '本柜台所在地点')}<select id="desk">${A.map(x => `<option value="${x.id}" ${x.id === id ? 'selected' : ''}>${h(x.name)}</option>`).join('')}</select></label>` : `<p>${h(p.name)}</p>`}<div id="sc" style="display:grid;gap:14px" aria-live="polite"></div><div id="rec"></div>`;
  const sel = $('#desk'); if (sel) sel.onchange = () => { store.set('desk', +sel.value); go(); };
  const box = $('#sc'); let busy = false, stream, raf, dead = false;
  const off = () => { cancelAnimationFrame(raf); clearTimeout(raf); stream?.getTracks().forEach(x => x.stop()); stream = null; }; leave(() => { dead = true; off(); });
  const idle = () => {
    off(); busy = false;
    box.innerHTML = `<button class="go wide" id="sCam">${t('Scan with camera', '用摄像头扫码')}</button><video id="cam" playsinline muted hidden></video>
    <form id="sMan" class="box"><h3>${t('Or type the numbers', '或手动输入')}</h3><label>${t('Passport', '护照号')}<input id="mn" required autocapitalize="characters" autocomplete="off" maxlength="7"></label><label>${t('6-digit code', '6 位数字码')}<input id="mc" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off"></label><button>${t('Check', '核对')}</button></form>`;
    $('#sCam').onclick = cam; $('#sMan').onsubmit = e => { e.preventDefault(); check($('#mn').value, $('#mc').value); };
  };
  async function cam() {
    const b = $('#sCam'), vid = $('#cam'); b.disabled = true;
    try { if (!navigator.mediaDevices) throw 0; const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); if (dead) { s.getTracks().forEach(x => x.stop()); return; } stream = s; }
    catch { b.disabled = false; toast(t('The camera is not available. Allow it in your browser, or type the numbers.', '无法使用摄像头。请在浏览器里允许，或手动输入。')); return; }
    b.hidden = true; vid.hidden = false; vid.srcObject = stream; await vid.play().catch(() => {});
    const cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
    const look = () => {
      if (!stream || busy) return;
      if (vid.videoWidth) { const k = Math.min(1, 640 / vid.videoWidth); cv.width = vid.videoWidth * k; cv.height = vid.videoHeight * k; x.drawImage(vid, 0, 0, cv.width, cv.height); const r = jsQR(x.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height), m = r && /^SB1:([A-Z0-9]{7}):(\d{6})$/.exec(r.data); if (m) return check(m[1], m[2]); }
      raf = setTimeout(look, 120);
    }; look();
  }
  async function check(no, code) {
    if (busy) return; busy = true; off();
    try {
      const r = await rpc('check_code', { p_place: id, p_no: no.trim(), p_code: code.trim() }); if (dead) return;
      if (r.result !== 'ok') { const m = SCAN[r.result]; box.innerHTML = `<div class="box"><h2 class="bad">${t(m[0], m[1])}</h2><p>${t(m[2], m[3])}</p><button class="go" id="again">${t('Scan again', '重新扫码')}</button></div>`; $('#again').onclick = idle; return; }
      const how = lang === 'zh' && p.how_zh || p.how;
      box.innerHTML = `<div class="box"><div><h2>${h(r.name)}</h2><p>${h(r.employer || '')}</p></div><label class="c"><input type="checkbox" id="c1"><span>${t('Name matches their photo ID', '姓名与带照片的证件一致')}</span></label><label class="c"><input type="checkbox" id="c2"><span>${t('Requirement met', '已完成要求')}${how ? `<br><small>${h(how)}</small>` : ''}</span></label><button class="go" id="iss" disabled>${t('Give ' + pts(p.points), '盖 ' + pts(p.points))}</button><button id="again">${t('Cancel', '取消')}</button></div>`;
      const ok = () => $('#iss').disabled = !($('#c1').checked && $('#c2').checked); $('#c1').onchange = $('#c2').onchange = ok; $('#again').onclick = idle;
      $('#iss').onclick = async () => {
        $('#iss').disabled = true;
        try { const g = await rpc('issue_stamp', { p_ticket: r.ticket }); if (dead) return; if (g.result !== 'ok') { toast(t(...(SCAN[g.result] || SCAN.expired))); return idle(); } box.innerHTML = `<div class="box"><h2 class="good">${t('Stamped', '已盖章')}</h2><p>${t(`${h(r.name)} received ${pts(g.points)}.`, `${h(r.name)} 获得 ${pts(g.points)}。`)}</p><button class="go" id="again">${t('Next person', '下一位')}</button></div>`; $('#again').onclick = idle; recent(); }
        catch (e) { toast(explain(e)); ok(); }
      };
    } catch (e) { toast(explain(e)); if (!dead) idle(); }
  }
  async function recent() {
    try { const a = await rpc('place_recent', { p_place: id }); if (dead) return; $('#rec').innerHTML = a.length ? `<h2>${t('Last 24 hours', '最近 24 小时')}</h2><ul class="list">${a.map(s => `<li class="it"><span>${h(s.name)}<br><small>${when(s.at)}</small></span>${s.can_undo ? `<button data-undo="${s.id}">${t('Undo', '撤销')}</button>` : ''}</li>`).join('')}</ul>` : '';
      $$('[data-undo]').forEach(b => b.onclick = async () => { b.disabled = true; try { await rpc('void_stamp', { p_stamp: +b.dataset.undo, p_reason: 'desk undo' }); toast(t('Stamp removed', '已撤销')); } catch (e) { toast(explain(e)); } recent(); }); } catch {}
  }
  idle(); recent();
};

// ---------- account ----------
V.account = (v, sub) => {
  if (!db) { v.innerHTML = `<h1>${t('Not connected yet', '尚未连接')}</h1><p>${t('Add the Supabase address and key in config.js.', '请在 config.js 中填入 Supabase 地址和密钥。')}</p>`; return; }
  const privacy = `<details><summary>${t('What we store', '我们保存什么')}</summary><p>${t('Your email, name, employer, stamps, and any places where you work the desk. The organizer sees these to run the challenge. Desk staff see your name and employer when they scan your code. Your location stays on your phone. Deleting your account removes your passport and stamps. Records of draws keep the passport number only.', '你的邮箱、姓名、雇主、盖章记录，以及你负责盖章的地点。主办方会看到这些信息以便运营活动。前台扫码时会看到你的姓名和雇主。你的位置只留在手机上。删除账号会清除护照和盖章记录，抽奖记录只保留护照号。')}${C.contact ? ` ${t('Contact: ', '联系方式：')}${h(C.contact)}` : ''}</p></details>`;
  if (S.recover) { v.innerHTML = `<h1>${t('Choose a new password', '设置新密码')}</h1><form data-s="newpw"><label>${t('New password, 8 characters or more', '新密码，至少 8 位')}<input id="np" type="password" required minlength="8" autocomplete="new-password"></label><button class="go">${t('Save password', '保存密码')}</button></form>`; return; }
  if (!S.user) {
    const up = sub === 'new';
    v.innerHTML = `<div><h1>${up ? t('Create your account', '创建账号') : t('Sign in', '登录')}</h1><p>${t('For staff and volunteers of participating tourism employers.', '供参与活动的旅游业单位员工和志愿者使用。')}</p></div>
    <form data-s="${up ? 'signup' : 'signin'}"><label>${t('Email', '邮箱')}<input id="em" type="email" required autocomplete="email"></label><label>${up ? t('Password, 8 characters or more', '密码，至少 8 位') : t('Password', '密码')}<input id="pw" type="password" required minlength="8" autocomplete="${up ? 'new' : 'current'}-password"></label><button class="go">${up ? t('Create account', '创建账号') : t('Sign in', '登录')}</button></form>
    <div class="wrap">${up ? `<a class="btn" href="#account">${t('I have an account', '我已有账号')}</a>` : `<a class="btn" href="#account-new">${t('Create account', '创建账号')}</a><button data-a="forgot">${t('Forgot password', '忘记密码')}</button>`}</div>${privacy}`; return;
  }
  v.innerHTML = `<div><h1>${t('Account', '账号')}</h1><p class="s">${h(S.user.email)}</p></div>
  <form data-s="staff" class="box"><h2>${t('Work at a stamp desk?', '你负责盖章？')}</h2><label>${t('Staff code for your place', '所在地点的员工代码')}<input id="sc1" required autocapitalize="characters" autocomplete="off"></label><button>${t('Add this place', '添加地点')}</button>${S.me?.staff?.length && !S.me.admin ? `<p class="s">${t('You can stamp at: ', '你可以盖章的地点：')}${h(S.me.staff.map(x => x.name).join(t(', ', '、')))}</p>` : ''}</form>
  <div class="wrap"><button data-a="signout">${t('Sign out', '退出登录')}</button><button class="del" data-a="delme">${t('Delete account', '删除账号')}</button></div>${privacy}`;
};

// ---------- organizer ----------
const TABS = () => [['overview', t('Overview', '总览')], ['people', t('People', '参加者')], ['places', t('Places', '地点')], ['employers', t('Employers', '雇主')], ['rules', t('Rules', '规则')], ['draws', t('Draws', '抽奖')], ['notices', t('Notices', '公告')]];
let M = {};
V.manage = async (v, sub) => {
  const T = TABS(), k = T.some(x => x[0] === sub) ? sub : 'overview', me = turn;
  v.innerHTML = `<h1>${t('Manage', '管理')}</h1><div class="tabs scroll">${T.map(([a, l]) => `<button data-a="tab" data-id="${a}" aria-pressed="${a === k}">${l}</button>`).join('')}</div><div id="ad" style="display:grid;gap:16px;grid-template-columns:minmax(0,1fr)"><p class="s">${t('Loading', '加载中')}</p></div>`;
  try { const html = await MG[k](); if (me === turn) { $('#ad').innerHTML = html; MG[k].after?.(); } } catch (e) { if (me === turn) $('#ad').innerHTML = `<p class="warn bad">${h(explain(e))}</p>`; }
};
const meter = (a, f) => { const m = Math.max(1, ...a.map(f)); return a.map(x => `<div class="m"><span>${h(x.name)}</span><b>${f(x)}</b><div class="bar"><i style="width:${f(x) / m * 100}%"></i></div></div>`).join(''); };
const PAGE = 50;
const MG = {
  async overview() {
    const s = await rpc('admin_stats'); const d = [...s.days].reverse();
    return `<div class="kpi">${[[s.participants, t('active passports', '有效护照')], [s.points, t('stamps', '章')], [s.passes, t('passes earned', '已达标')], [s.refused, t('scans refused', '被拒扫码')]].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('')}</div>
    ${s.pending ? `<div class="note row"><span>${t(`${s.pending} waiting for approval`, `${s.pending} 人等待审核`)}</span><button data-a="pend">${t('Review', '去审核')}</button></div>` : ''}
    ${s.places.length ? `<div class="cols"><section class="box"><h2>${t('Visits by place', '各地点到访次数')}</h2>${meter(s.places.slice(0, 15), x => x.n)}</section><section class="box"><h2>${t('Visits by day', '每天到访次数')}</h2>${meter(d.map(x => ({ ...x, name: day(x.day) })), x => x.n)}</section><section class="box"><h2>${t('People taking part, by employer', '各单位参与人数')}</h2>${s.employers.map(e => bar(h(e.name), e.active, e.people)).join('')}</section></div>` : `<p>${t('Charts appear after the first stamp.', '有了第一个章之后会显示图表。')}</p>`}`;
  },
  async people() {
    const a = await un(db.rpc('admin_participants', { p_q: M.q || '', p_status: M.st || '', p_limit: PAGE, p_offset: M.off || 0 })), n = a[0]?.found || 0, ST = { pending: t('Waiting', '待审核'), verified: t('Active', '有效'), blocked: t('On hold', '已暂停') };
    return `<form data-s="find" class="row"><input id="pq" type="search" aria-label="${t('Search people', '搜索参加者')}" placeholder="${t('Name, email, employer or passport', '姓名、邮箱、雇主或护照号')}" value="${h(M.q || '')}"><button>${t('Search', '搜索')}</button></form>
    <div class="wrap">${[['', t('Everyone', '全部')], ...Object.entries(ST)].map(([k, l]) => `<button data-a="pst" data-id="${k}" aria-pressed="${(M.st || '') === k}">${l}</button>`).join('')}<button data-a="csv">${t('Download list (CSV)', '下载名单（CSV）')}</button></div>
    <ul class="list">${a.map(p => `<li class="it"><span class="grow" style="flex-basis:240px"><b>${h(p.full_name)}</b> <small>${h(p.passport_no)}</small><br><small>${h(p.email)}${t(', ', '，')}${h(p.employer || t('no employer', '无雇主'))}</small><br>${ST[p.status]}${t(', ', '，')}${pts(p.total)}${p.passed ? ` <span class="good">${t('Pass earned', '已达标')}</span>` : ''}</span><span class="wrap">${p.status !== 'verified' ? `<button class="go" data-a="set" data-id="${p.user_id}" data-to="verified">${t('Approve', '通过')}</button>` : `<button data-a="paper" data-id="${h(p.passport_no)}">${t('Add paper stamp', '补录纸质章')}</button>`}${p.status !== 'blocked' ? `<button class="del" data-a="set" data-id="${p.user_id}" data-to="blocked">${t('Put on hold', '暂停')}</button>` : ''}</span></li>`).join('') || `<li class="it">${t('Nobody here.', '没有结果。')}</li>`}</ul>
    ${n > PAGE ? `<div class="row"><button data-a="pg" data-id="-1" ${M.off ? '' : 'disabled'}>${t('Previous', '上一页')}</button><small>${(M.off || 0) + 1}–${(M.off || 0) + a.length} / ${n}</small><button data-a="pg" data-id="1" ${(M.off || 0) + PAGE < n ? '' : 'disabled'}>${t('Next', '下一页')}</button></div>` : ''}`;
  },
  async places() {
    const [p, c, s] = await Promise.all([un(db.from('places').select('*').order('name')), un(db.from('place_codes').select('*')), un(db.rpc('admin_staff'))]); S.places = p; M.codes = Object.fromEntries(c.map(x => [x.place_id, x.code])); M.staff = s; const K = KIND();
    return `<p>${t('Give each place its staff code. Anyone who enters it can stamp there.', '把员工代码发给各地点。输入代码的人就能在那里盖章。')}</p><button class="go" data-a="pedit">${t('Add a place', '添加地点')}</button>
    <ul class="list">${p.map(x => `<li class="it"><span class="grow" style="flex-basis:240px"><b>${h(x.name)}</b>${x.active ? '' : ` <span class="bad">${t('Off', '已停用')}</span>`}<br><small>${K[x.kind]}${t(', ', '，')}${pts(x.points)}${t(', staff code ', '，员工代码 ')}<b>${h(M.codes[x.id] || '')}</b>${t(', desk staff: ', '，盖章员工：')}${s.filter(y => y.place_id === x.id).length}</small></span><button data-a="pedit" data-id="${x.id}">${t('Edit', '编辑')}</button></li>`).join('')}</ul>`;
  },
  async employers() {
    const a = await un(db.from('employers').select('*').order('name')); M.emp = a;
    return `<p>${t('Each employer gives its code to staff. Without automatic approval, you approve each person.', '雇主把代码发给员工。没有开启自动通过时，由你逐个审核。')}</p><button class="go" data-a="eedit">${t('Add an employer', '添加雇主')}</button>
    <ul class="list">${a.map(x => `<li class="it"><span class="grow"><b>${h(x.name)}</b>${x.active ? '' : ` <span class="bad">${t('Off', '已停用')}</span>`}<br><small>${t('Code ', '代码 ')}<b>${h(x.join_code)}</b>${t(', ', '，')}${x.auto_verify ? t('approved automatically', '自动通过') : t('needs approval', '需要审核')}</small></span><button data-a="eedit" data-id="${x.id}">${t('Edit', '编辑')}</button></li>`).join('') || `<li class="it">${t('No employers yet. Add one to let people join.', '还没有雇主，添加后员工才能加入。')}</li>`}</ul>`;
  },
  async rules() {
    const a = await un(db.from('seasons').select('*').order('id', { ascending: false })); M.sea = a;
    return `<p>${t('Stamps work only in the current season, between its dates.', '只有当前活动季在日期范围内才能盖章。')}</p><button class="go" data-a="zedit">${t('Add a season', '添加活动季')}</button><ul class="list">${a.map(z => `<li class="it"><span class="grow" style="flex-basis:240px"><b>${h(z.name)}</b>${z.is_current ? ` <span class="good">${t('Current', '当前')}</span>` : ''}<br><small>${day(z.starts_on)} ${t('to', '至')} ${day(z.ends_on)}<br>${t(`Pass: ${z.min_total} stamps, ${z.min_attraction} from attractions, ${z.min_neighbourhood} from neighbourhoods`, `达标：共 ${z.min_total} 章，其中景点 ${z.min_attraction}，街区 ${z.min_neighbourhood}`)}</small></span><span class="wrap"><button data-a="zedit" data-id="${z.id}">${t('Edit', '编辑')}</button>${z.is_current ? '' : `<button data-a="zcur" data-id="${z.id}">${t('Make current', '设为当前')}</button>`}</span></li>`).join('')}</ul>`;
  },
  async draws() {
    const a = await rpc('admin_draws'), T = S.season?.tiers || [25];
    return `<form data-s="draw" class="box"><h2>${t('Run a draw', '抽奖')}</h2><p class="s">${t('Picks at random from active passports that meet every rule. Each person can win once a season. A draw is recorded and cannot be undone.', '从符合全部规则的有效护照中随机抽取。每人每季只能中一次。抽奖会留下记录，不能撤销。')}</p><label>${t('Prize', '奖品')}<input id="dp" required maxlength="200"></label><label>${t('At least this many stamps', '最低章数')}<select id="dm">${T.map(x => `<option>${x}</option>`).join('')}</select></label><label>${t('Number of winners', '中奖人数')}<input id="dw" type="number" min="1" max="500" value="1" required></label><button class="go">${t('Draw winners', '开始抽奖')}</button></form>
    ${a.map(d => `<section class="box"><div><h2>${h(d.prize)}</h2><small>${when(d.run_at)}${t(`, ${d.min_total}+ stamps, ${d.pool_size} people in the draw`, `，${d.min_total} 章以上，共 ${d.pool_size} 人参与`)}</small></div><ul class="list">${(d.winners || []).map(w => `<li class="it"><span><b>${h(w.name || t('Account deleted', '账号已删除'))}</b> <small>${h(w.no)}</small><br><small>${h(w.email || '')}</small></span></li>`).join('')}</ul></section>`).join('')}`;
  },
  async notices() {
    const a = await un(db.from('notices').select('*').order('id', { ascending: false }));
    return `<form data-s="notice" class="box"><label>${t('New notice, shown at the top of Places', '新公告，显示在“地点”页顶部')}<textarea id="nb" required maxlength="500"></textarea></label><button class="go">${t('Post notice', '发布公告')}</button></form><ul class="list">${a.map(n => `<li class="it"><span class="grow">${h(n.body)}<br><small>${when(n.created_at)}</small></span><button class="del" data-a="ndel" data-id="${n.id}">${t('Delete', '删除')}</button></li>`).join('')}</ul>`;
  }
};
const fld = (id, l, v, x = '') => `<label>${l}<input id="${id}" value="${h(v ?? '')}" ${x}></label>`, chk = (id, l, v) => `<label class="c"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}><span>${l}</span></label>`, area = (id, l, v) => `<label>${l}<textarea id="${id}" maxlength="1000">${h(v ?? '')}</textarea></label>`;
const btns = `<div class="wrap"><button class="go" type="submit">__S__</button><button type="button" data-a="close">__C__</button></div>`, B = () => btns.replace('__S__', t('Save', '保存')).replace('__C__', t('Cancel', '取消'));
const val = id => $('#' + id).value.trim(), on = id => $('#' + id).checked, num = id => val(id) === '' ? null : Number(val(id));

// ---------- actions ----------
const A = {
  lang() { lang = lang === 'zh' ? 'en' : 'zh'; store.set('lang', lang); go(); }, close() { $('#dlg').close(); }, async reload() { await loadMe(); go(); },
  place(b) { placeDialog(+b.dataset.id); },
  save(b) { const i = +b.dataset.id; S.saved.has(i) ? S.saved.delete(i) : S.saved.add(i); store.set('saved', [...S.saved]); placeDialog(i); V.places.draw?.(); },
  near() { if (S.pos) { S.pos = null; return V.places.draw(); } if (!navigator.geolocation) return toast(t('Location is not available.', '无法获取位置。')); navigator.geolocation.getCurrentPosition(p => { S.pos = [p.coords.latitude, p.coords.longitude]; if ($('#pl')) V.places.draw(); }, () => toast(t('Location is off. Allow it in your browser to sort by distance.', '没有位置权限，请在浏览器里允许后再排序。')), { timeout: 10000, maximumAge: 60000 }); },
  async forgot() { const e = val('em'); if (!e) return toast(t('Enter your email first.', '请先填写邮箱。')); const { error } = await db.auth.resetPasswordForEmail(e, { redirectTo: location.origin + location.pathname }); toast(error ? explain(error) : t('If that email has an account, a reset link is on its way.', '如果该邮箱已注册，重置链接会发送过去。')); },
  async signout() { store.del('me'); await db.auth.signOut(); },
  delme() { dialog(`<h2>${t('Delete your account?', '删除账号？')}</h2><p>${t('This removes your passport and every stamp. It cannot be undone.', '护照和所有章都会被清除，且不能恢复。')}</p><div class="wrap"><button class="del" data-a="delyes">${t('Delete account', '删除账号')}</button><button data-a="close">${t('Keep account', '保留账号')}</button></div>`); },
  async delyes() { await rpc('delete_my_account'); $('#dlg').close(); store.del('me'); await db.auth.signOut({ scope: 'local' }); toast(t('Account deleted', '账号已删除')); },
  tab(b) { M = {}; location.hash = 'manage-' + b.dataset.id; }, pend() { M = { st: 'pending' }; location.hash = 'manage-people'; },
  pst(b) { M = { q: M.q, st: b.dataset.id }; go(); }, pg(b) { M.off = Math.max(0, (M.off || 0) + PAGE * +b.dataset.id); go(); },
  async set(b) { b.disabled = true; await rpc('admin_set_status', { p_user: b.dataset.id, p_status: b.dataset.to }); go(); },
  paper(b) { dialog(`<form data-s="paper" data-id="${h(b.dataset.id)}"><h2>${t('Add paper stamp', '补录纸质章')}</h2><p>${t('Passport', '护照号')} ${h(b.dataset.id)}</p><label>${t('Place', '地点')}<select id="pp">${S.places.filter(p => p.active).map(p => `<option value="${p.id}">${h(p.name)}</option>`).join('')}</select></label>${B()}</form>`); },
  async csv(b) {
    b.disabled = true; let all = [], a; try { do { a = await un(db.rpc('admin_participants', { p_q: M.q || '', p_status: M.st || '', p_limit: 1000, p_offset: all.length })); all = all.concat(a); } while (a.length === 1000); } finally { b.disabled = false; }
    const q = x => { let s = String(x ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }, K = ['passport_no', 'full_name', 'email', 'employer', 'status', 'total', 'attraction', 'neighbourhood', 'passed'];
    const u = URL.createObjectURL(new Blob(['﻿' + [K, ...all.map(r => K.map(k => r[k]))].map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })), l = document.createElement('a'); l.href = u; l.download = 'participants.csv'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  },
  pedit(b) {
    const p = S.places.find(x => x.id === +b.dataset.id) || { kind: 'attraction', points: 1, active: true }, st = (M.staff || []).filter(s => s.place_id === p.id);
    dialog(`<form data-s="place" data-id="${p.id || ''}"><h2>${p.id ? t('Edit place', '编辑地点') : t('Add a place', '添加地点')}</h2>${fld('f1', t('Name', '名称'), p.name, 'required maxlength="120"')}<label>${t('Type', '类型')}<select id="f2">${Object.entries(KIND()).map(([k, l]) => `<option value="${k}" ${k === p.kind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${fld('f3', t('Stamps given', '盖章数'), p.points, 'type="number" min="1" max="10" required')}
    ${fld('f4', t('Notice, such as a closure', '临时通知，例如闭馆'), p.notice, 'maxlength="300"')}${fld('f5', t('Hours', '时间'), p.hours)}${area('f6', t('How to earn the stamp', '盖章要求（英文）'), p.how)}${area('f7', t('How to earn it, in Chinese', '盖章要求（中文）'), p.how_zh)}${area('f8', t('Offer for pass holders', '持卡优惠'), p.offer)}${fld('f9', t('Address', '地址'), p.address)}${fld('f10', t('Website', '网站'), p.url, 'type="url" placeholder="https://"')}${fld('f11', t('Latitude', '纬度'), p.lat, 'type="number" step="any" min="-90" max="90"')}${fld('f12', t('Longitude', '经度'), p.lng, 'type="number" step="any" min="-180" max="180"')}${chk('f13', t('Open for stamps', '开放盖章'), p.active)}${B()}</form>
    ${p.id ? `<h3>${t('Desk staff', '盖章员工')}</h3><ul class="list">${st.map(s => `<li class="it"><span>${h(s.email)}</span><button class="del" data-a="unstaff" data-id="${s.user_id}" data-place="${p.id}">${t('Remove', '移除')}</button></li>`).join('') || `<li class="it">${t('Nobody yet.', '还没有人。')}</li>`}</ul><button data-a="newcode" data-id="${p.id}">${t('Replace the staff code', '更换员工代码')}</button>` : ''}`);
  },
  async unstaff(b) { await un(db.from('place_staff').delete().eq('user_id', b.dataset.id).eq('place_id', +b.dataset.place)); $('#dlg').close(); toast(t('Removed', '已移除')); go(); },
  async newcode(b) { await un(db.from('place_codes').update({ code: rnd() }).eq('place_id', +b.dataset.id)); $('#dlg').close(); toast(t('New code set. The old one no longer works.', '已更换，旧代码失效。')); go(); },
  eedit(b) { const e = (M.emp || []).find(x => x.id === +b.dataset.id) || { active: true }; dialog(`<form data-s="employer" data-id="${e.id || ''}"><h2>${e.id ? t('Edit employer', '编辑雇主') : t('Add an employer', '添加雇主')}</h2>${fld('f1', t('Name', '名称'), e.name, 'required maxlength="120"')}${chk('f2', t('Approve people automatically when they use this code', '使用此代码的人自动通过'), e.auto_verify)}${chk('f3', t('Accept new people', '接受新成员'), e.active)}${e.id ? chk('f4', t('Replace the code', '更换代码'), false) : ''}${B()}</form>`); },
  zedit(b) { const z = (M.sea || []).find(x => x.id === +b.dataset.id) || { min_total: 25, min_attraction: 18, min_neighbourhood: 2, tiers: [25, 35, 45] }; dialog(`<form data-s="season" data-id="${z.id || ''}"><h2>${z.id ? t('Edit season', '编辑活动季') : t('Add a season', '添加活动季')}</h2>${fld('f1', t('Name', '名称'), z.name, 'required maxlength="80"')}${fld('f2', t('First day', '开始日期'), z.starts_on, 'type="date" required')}${fld('f3', t('Last day', '结束日期'), z.ends_on, 'type="date" required')}${fld('f4', t('Pass valid until', '通行证有效期至'), z.pass_until, 'type="date"')}${fld('f5', t('Stamps needed for a pass', '达标总章数'), z.min_total, 'type="number" min="1" max="500" required')}${fld('f6', t('Of those, from attractions', '其中景点章'), z.min_attraction, 'type="number" min="0" max="500" required')}${fld('f7', t('Of those, from neighbourhoods and days out', '其中街区和一日游章'), z.min_neighbourhood, 'type="number" min="0" max="500" required')}${fld('f8', t('Draw levels, separated by commas', '抽奖档位，用逗号分隔'), z.tiers.join(', '), 'required')}${B()}</form>`); },
  async zcur(b) { await rpc('admin_set_season', { p_id: +b.dataset.id }); await loadPublic(); go(); },
  async ndel(b) { await un(db.from('notices').delete().eq('id', +b.dataset.id)); await loadPublic(); go(); }
};
const rnd = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
const saved = async () => { $('#dlg').close(); toast(t('Saved', '已保存')); await loadPublic(); await loadMe(); go(); };
const put = (tb, f, row) => f.dataset.id ? un(db.from(tb).update(row).eq('id', +f.dataset.id)) : un(db.from(tb).insert(row));
const F = {
  async signin() { const { error } = await db.auth.signInWithPassword({ email: val('em'), password: $('#pw').value }); if (error) throw error; },
  async signup() { const { data, error } = await db.auth.signUp({ email: val('em'), password: $('#pw').value, options: { emailRedirectTo: location.origin + location.pathname } }); if (error) throw error; if (!data.session) $('#view').innerHTML = `<h1>${t('Check your email', '请查收邮件')}</h1><p>${t('Open the link we sent on this device to finish.', '请在这台设备上打开邮件里的链接完成注册。')}</p>`; },
  async newpw() { const { error } = await db.auth.updateUser({ password: $('#np').value }); if (error) throw error; S.recover = false; toast(t('Password saved', '密码已保存')); go(); },
  async join() { await rpc('join_challenge', { p_name: val('jn'), p_code: val('jc') }); await loadMe(); go(true); },
  async staff() { await rpc('redeem_staff_code', { p_code: val('sc1') }); await loadMe(); toast(t('Place added', '已添加')); location.hash = 'scan'; },
  find() { M = { q: val('pq'), st: M.st }; go(); },
  async paper(f) { await rpc('admin_add_paper_stamp', { p_no: f.dataset.id, p_place: num('pp') }); await saved(); },
  async place(f) { const a = num('f11'), b = num('f12'); await put('places', f, { name: val('f1'), kind: val('f2'), points: num('f3'), notice: val('f4'), hours: val('f5'), how: val('f6'), how_zh: val('f7'), offer: val('f8'), address: val('f9'), url: val('f10'), lat: b == null ? null : a, lng: a == null ? null : b, active: on('f13') }); await saved(); },
  async employer(f) { const r = { name: val('f1'), auto_verify: on('f2'), active: on('f3') }; if (f.dataset.id && on('f4')) r.join_code = rnd(); await put('employers', f, r); await saved(); },
  async season(f) { if (val('f3') < val('f2')) return toast(t('The last day must come after the first day.', '结束日期必须晚于开始日期。')); const tiers = [...new Set(val('f8').split(/[,，\s]+/).map(Number).filter(x => x > 0 && Number.isInteger(x)))].sort((a, b) => a - b); if (!tiers.length) return toast(t('Enter at least one draw level.', '请至少填写一个抽奖档位。')); await put('seasons', f, { name: val('f1'), starts_on: val('f2'), ends_on: val('f3'), pass_until: val('f4') || null, min_total: num('f5'), min_attraction: num('f6'), min_neighbourhood: num('f7'), tiers }); await saved(); },
  async draw() { const p = val('dp'), m = num('dm'), w = num('dw'); dialog(`<h2>${t('Run this draw?', '确认抽奖？')}</h2><p>${h(p)}${t(`: ${w} from everyone with ${m} or more stamps. This cannot be undone.`, `：从 ${m} 章以上的人中抽 ${w} 位，不能撤销。`)}</p><div class="wrap"><button class="go" id="dy">${t('Draw winners', '开始抽奖')}</button><button data-a="close">${t('Cancel', '取消')}</button></div>`); $('#dy').onclick = async () => { $('#dy').disabled = true; try { await rpc('admin_run_draw', { p_prize: p, p_min_total: m, p_winners: w }); toast(t('Draw complete', '抽奖完成')); } catch (e) { toast(explain(e)); } $('#dlg').close(); go(); }; },
  async notice() { await un(db.from('notices').insert({ body: val('nb') })); await loadPublic(); go(); }
};
document.addEventListener('click', async e => {
  const f = e.target.closest('[data-f]'); if (f) { S[f.dataset.f] = S[f.dataset.f] === f.dataset.v ? '' : f.dataset.v; return V.places.draw(); }
  const b = e.target.closest('[data-a]'); if (!b || !A[b.dataset.a]) return; try { await A[b.dataset.a](b); } catch (x) { b.disabled = false; toast(explain(x)); }
});
document.addEventListener('submit', async e => {
  const f = e.target; if (!f.dataset.s) return; e.preventDefault(); const b = $('button.go,button', f); b.disabled = true;
  try { await F[f.dataset.s](f); } catch (x) { toast(explain(x)); } finally { b.disabled = false; }
});
addEventListener('hashchange', () => go(true));

// ---------- start ----------
(async () => {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!db) { go(); return; }
  const { data } = await db.auth.getSession(); S.user = data.session?.user || null;
  db.auth.onAuthStateChange((ev, s) => setTimeout(async () => { // deferred: the client must not be called inside this callback
    if (ev === 'PASSWORD_RECOVERY') { S.recover = true; S.user = s.user; await loadMe(); return go(); }
    const was = S.user?.id; S.user = s?.user || null; if (was === S.user?.id) return;
    await loadMe(); await loadPublic(); const to = !S.user ? 'places' : S.me?.admin ? 'manage' : S.me?.profile ? 'passport' : S.me?.staff?.length ? 'scan' : 'passport'; if (location.hash === '#' + to) go(true); else location.hash = to;
  }, 0));
  await Promise.all([loadPublic(), loadMe()]); go();
})();
})();
