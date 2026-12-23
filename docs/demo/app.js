{
/* ---------- helpers ---------- */
const $ = q => document.querySelector(q);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const inkOf = p => `var(--i${p.i % 5})`;
const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const DAY = 864e5, day0 = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtD = t => new Date(t).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
const fmtT = t => new Date(t).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' });
const km = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return 6371 * Math.hypot(x, y); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d; };

/* ---------- state ---------- */
const KEY = 'stampway-1';
const at = (n, h) => +addDays(day0('2027-04-17'), n) + h * 36e5; // n = day of sample season
const fresh = () => ({
  rules: { total: 25, attr: 18, hood: 2, hotel: 5, t2: 35, t3: 45, start: '2027-04-17', end: '2027-05-30', demo: '2027-05-22', rot: 30 },
  me: { n: 0, sec: 'k7', st: [['look', 1, 10], ['gas', 1, 12], ['sun', 1, 14.5], ['ccm', 1, 16], ['mari', 8, 10], ['mov', 8, 11.5], ['space', 8, 13], ['sci', 9, 11], ['police', 9, 13.5], ['pol', 15, 10], ['mono', 15, 11.5], ['lolo', 15, 13], ['h3', 15, 15], ['vand', 21, 10], ['bloe', 21, 12], ['moa', 22, 10], ['beaty', 22, 12.5], ['bus', 28, 10], ['h1', 28, 13], ['cann', 29, 11], ['rox', 29, 14], ].map(([p, d, h]) => ({ p, t: at(d, h) })) },
  ch: {}, used: {}, fav: ['cap', 'aqua'], plan: { from: 'h1', hrs: 6, ids: null },
  closed: { h4: 1 }, susp: {}, voids: {}, ok: {}, wins: [], log: [],
  notes: [
    { t: at(34, 9), h: 'Seaplane Hotel closed today', b: 'A private event has closed the lobby. Stamps are back tomorrow.' },
    { t: at(33, 12), h: 'Eight days left', b: 'The season ends May 30. Check which stamps you still need.' }], seen: 0
});
let S = fresh();
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.rules && o.me) S = Object.assign(fresh(), o); } catch (e) { }
let U = { role: 'participant', tab: 'home', over: null, ex: 'map', f: 'All', q: '', sel: null, map: { cx: -123.09, cy: 49.255, z: 1 }, wrong: {}, desk: 'cap', scan: null, code: '', chk: {}, done: null, of: 'All', ot: 'overview', oq: '', per: null, tier: 'total', hint: 1 };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
window.claude?.hot?.snapshot?.(() => ({ U }));

// The demo clock starts at 10:00 on the demo day and moves 90 minutes per stamp issued.
const now = () => +addDays(day0(S.rules.demo), Math.floor(S.me.n / 6)) + (10 + 1.5 * (S.me.n % 6)) * 36e5;

/* ---------- sample season: 600 generated passports ---------- */
const people = (() => {
  let s = 20270417; const R = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(R() * a.length)], out = [];
  for (let i = 0; i < 600; i++) {
    const r = R(), goal = r < .27 ? 1 + R() * 8 : r < .55 ? 8 + R() * 13 : 21 + R() * 26;
    const e = Math.floor(Math.pow(R(), 1.35) * EMP.length), st = [], had = new Set(); let tot = 0;
    const days = [...new Set(Array.from({ length: Math.ceil(goal / 3.2) + 1 }, () => Math.floor(R() * 35)))].sort((a, b) => a - b);
    for (const d of days) {
      let c = pick(PL.filter(p => !had.has(p.id) && (p.area !== 'Sea to Sky' && p.area !== 'Fraser Valley' || R() < .3)) || PL); if (!c) break;
      let t = at(d, 9.5 + R() * 2.5);
      const cap = tot + Math.ceil(goal / days.length) + 1;
      while (c && tot < goal && tot < cap && t < at(d, 19)) {
        st.push({ p: c.id, t: Math.round(t / 6e4) * 6e4 }); had.add(c.id); tot += c.w;
        const nx = PL.filter(p => !had.has(p.id) && (p.t !== 'H' || R() < .35)).map(p => [km(c, p) * (.6 + R()), p]).sort((a, b) => a[0] - b[0])[0]; if (!nx) break;
        t += (nx[1].min + 10 + R() * 20 + km(c, nx[1]) * 2.4 + 8) * 6e4; c = nx[1];
      }
    }
    out.push({ id: 'SW-' + (1001 + i), name: pick(FN) + ' ' + pick(LN), emp: EMP[e], st, red: Math.floor(R() * R() * 7) });
  }
  // planted cases for the review queue
  [[14, 'aud', 'zoo', 6], [88, 'harr', 'moa', 9], [203, 'grouse', 'stev', 3], [377, 's2s', 'fort', 12], [512, 'abby', 'aqua', 5]].forEach(([i, a, b, m], k) => {
    const x = out[i]; x.st = x.st.filter(z => z.p !== a && z.p !== b); const t = at(30 + k % 4, 20.5 + k / 10); x.st.push({ p: a, t }, { p: b, t: t + m * 6e4 }); x.st.sort((q, w) => q.t - w.t);
  });
  return out;
})();
const meP = () => ({ id: 'SW-1000', name: 'Jamie Chen', emp: 'Harbour House Hotel', st: S.me.st, red: Object.keys(S.used).length, me: 1 });
const all = () => [meP(), ...people];

/* ---------- rules engine ---------- */
function tally(x) {
  const c = { A: 0, H: 0, HD: 0, n: 0 };
  for (const s of x.st) { if (S.voids[x.id + s.p]) continue; const p = P[s.p]; c.n++; if (p.t === 'A') c.A++; else if (p.t === 'H') c.H++; else c.HD += p.w; }
  c.total = c.A + Math.min(c.H, S.rules.hotel) + c.HD;
  c.q = c.total >= S.rules.total && c.A >= S.rules.attr && c.HD >= S.rules.hood;
  return c;
}
const has = id => S.me.st.some(s => s.p === id && !S.voids['SW-1000' + s.p]);
const inSeason = () => { const t = now(); return t >= +day0(S.rules.start) && t < +addDays(day0(S.rules.end), 1); };
const daysLeft = () => Math.max(0, Math.round((+day0(S.rules.end) - +addDays(day0(S.rules.demo), Math.floor(S.me.n / 6))) / DAY));
function flags() {
  const out = [];
  for (const x of all()) {
    const st = x.st.filter(s => !S.voids[x.id + s.p]);
    for (let i = 1; i < st.length; i++) {
      const a = st[i - 1], b = st[i], d = km(P[a.p], P[b.p]), m = (b.t - a.t) / 6e4;
      if (d > 3 && d / Math.max(m, 1) * 60 > 120 && !S.ok[x.id + a.p + b.p]) out.push({ x, a, b, d, m, k: x.id + a.p + b.p });
    }
  }
  return out;
}
// Rotating code: depends on the passport secret, the time window and the number of stamps issued, so a used code dies at once.
const win = () => Math.floor(Date.now() / 1000 / S.rules.rot);
const codeAt = w => { let h = 2166136261; for (const ch of `${S.me.sec}|${S.me.n}|${w}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return String((h ^ h >>> 15) >>> 0).slice(-6).padStart(6, '0'); };
const code = () => codeAt(win());

/* ---------- drawings ---------- */
const guil = `<svg class="guil" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${Array.from({ length: 15 }, (_, i) => `<path d="M-10 ${i * 22 - 10}c70 ${i % 2 ? 50 : -30} 140 ${i % 2 ? -50 : 70} 210 20s140 ${i % 2 ? 60 : -40} 210 0"/>`).join('')}</svg>`;
let uid = 0;
function stamp(p, t) {
  const k = p.i % 4, c = inkOf(p), n = p.s.toUpperCase(), d = fmtD(t).toUpperCase(), rot = (p.i * 47) % 23 - 11, id = 'a' + uid++;
  const ic = (y, s) => `<g transform="translate(${60 - 12 * s} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="${2 / s * 1.3}" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[p.ic]}"/></g>`;
  const tx = (y, s, v) => `<text x="60" y="${y}" text-anchor="middle" font-size="${s}" ${v.length > 9 ? 'textLength="82" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(v)}</text>`;
  const body = [
    () => `<circle cx="60" cy="60" r="55" stroke-width="3.500"/><circle cx="60" cy="60" r="37" stroke-width="1.500"/><path id="${id}" d="M18.500 60a41.500 41.500 0 0 1 83 0" stroke="none"/><text font-size="13" letter-spacing="1"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(n)}</textPath></text>${ic(35, 1.700)}${tx(84, 12, d)}<path d="M35 107l25 6 25-6" stroke-width="0"/>`,
    () => `<rect x="7" y="16" width="106" height="88" rx="5" stroke-width="3.500"/><path d="M7 42h106M7 84h106" stroke-width="1.500"/>${tx(35, 16, n)}${ic(44, 1.550)}${tx(98, 13, d)}`,
    () => `<path d="M34 8h52l28 52-28 52H34L6 60z" stroke-width="3.500" stroke-linejoin="round"/>${ic(17, 1.700)}${tx(77, 16, n)}<path d="M26 82h68" stroke-width="1.500"/>${tx(97, 13, d)}`,
    () => `<ellipse cx="60" cy="60" rx="57" ry="43" stroke-width="3.500"/><ellipse cx="60" cy="60" rx="52" ry="38" stroke-width="1.200"/>${ic(25, 1.350)}${tx(73, 15, n)}${tx(88, 12, d)}`
  ][k]();
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(p.name)} stamp, ${fmtD(t)}" style="transform:rotate(${rot}deg)" fill="none" stroke="${c}"><g opacity=".9">${body.replace(/<text /g, `<text fill="${c}" stroke="none" font-family="Saira Condensed,sans-serif" font-weight="700" `)}</g></svg>`;
}
function qr(txt) {
  if (typeof qrcode === 'undefined') return '<p style="color:#13292e;text-align:center">QR could not load. Use the code below.</p>';
  const q = qrcode(0, 'M'); q.addData(txt); q.make(); const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="Passport QR code"><path d="${d}"/></svg>`;
}
const tok = p => `<span class="tok ${has(p.id) ? 'on' : ''}" style="--c:${inkOf(p)}">${ico(has(p.id) ? 'check' : p.ic)}</span>`;
const origin = () => P[S.plan.from];
const li = p => `<button class="li" data-a="open" data-v="${p.id}">${tok(p)}<span class="g"><b>${esc(p.name)}</b><br><span class="mute sm">${TYPE[p.t]}, ${p.area}. ${km(origin(), p).toFixed(1)} km away</span></span>${S.closed[p.id] ? '<span class="tag r">Closed</span>' : `<span class="tag">${pl(p.w, 'stamp')}</span>`}</button>`;
const near = f => PL.filter(f).sort((a, b) => km(origin(), a) - km(origin(), b));
const bar = (v, m, l) => `<div><div class="row sp"><span>${l}</span><b>${v} of ${m}</b></div><div class="meter" style="margin-top:5px"><i style="width:${Math.min(100, v / m * 100)}%"></i></div></div>`;
const chips = (a, list, cur) => `<div class="chips">${list.map(x => `<button data-a="${a}" data-v="${x}" aria-pressed="${x === cur}">${x}</button>`).join('')}</div>`;

/* ---------- participant ---------- */
function needLine(c) {
  const r = S.rules, a = Math.max(0, r.attr - c.A), h = Math.max(0, r.hood - c.HD), t = Math.max(0, r.total - c.total);
  if (c.q) { const nx = c.total < r.t2 ? r.t2 : c.total < r.t3 ? r.t3 : 0; return nx ? `Pass unlocked. ${pl(nx - c.total, 'more stamp')} to reach the ${nx} draw.` : 'You are in every prize draw.'; }
  const parts = []; if (a) parts.push(pl(a, 'attraction stamp')); if (h) parts.push(pl(h, 'neighbourhood stamp'));
  const rest = t - a - h; if (rest > 0) parts.push(`${rest} of any kind`);
  return parts.join(' and ') + ' to unlock your pass';
}
const unread = () => S.notes.length - S.seen;
const V = {
  home() {
    const c = tally(meP()), goal = !c.q ? S.rules.total : c.total < S.rules.t2 ? S.rules.t2 : S.rules.t3, last = S.me.st.filter(s => has(s.p)).slice(-6);
    const pos = [[2, 6], [35, -4], [66, 10], [0, 102], [34, 112], [67, 106]];
    return `<div class="hero"><div class="row sp"><div><p class="mute">${pl(daysLeft(), 'day')} left this season</p><h1>Good morning, Jamie</h1></div><button class="ib" data-a="over" data-v="notes" aria-label="Notifications, ${unread()} new">${ico('bell')}${unread() > 0 ? `<u>${unread()}</u>` : ''}</button></div>
    <button class="page" data-a="tab" data-v="passport" aria-label="Open passport" style="display:block;width:100%;margin-top:16px">${guil}<div class="scatter">${last.map((s, i) => `<div style="left:${pos[i][0]}%;top:${pos[i][1]}px">${stamp(P[s.p], s.t)}</div>`).join('')}</div></button></div>
    <div style="background:var(--paper);padding:4px 16px 18px"><div class="row" style="align-items:flex-end"><span class="num">${c.total}</span><b class="g" style="padding-bottom:5px">of ${goal} stamps<br><span style="font-weight:500">${needLine(c)}</span></b></div><div class="meter" style="margin-top:10px;background:var(--line)"><i style="width:${Math.min(100, c.total / goal * 100)}%"></i></div></div>
    <div class="pad"><button class="b w" data-a="over" data-v="qr">${ico('qr')}Show my passport</button>
    ${U.hint ? `<p class="sm row" style="margin-top:14px"><span class="g"><b>Try the full loop:</b> open a stop below, finish its challenge, then stamp it from the partner desk.</span><button class="ib" data-a="hint" aria-label="Dismiss tip">${ico('x')}</button></p>` : ''}
    <div class="row sp" style="margin-top:16px"><h2>Next stops</h2><button class="lk" data-a="tab" data-v="explore">See all</button></div>${[...S.fav.map(i => P[i]), ...near(p => p.t === 'A')].filter((p, i, a) => a.indexOf(p) === i && !has(p.id) && !S.closed[p.id]).slice(0, 4).map(li).join('')}
    <button class="b o w" style="margin-top:18px" data-a="ex" data-v="plan">${ico('map')}Plan a stamp day</button></div>`;
  },
  explore() {
    const seg = `<div class="seg">${[['map', 'Map'], ['list', 'List'], ['plan', 'Day plan']].map(([v, l]) => `<button data-a="ex" data-v="${v}" aria-pressed="${U.ex === v}">${l}</button>`).join('')}</div>`;
    if (U.ex === 'plan') return `<div class="pad stack">${seg}${planView()}</div>`;
    const m = p => (U.f === 'All' || U.f === 'Not stamped' && !has(p.id) || U.f === 'Saved' && S.fav.includes(p.id) || U.f === { A: 'Attractions', N: 'Neighbourhoods', D: 'Day Outs', H: 'Hotels' }[p.t]) && (!U.q || (p.name + p.area).toLowerCase().includes(U.q.toLowerCase()));
    const L = near(m), f = chips('f', ['All', 'Not stamped', 'Attractions', 'Neighbourhoods', 'Day Outs', 'Hotels', 'Saved'], U.f);
    if (U.ex === 'map') {
      const far = L.filter(p => p.lat > 49.5 || p.lng > -122.8), s = U.sel && P[U.sel];
      return `<div class="pad stack">${seg}${f}<div style="position:relative"><svg id="map" role="img" aria-label="Simplified map of partner locations"></svg><div style="position:absolute;right:8px;bottom:8px;display:grid;gap:6px">${[['+', 'Zoom in', 1.700], ['−', 'Zoom out', .59]].map(z => `<button data-a="zoom" data-v="${z[2]}" aria-label="${z[1]}" style="width:44px;height:44px;border-radius:8px;background:var(--card);text-align:center;font-size:22px;font-weight:700">${z[0]}</button>`).join('')}</div></div>
      <p class="mute sm">Simplified shoreline. Filled dots are stamped; distances are straight lines from ${esc(origin().name)}.</p>
      ${s ? li(s) : '<p><b>Tap a dot</b> to see the stop.</p>'}
      ${far.length ? `<h2>Beyond this map</h2><div>${far.map(li).join('')}</div>` : ''}</div>`;
    }
    return `<div class="pad stack">${seg}<input id="q" type="search" placeholder="Search stops or areas" aria-label="Search stops" value="${esc(U.q)}">${f}<div>${L.map(li).join('') || '<p>No stops match. Try another filter.</p>'}</div></div>`;
  },
  passport() {
    const c = tally(meP()), st = S.me.st.filter(s => has(s.p)), left = PL.filter(p => !has(p.id) && p.t !== 'H').slice(0, 6), r = S.rules;
    return `<div class="hero" style="padding-bottom:18px"><div class="row sp"><h1>My passport</h1><button class="b" data-a="over" data-v="qr">${ico('qr')}Show</button></div><p style="margin-top:12px"><b>Jamie Chen</b><br><span class="mute">Harbour House Hotel, passport SW-1000</span></p></div>
    <div class="pad stack">${bar(c.A, r.attr, 'Attractions')}${bar(c.HD, r.hood, 'Neighbourhoods and Day Outs')}${bar(c.total, r.total, 'All stamps')}${c.H > r.hotel ? `<p class="sm mute">Only ${r.hotel} hotel stamps count toward the total.</p>` : ''}</div>
    <div class="page" style="border-radius:0;padding:20px 12px 26px">${guil}<div style="position:relative" class="row sp"><h2>${pl(st.length, 'place')} visited</h2></div><div class="grid" style="margin-top:12px">${[...st].reverse().map(s => `<button data-a="open" data-v="${s.p}">${stamp(P[s.p], s.t)}</button>`).join('')}${left.map(p => `<button class="empty" data-a="open" data-v="${p.id}">${esc(p.s)}</button>`).join('')}</div></div>
    <div class="pad"><h2>Achievements</h2>${ach().map(a => `<div class="li"><span class="tok ${a.v >= a.m ? 'on' : ''}" style="--c:${a.v >= a.m ? 'var(--i1)' : 'var(--mute)'}">${ico(a.v >= a.m ? a.i : 'lock')}</span><span class="g"><b>${a.n}</b><br><span class="mute sm">${a.d}</span></span><b>${Math.min(a.v, a.m)}/${a.m}</b></div>`).join('')}</div>`;
  },
  pass() {
    const c = tally(meP()), L = OFFERS.filter(o => U.of === 'All' || U.of === { Free: 'Free entry', Deal: 'Deals' }[o.c]);
    return `<div class="pad stack"><h1>Privilege Pass</h1><div class="pass ${c.q ? '' : 'lock'}">${guil}<div class="row sp"><b>${c.q ? 'Active' : 'Locked'}</b>${ico(c.q ? 'check' : 'lock')}</div><p class="num" style="margin-top:26px">${c.q ? 'Jamie Chen' : `${c.total} of ${S.rules.total}`}</p><p style="margin-top:6px">${c.q ? 'Ten months of partner offers. Show this pass with photo ID.' : needLine(c)}</p></div>
    ${chips('of', ['All', 'Free entry', 'Deals'], U.of)}<p class="mute sm">Attraction terms are shortened from the 2026–27 offers. Hotel offers are samples.</p>
    <div>${L.map(o => `<div class="li">${tok(P[o.p])}<span class="g"><b>${esc(P[o.p].name)}</b><br>${o.t}<br><span class="mute sm">${o.n}</span></span>${c.q ? S.used[o.k] ? '<span class="tag">Used</span>' : `<button class="b o" data-a="use" data-v="${o.k}">Use</button>` : ''}</div>`).join('')}</div></div>`;
  }
};
const ach = () => {
  const st = S.me.st.filter(s => has(s.p)).map(s => P[s.p]), n = f => st.filter(f).length;
  return [
    { n: 'North Shore regular', d: 'Stamp four North Shore stops', i: 'peak', v: n(p => p.area === 'North Shore'), m: 4 },
    { n: 'Museum hopper', d: 'Stamp six museums and galleries', i: 'column', v: n(p => /Museum|Gallery|MONOVA|Centre/.test(p.name) && p.t === 'A'), m: 6 },
    { n: 'Garden walker', d: 'Stamp four gardens', i: 'leaf', v: n(p => /Garden|Conservatory/.test(p.name)), m: 4 },
    { n: 'Local explorer', d: 'Finish four neighbourhood hunts', i: 'market', v: n(p => p.t === 'N'), m: 4 },
    { n: 'Out of town', d: 'Finish a Day Out', i: 'train', v: n(p => p.t === 'D'), m: 1 }];
};
function makePlan() {
  const o = origin(), end = S.plan.hrs * 60, ids = []; let cur = o, t = 0;
  const cand = PL.filter(p => !has(p.id) && !S.closed[p.id] && p.t !== 'H' && p.id !== o.id);
  const lackA = tally(meP()).A < S.rules.attr;
  while (true) {
    const nx = cand.filter(p => !ids.includes(p.id)).map(p => { const d = travel(cur, p), v = p.w * (lackA && p.t === 'A' ? 2 : 1); return { p, cost: d + p.min, s: v / (d + p.min) }; }).filter(x => t + x.cost + travel(x.p, o) <= end).sort((a, b) => b.s - a.s)[0];
    if (!nx) break; ids.push(nx.p.id); t += nx.cost; cur = nx.p;
  }
  S.plan.ids = ids;
}
const travel = (a, b) => Math.round(8 + km(a, b) * 2.6); // rough transit estimate
function planView() {
  if (!S.plan.ids) makePlan();
  let t = 600, cur = origin(); const ids = S.plan.ids.filter(i => P[i]);
  const cl = m => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  const rows = ids.map(i => { const p = P[i], d = travel(cur, p); t += d; const s = t; t += p.min; cur = p; return `<div class="tl"><div class="row" style="align-items:flex-start"><button class="g" data-a="open" data-v="${i}"><b>${cl(s)}</b> <span class="mute sm">after ${d} min travel</span><br><b style="font-size:18px">${esc(p.name)}</b><br><span class="mute sm">About ${p.min} min, ${pl(p.w, 'stamp')}${has(i) ? ', done' : ''}</span></button><button class="ib" data-a="unplan" data-v="${i}" aria-label="Remove ${esc(p.name)}">${ico('x')}</button></div></div>`; });
  const url = 'https://www.google.com/maps/dir/?api=1&travelmode=transit&origin=' + encodeURIComponent(origin().lat + ',' + origin().lng) + '&destination=' + (ids.length ? encodeURIComponent(P[ids[ids.length - 1]].name) : '') + (ids.length > 1 ? '&waypoints=' + encodeURIComponent(ids.slice(0, -1).map(i => P[i].name).join('|')) : '');
  return `<h1>${ids.length ? `${pl(ids.reduce((a, i) => a + P[i].w, 0), 'stamp')} in one day` : 'No stops fit yet'}</h1><div class="row"><label class="g"><span>Start from</span><select id="pfrom" data-c="pfrom">${PL.filter(p => p.t === 'H' || ['stev', 'lolo'].includes(p.id)).map(p => `<option value="${p.id}" ${p.id === S.plan.from ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label style="width:120px"><span>Time</span><select id="phrs" data-c="phrs">${[3, 4, 6, 8, 10].map(h => `<option value="${h}" ${h === S.plan.hrs ? 'selected' : ''}>${h} hours</option>`).join('')}</select></label></div><p class="mute sm">Visit and travel times are estimates. Check opening hours before you go.</p><div style="padding-top:8px">${rows.join('') || '<p>Choose more time or another start point.</p>'}</div><div class="row wrap"><button class="b" data-a="replan">Rebuild plan</button>${ids.length ? `<a class="b o" target="_blank" rel="noopener" href="${esc(url)}">Open in Google Maps</a>` : ''}</div>`;
}
const head = (t, x = '') => `<div class="row" style="padding:6px 8px;border-bottom:1px solid var(--rule)"><button class="ib" data-a="back" aria-label="Back">${ico('back')}</button><b class="g">${t}</b>${x}</div>`;
const chDone = p => !p.q.length || p.q.every((_, i) => S.ch[p.id + i]);
const O = {
  place(id) {
    const p = P[id], st = S.me.st.find(s => s.p === id && has(id)), i = p.q.findIndex((_, j) => !S.ch[id + j]), done = chDone(p), sv = S.fav.includes(id);
    let mid;
    if (st) mid = `<div class="page" style="border-radius:12px;padding:20px">${guil}<div style="width:200px;margin:auto;position:relative">${stamp(p, st.t)}</div><p style="text-align:center;position:relative"><b>Stamped ${fmtD(st.t)} at ${fmtT(st.t)}</b></p></div>`;
    else if (i >= 0) { const [q, o, ok] = p.q[i], sh = o.map((_, k) => (k + p.i + i) % o.length); mid = `<div class="page" style="border-radius:12px;padding:18px">${guil}<div style="position:relative"><p class="sm">${p.q.length > 1 ? `Clue ${i + 1} of ${p.q.length}` : 'Challenge'}</p><h2>${esc(q)}</h2>${sh.map(k => `<button class="opt ${U.wrong[id + i + k] ? 'bad' : ''}" style="background:var(--card)" data-a="ans" data-v="${id}|${i}|${k}" ${U.wrong[id + i + k] ? 'disabled' : ''}>${esc(o[k])}</button>`).join('')}</div></div>`; }
    else mid = `<div class="page" style="border-radius:12px;padding:18px">${guil}<div style="position:relative" class="stack"><h2>${p.q.length ? 'Challenge done' : 'No quiz here'}</h2><p>${p.q.length ? 'Show your passport at the desk to get your stamp.' : 'Finish your visit, then show your passport at the desk.'}</p></div></div>`;
    return head('', `<button class="lk" data-a="fav" data-v="${id}" style="padding:0 10px">${sv ? 'Saved' : 'Save'}</button>`) + `<div class="scr"><div class="pad stack"><div class="row">${tok(p)}<h1 style="font-size:27px">${esc(p.name)}</h1></div><p class="mute">${TYPE[p.t]}, ${p.area}. ${pl(p.w, 'stamp')}, about ${p.min} minutes.</p>${S.closed[id] ? '<p><span class="tag r">Closed today</span></p>' : ''}<p><b>To earn it:</b> ${esc(p.need)}</p>${mid}
    ${st ? '' : `<button class="b w" data-a="qrat" data-v="${id}" ${done ? '' : 'disabled'}>${ico('qr')}Show passport for a stamp</button>`}<a class="b o w" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.t === 'H' ? p.lat + ',' + p.lng : p.name + ' BC')}">Directions</a>
    ${p.q.length && p.t !== 'H' ? '<p class="mute sm">The challenge question is a sample; each partner sets its own.</p>' : ''}</div></div>`;
  },
  qr() {
    const p = P[U.desk];
    return head('Passport') + `<div class="scr" style="background:var(--sea);color:#fff"><div class="pad stack"><div style="text-align:center"><h2>Jamie Chen</h2><p style="color:var(--mist)">Harbour House Hotel, SW-1000</p></div><div class="qr" id="qrbox"></div><p class="code" id="qrcode6"></p><p style="text-align:center;color:var(--mist)" id="qrleft"></p><p style="text-align:center">Show this with photo ID and proof of employment. Screenshots stop working when the code changes.</p><button class="b w" data-a="todesk">See it from the desk at ${esc(p.s)}</button></div></div>`;
  },
  notes: () => head('Notifications') + `<div class="scr"><div class="pad">${S.notes.map(n => `<div class="sect"><p class="mute sm">${fmtD(n.t)}, ${fmtT(n.t)}</p><h3>${esc(n.h)}</h3><p>${esc(n.b)}</p></div>`).join('')}</div></div>`,
  win: () => `<div class="scr" style="background:var(--btn);color:#fff;display:grid;align-content:center"><div class="pad stack" style="text-align:center"><div class="slam" style="width:210px;margin:auto;background:#fff;border-radius:50%;padding:18px;--i0:#0b6272;--i1:#d2321f;--i2:#5a35a0;--i3:#1d4fa8;--i4:#8c1f5c">${stamp(P[S.me.st[S.me.st.length - 1].p], S.me.st[S.me.st.length - 1].t)}</div><h1 style="font-size:40px">Your Privilege Pass is unlocked</h1><p>Partner offers are open to you, and you are in the ${S.rules.total}-stamp draw.</p><button class="b w" style="background:#fff;color:#a02415" data-a="tab" data-v="pass">Open my pass</button></div></div>`
};
const TABS = [['home', 'Home', 'home'], ['explore', 'Explore', 'map'], ['passport', 'Passport', 'book'], ['pass', 'Pass', 'ticket']];
function rP() {
  put('#p', `<div class="scr" data-k="${U.tab + U.ex}">${V[U.tab]()}</div><nav class="tabs" aria-label="App">${TABS.map(t => `<button data-a="tab" data-v="${t[0]}" aria-pressed="${U.tab === t[0]}">${ico(t[2])}${t[1]}</button>`).join('')}</nav>${U.over ? `<div class="over" role="dialog" aria-label="Details">${O[U.over.k](U.over.id)}</div>` : ''}`);
  if (U.tab === 'explore' && U.ex === 'map') drawMap();
  tick(true);
}

/* ---------- map ---------- */
const mapK = w => w / .285 * U.map.z, CO = Math.cos(49.25 * Math.PI / 180);
let pins = [];
function drawMap() {
  const el = $('#map'); if (!el) return; const w = el.clientWidth || 360, h = 330, k = mapK(w), m = U.map;
  const xy = (g, a) => [w / 2 + (g - m.cx) * CO * k, h / 2 - (a - m.cy) * k];
  const vis = near(p => U.f === 'All' || U.f === 'Not stamped' && !has(p.id) || U.f === 'Saved' && S.fav.includes(p.id) || U.f === { A: 'Attractions', N: 'Neighbourhoods', D: 'Day Outs', H: 'Hotels' }[p.t]);
  pins = vis.map(p => { const [x, y] = xy(p.lng, p.lat); return { p, x, y }; }).filter(o => o.x > -9 && o.x < w + 9 && o.y > -9 && o.y < h + 9);
  const r = m.z > 2.5 ? 10 : 7;
  el.innerHTML = LAND.map(l => `<path class="ld" d="M${l.map(c => xy(...c).map(v => v.toFixed(1)).join(' ')).join('L')}Z"/>`).join('')
    + [['North Shore', -123.06, 49.345], ['Vancouver', -123.07, 49.255], ['Richmond', -123.1, 49.155], ['Burnaby', -122.97, 49.265]].map(t => { const [x, y] = xy(t[1], t[2]); return `<text x="${x}" y="${y}" text-anchor="middle">${t[0]}</text>`; }).join('')
    + pins.map(o => `<circle cx="${o.x}" cy="${o.y}" r="${o.p.id === U.sel ? r + 5 : r}" fill="${has(o.p.id) ? inkOf(o.p) : 'var(--card)'}" stroke="${o.p.id === U.sel ? 'var(--red)' : inkOf(o.p)}" stroke-width="${o.p.id === U.sel ? 4 : 3}"/>`).join('')
    + (m.z > 5 ? pins.map(o => `<text x="${o.x}" y="${o.y - 15}" text-anchor="middle" style="fill:var(--ink)">${esc(o.p.s)}</text>`).join('') : '');
}
let drag = null;
document.addEventListener('pointerdown', e => { if (e.target.closest?.('#map')) drag = { x: e.clientX, y: e.clientY, cx: U.map.cx, cy: U.map.cy, mv: 0 }; });
document.addEventListener('pointermove', e => { if (!drag) return; const el = $('#map'); if (!el) return drag = null; const k = mapK(el.clientWidth), dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 5) drag.mv = 1; if (drag.mv) { U.map.cx = Math.max(-123.3, Math.min(-122.75, drag.cx - dx / k / CO)); U.map.cy = Math.max(49.08, Math.min(49.42, drag.cy + dy / k)); drawMap(); } });
document.addEventListener('pointerup', e => {
  if (!drag) return; const mv = drag.mv; drag = null; const el = $('#map'); if (mv || !el) return; const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
  const n = pins.map(o => [Math.hypot(o.x - x, o.y - y), o]).sort((a, c) => a[0] - c[0])[0]; if (n && n[0] < 28) { U.sel = n[1].p.id; rP(); }
});
document.addEventListener('pointercancel', () => drag = null);

/* ---------- partner desk ---------- */
function checks() {
  const p = P[U.desk];
  return [[!S.susp['SW-1000'], 'Passport is active', 'Passport is suspended. Contact the organizer.'], [inSeason(), 'Season is open', 'The season is closed on this date.'], [!has(p.id), 'Not stamped here yet', 'Already stamped here this season.'], [chDone(p), p.q.length ? 'Challenge finished' : 'No quiz at this stop', 'Challenge not finished in the app.'], [!S.closed[p.id], 'Location is open today', 'This location is marked closed today.']];
}
function rS() {
  const p = P[U.desk]; let b;
  if (U.done) b = `<div class="stack" style="text-align:center"><div class="page" style="border-radius:12px;padding:22px">${guil}<div class="slam" style="width:220px;margin:auto;position:relative">${stamp(p, U.done.t)}</div></div><h1>Stamp added</h1><p>Jamie Chen now has ${pl(tally(meP()).total, 'stamp')}.${U.done.un ? ' That unlocked the Privilege Pass.' : ''}</p><button class="b w" data-a="next">Next guest</button><button class="b o w" data-a="see">See it in the passport</button><button class="lk" style="justify-content:center" data-a="undo">Undo this stamp</button></div>`;
  else if (U.scan) {
    const c = checks(), ok = c.every(x => x[0]), two = [['id', 'Photo ID matches the name'], ['em', 'Proof of employment seen'], ['vi', p.need]];
    b = `<div class="stack"><div class="row"><span class="tok on" style="--c:var(--i0);width:64px;height:64px;font-weight:700;font-size:22px">JC</span><div><h1 style="font-size:27px">Jamie Chen</h1><p class="mute">Harbour House Hotel, SW-1000</p></div></div><div>${c.map(x => `<div class="${x[0] ? 'ok1' : 'no1'}">${ico(x[0] ? 'check' : 'x')}${x[0] ? x[1] : x[2]}</div>`).join('')}</div>${ok ? `<h3>Confirm in person</h3>${two.map(t => `<label class="row"><input type="checkbox" id="c-${t[0]}" data-c="chk" value="${t[0]}" ${U.chk[t[0]] ? 'checked' : ''}>${esc(t[1])}</label>`).join('')}<button class="b w" data-a="stamp" ${two.every(t => U.chk[t[0]]) ? '' : 'disabled'}>Stamp the passport</button>` : ''}<button class="b o w" data-a="next">${ok ? 'Cancel' : 'Next guest'}</button></div>`;
  } else b = `<form class="stack" id="cf"><h1>Check a passport</h1><label><span>Six-digit code</span><input id="code" inputmode="numeric" autocomplete="off" maxlength="6" value="${esc(U.code)}" placeholder="000000" style="font:700 30px 'Saira Condensed',sans-serif;letter-spacing:.12em;text-align:center"></label>${U.err ? `<p style="color:var(--red)" role="alert"><b>${U.err}</b></p>` : ''}<button class="b w">Check code</button><button type="button" class="b o w" data-a="readqr">${ico('qr')}Read Jamie’s QR (demo)</button><p class="mute sm">In the live product this opens the phone camera. The demo reads the code directly.</p></form>
  <div style="margin-top:22px"><h2>Issued at this demo desk</h2>${S.log.length ? S.log.slice(0, 8).map(l => `<div class="li"><span class="g"><b>${esc(P[l.p].name)}</b><br><span class="mute sm">Jamie Chen, ${fmtD(l.t)} ${fmtT(l.t)}</span></span><span class="tag">${l.v ? 'Undone' : 'Issued'}</span></div>`).join('') : '<p class="mute">No stamps issued yet.</p>'}</div>`;
  put('#s', `<div class="scr" data-k="s${!!U.done}${!!U.scan}"><div style="background:var(--sea);color:#fff;padding:14px 16px"><label><span>Location</span><select id="desk" data-c="desk" style="color:var(--ink)">${PL.map(x => `<option value="${x.id}" ${x.id === U.desk ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div><div class="pad">${b}</div></div>`);
}

/* ---------- organizer ---------- */
const OT = [['overview', 'Overview'], ['partners', 'Partners'], ['people', 'Participants'], ['review', 'Review'], ['draw', 'Prize draw'], ['rules', 'Season rules']];
const bars = (L, tot) => { const m = Math.max(...L.map(x => x[1]), 1); return L.map(x => `<div class="bar"><span title="${esc(x[0])}">${esc(x[0])}</span><i style="width:${x[1] / m * 100}%"></i><b>${x[1]}${tot || ''}</b></div>`).join(''); };
const D = {
  overview() {
    const A = all(), T = A.map(x => [x, tally(x)]), Q = T.filter(x => x[1].q), tot = T.reduce((a, x) => a + x[1].total, 0), wk = Array(7).fill(0), cnt = {}, em = {};
    for (const x of A) for (const s of x.st) if (!S.voids[x.id + s.p]) { cnt[s.p] = (cnt[s.p] || 0) + 1; const w = Math.floor((s.t - +day0(S.rules.start)) / DAY / 7); if (w >= 0 && w < 7) wk[w] += P[s.p].w; }
    for (const [x, c] of T) { const e = em[x.emp] ||= [0, 0]; e[0]++; e[1] += c.total; }
    const h = Array(10).fill(0); T.forEach(x => h[Math.min(9, Math.floor(x[1].total / 5))]++);
    const close = T.filter(x => !x[1].q && x[1].total >= S.rules.total - 5).length, red = Q.filter(x => x[0].red > 0).length, mw = Math.max(...wk), mh = Math.max(...h);
    const weeks = wk.slice(0, Math.max(1, Math.min(7, Math.floor((now() - +day0(S.rules.start)) / DAY / 7)))), top = PL.map(p => [p.name, cnt[p.id] || 0, p]).sort((a, b) => b[1] - a[1]);
    const cols = (L, m, hot) => `<div class="cols" style="margin-top:26px">${L.map((v, i) => `<div class="${hot(i) ? 'hot' : ''}" style="height:${v / m * 84}%"><b>${v}</b></div>`).join('')}</div>`;
    return `<h1>${Q.length} of ${A.length} participants have qualified</h1><p style="margin:8px 0 20px">${close} more have at least ${Math.max(0, S.rules.total - 5)} stamps but no pass yet, with ${pl(daysLeft(), 'day')} left. <button class="lk" data-a="nudge">Send them a reminder</button></p>
    <div class="kp"><div><b>${Math.round(Q.length / A.length * 100)}%</b>qualified</div><div><b>${tot.toLocaleString('en-CA')}</b>stamps counted</div><div><b>${PL.length}</b>partners in demo</div><div><b>${Q.length ? Math.round(red / Q.length * 100) : 0}%</b>of passes used</div></div>
    <p class="mute sm" style="margin:10px 0 30px">Generated sample of ${A.length} passports; changes you make in the demo are included. The organizer’s published 2026 figures: 32,000 passports, 12,685 passes earned (39.6%), over 450,000 stamps.</p>
    <div class="two"><section><h2>Stamps by completed week</h2>${cols(weeks, mw, i => false)}<div class="colx">${weeks.map((_, i) => `<span>Week ${i + 1}</span>`).join('')}</div></section>
    <section><h2>Where people stop</h2><p class="mute sm">Participants by stamps collected; red is just short of ${S.rules.total}</p>${cols(h, mh, i => i * 5 < S.rules.total && (i + 1) * 5 >= S.rules.total)}<div class="colx">${h.map((_, i) => `<span>${i === 9 ? '45+' : `${i * 5}–${i * 5 + 4}`}</span>`).join('')}</div></section>
    <section><h2>Most visited partners</h2>${bars(top.slice(0, 8))}</section>
    <section><h2>Quietest neighbourhoods and Day Outs</h2>${bars(top.filter(x => 'ND'.includes(x[2].t)).slice(-8).reverse())}</section>
    <section><h2>Average stamps by employer</h2>${bars(Object.entries(em).map(([k, v]) => [k, Math.round(v[1] / v[0] * 10) / 10]).sort((a, b) => b[1] - a[1]).slice(0, 8))}</section>
    <section><h2>Take the data with you</h2><p style="margin:8px 0 14px">Copy every participant’s totals as CSV and paste it into a spreadsheet.</p><button class="b o" data-a="csv">Copy CSV</button></section></div>`;
  },
  partners() {
    const L = PL.filter(p => (p.name + p.area + TYPE[p.t]).toLowerCase().includes(U.oq.toLowerCase()));
    return `<h1>Partners</h1><p style="margin:8px 0 18px">Closing a location updates the app at once and notifies participants.</p><input id="oq" type="search" aria-label="Search partners" placeholder="Search partners, areas or types" value="${esc(U.oq)}">
    <form id="nf" class="sect stack"><h2>Send a notice</h2><div class="form"><label><span>Title</span><input id="nh" maxlength="70" required placeholder="Gondola on weather hold"></label><label><span>Message</span><input id="nb" maxlength="200" required placeholder="Expect a delay until noon."></label></div><div><button class="b">Send to all participants</button></div></form>
    ${L.map(p => `<div class="li"><span class="tok" style="--c:${inkOf(p)}">${ico(p.ic)}</span><span class="g"><b>${esc(p.name)}</b><br><span class="mute sm">${TYPE[p.t]}, ${p.area}, ${pl(p.w, 'stamp')}</span></span>${S.closed[p.id] ? '<span class="tag r">Closed</span>' : ''}<button class="b o" data-a="close" data-v="${p.id}">${S.closed[p.id] ? 'Reopen' : 'Close today'}</button></div>`).join('') || '<p class="sect">No partners match.</p>'}`;
  },
  people() {
    if (U.per) {
      const x = all().find(a => a.id === U.per), c = tally(x), r = S.rules;
      return `<button class="lk" data-a="per" data-v="">Back to participants</button><h1>${esc(x.name)}</h1><p class="mute">${esc(x.emp)}, ${x.id}</p><div class="form" style="margin:20px 0">${bar(c.A, r.attr, 'Attractions')}${bar(c.HD, r.hood, 'Neighbourhoods')}${bar(c.total, r.total, 'All stamps')}</div><div class="row wrap"><button class="b" data-a="susp" data-v="${x.id}">${S.susp[x.id] ? 'Restore passport' : 'Suspend passport'}</button>${x.me ? '<button class="b o" data-a="reissue">Reissue lost passport</button>' : ''}</div>
      <h2 style="margin-top:26px">Stamp record</h2>${[...x.st].reverse().map(s => `<div class="li"><span class="g"><b>${esc(P[s.p].name)}</b><br><span class="mute sm">${fmtD(s.t)}, ${fmtT(s.t)}</span></span>${S.voids[x.id + s.p] ? '<span class="tag">Voided</span>' : ''}<button class="b o" data-a="void" data-v="${x.id}|${s.p}">${S.voids[x.id + s.p] ? 'Restore' : 'Void'}</button></div>`).join('')}`;
    }
    const q = U.oq.toLowerCase(), L = all().filter(x => (x.name + x.emp + x.id).toLowerCase().includes(q));
    return `<h1>Participants</h1><div style="margin:16px 0 8px"><input id="oq" type="search" aria-label="Search participants" placeholder="Search name, employer or passport" value="${esc(U.oq)}"></div><p class="mute sm">Showing ${Math.min(40, L.length)} of ${L.length}. All names are samples.</p>${L.slice(0, 40).map(x => { const c = tally(x); return `<button class="li" data-a="per" data-v="${x.id}"><span class="g"><b>${esc(x.name)}</b><br><span class="mute sm">${esc(x.emp)}, ${x.id}</span></span>${S.susp[x.id] ? '<span class="tag r">Suspended</span>' : c.q ? '<span class="tag">Qualified</span>' : ''}<b>${c.total}</b></button>`; }).join('')}`;
  },
  review() {
    const F = flags();
    return `<h1>${F.length ? `${pl(F.length, 'stamp pair')} to review` : 'Nothing to review'}</h1><p style="margin:8px 0 10px">These stamps are too far apart for the time between them, at over 120 km/h in a straight line. Open cases are held out of the prize draw.</p>${F.map(f => `<div class="sect"><h3>${esc(f.x.name)} <span class="mute" style="font-weight:400">${f.x.id}, ${esc(f.x.emp)}</span></h3><p style="margin:6px 0 12px">${esc(P[f.a.p].name)} at ${fmtT(f.a.t)}, then ${esc(P[f.b.p].name)} at ${fmtT(f.b.t)} on ${fmtD(f.b.t)}. <b>${Math.round(f.d)} km in ${Math.round(f.m)} minutes.</b></p><div class="row wrap"><button class="b" data-a="void" data-v="${f.x.id}|${f.b.p}">Void second stamp</button><button class="b o" data-a="okflag" data-v="${f.k}">Accept both</button><button class="lk" data-a="per" data-v="${f.x.id}">Open record</button></div></div>`).join('')}`;
  },
  draw() {
    const r = S.rules, held = new Set(flags().map(f => f.x.id)), won = new Set(S.wins.map(w => w.id)), n = r[U.tier];
    const pool = all().filter(x => { const c = tally(x); return c.q && c.total >= n && !S.susp[x.id] && !held.has(x.id) && !won.has(x.id); });
    U.pool = pool.map(x => x.id);
    return `<h1>Prize draw</h1><p style="margin:8px 0 18px">Every qualified passport has one equal chance. Suspended passports, open review cases and earlier winners are left out.</p><div class="seg" style="max-width:480px">${['total', 't2', 't3'].map(t => `<button data-a="tier" data-v="${t}" aria-pressed="${U.tier === t}">${r[t]} stamps</button>`).join('')}</div><p style="margin:20px 0"><span class="num">${pool.length}</span> eligible passports</p><button class="b" data-a="drawone" ${pool.length ? '' : 'disabled'}>Draw a winner</button>
    <h2 style="margin-top:30px">Winners</h2>${S.wins.length ? S.wins.map((w, i) => `<div class="li"><span class="g"><b style="font-size:20px">${esc(w.name)}</b><br><span class="mute sm">${w.id}, drawn from ${w.of} at the ${w.n}-stamp level</span></span><button class="b o" data-a="unwin" data-v="${i}">Remove</button></div>`).join('') : '<p class="mute">No winners drawn yet.</p>'}`;
  },
  rules() {
    const r = S.rules, q = all().filter(x => tally(x).q).length, f = (k, l, t = 'number', x = '') => `<label><span>${l}</span><input id="r-${k}" data-c="rule" data-k="${k}" type="${t}" value="${r[k]}" ${x || 'min="0" max="99"'}></label>`;
    return `<h1>Season rules</h1><p style="margin:8px 0 20px">Changes apply everywhere at once. With these rules, <b>${q} of ${people.length + 1}</b> sample participants qualify today.</p><section class="sect"><h2 style="margin-bottom:14px">Privilege Pass</h2><div class="form">${f('total', 'Total stamps')}${f('attr', 'Attraction stamps, at least')}${f('hood', 'Neighbourhood or Day Out stamps, at least')}${f('hotel', 'Hotel stamps counted, at most')}</div></section>
    <section class="sect"><h2 style="margin-bottom:14px">Prize levels</h2><div class="form">${f('t2', 'Second level')}${f('t3', 'Top level')}</div></section><section class="sect"><h2 style="margin-bottom:14px">Dates</h2><div class="form">${f('start', 'Season starts', 'date', ' ')}${f('end', 'Season ends', 'date', ' ')}${f('demo', 'Demo day', 'date', ' ')}</div></section>
    <section class="sect"><h2 style="margin-bottom:14px">Security</h2><div class="form">${f('rot', 'Seconds before a passport code changes', 'number', 'min="10" max="300"')}</div></section><p class="mute sm" style="margin:14px 0">The 25, 35 and 45 levels and the 18-attraction and 2-neighbourhood minimums follow the 2026 prize pages. The hotel cap and 2027 dates are placeholders.</p><button class="b o" data-a="reset">${U.rs ? 'Tap again to reset everything' : 'Reset the demo'}</button>`;
  }
};
function rO() {
  const n = flags().length;
  put('#o', `<div style="background:var(--sea);color:#fff;padding:10px 16px;flex:none"><div class="chips" style="max-width:1148px;margin:auto">${OT.map(t => `<button data-a="ot" data-v="${t[0]}" aria-pressed="${U.ot === t[0]}" style="${U.ot === t[0] ? 'background:#fff;color:#0b4a55' : 'box-shadow:none'}">${t[1]}${t[0] === 'review' && n ? ` (${n})` : ''}</button>`).join('')}</div></div><div class="scr" data-k="${U.ot + (U.per || '')}"><div class="in">${D[U.ot]()}</div></div>`);
}

/* ---------- render ---------- */
function put(sel, html) { // keeps scroll, focus and caret across renders
  const el = $(sel), a = document.activeElement, id = el.contains(a) && a.id, ss = id && a.type !== 'number' && a.type !== 'date' ? a.selectionStart : null;
  const old = el.querySelector(':scope>.scr'), k = old?.dataset.k, y = old?.scrollTop || 0, ch = [...el.querySelectorAll('.chips')].map(c => c.scrollLeft), drafts = [...el.querySelectorAll('#nh,#nb')].map(i => [i.id, i.value]);
  el.innerHTML = html;
  const nw = el.querySelector(':scope>.scr'); if (nw && nw.dataset.k === k) nw.scrollTop = y;
  el.querySelectorAll('.chips').forEach((c, i) => c.scrollLeft = ch[i] || 0);
  drafts.forEach(([i, v]) => { const f = document.getElementById(i); if (f) f.value = v; });
  if (id) { const f = document.getElementById(id); if (f) { f.focus({ preventScroll: true }); if (ss != null) try { f.setSelectionRange(ss, ss); } catch (e) { } } }
}
const wide = matchMedia('(min-width:900px)');
function render() {
  document.body.dataset.role = U.role; document.querySelectorAll('#top [data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === U.role));
  if (U.role === 'organizer') rO(); else { if (wide.matches || U.role === 'participant') rP(); if (wide.matches || U.role === 'partner') rS(); }
}
wide.addEventListener('change', render); addEventListener('resize', drawMap);
let lastC = '';
function tick(force) {
  const b = $('#qrbox'); if (!b) { lastC = ''; return; } const c = code(); if (force || c !== lastC) { lastC = c; b.innerHTML = qr(`STAMPWAY:SW-1000:${c}`); $('#qrcode6').textContent = c.slice(0, 3) + ' ' + c.slice(3); }
  $('#qrleft').textContent = `New code in ${S.rules.rot - Math.floor(Date.now() / 1000) % S.rules.rot} seconds`;
}
setInterval(tick, 1000);
let tt; const toast = m => { $('#toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => $('#toast').textContent = '', 2800); };
const notice = (h, b) => S.notes.unshift({ t: now(), h, b });
function clearDesk() { U.scan = null; U.done = null; U.err = ''; U.code = ''; U.chk = {}; }
function setRole(r) { U.role = r; try { if (location.hash !== '#' + r) history.replaceState(null, '', '#' + r); } catch (e) { } }

/* ---------- actions ---------- */
const X = {
  role: v => setRole(v), tab: v => { U.tab = v; U.over = null; }, hint: () => U.hint = 0,
  over: v => { U.over = { k: v }; if (v === 'notes') S.seen = S.notes.length; }, back: () => { U.over = U.over?.k === 'qr' && U.over.from ? { k: 'place', id: U.over.from } : null; },
  open: v => { U.over = { k: 'place', id: v }; if (!has(v) && !U.scan) { U.desk = v; U.done = null; } },
  fav: v => { S.fav = S.fav.includes(v) ? S.fav.filter(x => x !== v) : [v, ...S.fav]; },
  ex: v => { U.tab = 'explore'; U.ex = v; U.over = null; }, f: v => U.f = v, of: v => U.of = v,
  zoom: v => { U.map.z = Math.max(.7, Math.min(16, U.map.z * v)); if (U.map.z > 1.5 && !U.zoomed) { U.zoomed = 1; const s = U.sel && P[U.sel]; U.map.cx = s ? s.lng : -123.122; U.map.cy = s ? s.lat : 49.284; } if (U.map.z <= 1.1) { U.zoomed = 0; U.map.cx = -123.09; U.map.cy = 49.255; } drawMap(); return 1; },
  ans: v => { const [id, i, k] = v.split('|'); if (+k === P[id].q[i][2]) { S.ch[id + i] = 1; $('#toast').textContent = ''; } else { U.wrong[id + i + k] = 1; toast('Not quite. Try another answer.'); } },
  qrat: v => { clearDesk(); U.desk = v; U.over = { k: 'qr', from: v }; }, todesk: () => { clearDesk(); setRole('partner'); },
  replan: () => makePlan(), unplan: v => S.plan.ids = S.plan.ids.filter(x => x !== v),
  use: v => { S.used[v] = now(); toast('Offer marked as used'); },
  readqr: () => { clearDesk(); U.scan = 1; }, next: () => clearDesk(),
  stamp: () => {
    if (!checks().every(c => c[0])) return; const was = tally(meP()).q, t = now(), id = U.desk;
    S.me.st = S.me.st.filter(s => s.p !== id); delete S.voids['SW-1000' + id]; S.me.st.push({ p: id, t }); S.me.n++; S.log.unshift({ p: id, t });
    const un = !was && tally(meP()).q; U.done = { t, un }; U.scan = null; U.chk = {}; U.over = un ? { k: 'win' } : { k: 'place', id }; if (S.plan.ids) S.plan.ids = S.plan.ids.filter(x => x !== id);
    if (un) notice('Privilege Pass unlocked', 'You met every requirement. Your partner offers are ready.');
  },
  undo: () => { const l = S.log[0]; if (l) { l.v = 1; S.me.st = S.me.st.filter(s => s.p !== l.p); } clearDesk(); U.over = null; toast('Stamp undone'); },
  see: () => setRole('participant'),
  ot: v => { U.ot = v; U.oq = ''; U.per = null; U.rs = 0; }, per: v => { U.per = v || null; U.ot = 'people'; },
  close: v => { if (S.closed[v]) { delete S.closed[v]; notice(P[v].name + ' has reopened', 'You can visit and collect your stamp again.'); } else { S.closed[v] = 1; notice(P[v].name + ' closed today', 'Check back tomorrow, or pick another stop nearby.'); } S.plan.ids = null; toast('Participants notified'); },
  nudge: () => { notice('You are nearly there', `The season ends ${fmtD(day0(S.rules.end))}. Open your passport to see what is left.`); toast('Reminder added to the participant app'); },
  susp: v => { S.susp[v] ? delete S.susp[v] : S.susp[v] = 1; }, reissue: () => { S.me.sec = Math.random().toString(36).slice(2); toast('New passport issued. Old codes no longer work.'); },
  void: v => { const [a, b] = v.split('|'); S.voids[a + b] ? delete S.voids[a + b] : S.voids[a + b] = 1; }, okflag: v => S.ok[v] = 1,
  tier: v => U.tier = v,
  drawone: () => { const m = U.pool.length, lim = Math.floor(4294967296 / m) * m, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= lim); const x = all().find(p => p.id === U.pool[a[0] % m]); S.wins.unshift({ id: x.id, name: x.name, of: m, n: S.rules[U.tier] }); },
  unwin: v => S.wins.splice(+v, 1),
  csv: () => { const s = 'passport,name,employer,attractions,neighbourhood_stamps,hotels,total,qualified\n' + all().map(x => { const c = tally(x); return [x.id, x.name, x.emp, c.A, c.HD, c.H, c.total, c.q ? 'yes' : 'no'].join(','); }).join('\n'); navigator.clipboard.writeText(s).then(() => toast('CSV copied'), () => toast('Copying is blocked in this browser')); return 1; },
  reset: () => { if (!U.rs) { U.rs = 1; return; } const o = U.role; S = fresh(); clearDesk(); Object.assign(U, { rs: 0, over: null, tab: 'home', wrong: {}, desk: 'cap', hint: 1, role: o }); toast('Demo reset'); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (X[b.dataset.a](b.dataset.v) === 1 && ['zoom', 'csv'].includes(b.dataset.a)) return; save(); render(); });
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'cf') { const c = $('#code').value.replace(/\D/g, ''); if (c === code() || c === codeAt(win() - 1)) { clearDesk(); U.scan = 1; } else { U.code = c; U.err = c.length < 6 ? 'Enter all six digits.' : 'That code has expired or was already used. Ask for the current one.'; } rS(); }
  if (e.target.id === 'nf') { notice($('#nh').value.trim(), $('#nb').value.trim()); $('#nh').value = $('#nb').value = ''; save(); toast('Notice sent to the participant app'); }
});
const typed = e => { if (e.isComposing) return; if (e.target.id === 'q') { U.q = e.target.value; rP(); } if (e.target.id === 'oq') { U.oq = e.target.value; rO(); } if (e.target.id === 'code') U.code = e.target.value; };
document.addEventListener('input', typed); document.addEventListener('compositionend', typed);
document.addEventListener('change', e => {
  const t = e.target, c = t.dataset.c; if (!c) return;
  if (c === 'desk') { clearDesk(); U.desk = t.value; } if (c === 'chk') U.chk[t.value] = t.checked;
  if (c === 'pfrom') { S.plan.from = t.value; makePlan(); } if (c === 'phrs') { S.plan.hrs = +t.value; makePlan(); }
  if (c === 'rule') { const k = t.dataset.k; if (t.type === 'date') { if (t.value) S.rules[k] = t.value; } else S.rules[k] = Math.max(k === 'rot' ? 10 : 0, Math.min(k === 'rot' ? 300 : 99, Math.round(+t.value) || 0)); }
  save(); render();
});
addEventListener('hashchange', () => { const r = location.hash.slice(1); if (['participant', 'partner', 'organizer'].includes(r)) { U.role = r; render(); } });
const boot = d => { if (d?.U) U = Object.assign(U, d.U); const r = location.hash.slice(1); if (['participant', 'partner', 'organizer'].includes(r)) U.role = r; render(); };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
