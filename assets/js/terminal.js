// WRLD terminal: the live Earth in space with the world's markets round it. Prices from Jupiter, charts from
// GeckoTerminal, exchange sessions and the sun worked out in your browser, swaps built by Jupiter and signed in
// your own wallet. The gate (Connect, Enter) opens it once per visit.
import { createGlobe } from './globe.js?v=7';

const { W, MKTS, feed, wallet, api, esc } = WRLD;
const $ = id => document.getElementById(id);
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mob = () => innerWidth < 900;
const SOL = 'So11111111111111111111111111111111111111112';
const USDC = { sym: 'USDC', dec: 6, mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' };
const BY = Object.fromEntries(MKTS.map(m => [m.mint, m]));
const SYM = Object.assign({ [USDC.mint]: 'USDC' }, Object.fromEntries(MKTS.map(m => [m.mint, m.sym])));
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
let inside = root.classList.contains('inside');
let sel = BY[ls('wrld:sel')] ? ls('wrld:sel') : MKTS[0].mint;
let side = 'buy', cat = 'All';
const data = {};

// ---------- the Earth, with every exchange tagged on it ----------
const tags = W.EX.map(e => {
  const el = document.createElement('div'); el.className = 'tg';
  el.innerHTML = `<span><i></i>${esc(e.city)}<em></em></span>`; $('t-tags').appendChild(el);
  return { lat: e.lat, lon: e.lon, el, e, em: el.querySelector('em') };
});
let region = null;
function measure() {
  if (mob()) { region = { x0: 6, x1: innerWidth - 6, y0: 64, y1: innerHeight * .42 }; return; }
  const a = document.querySelector('.t-watch').getBoundingClientRect(), b = document.querySelector('.t-right').getBoundingClientRect();
  const h = $('m-head').getBoundingClientRect(), s = document.querySelector('.t-sess').getBoundingClientRect();
  region = { x0: a.right + 10, x1: b.left - 10, y0: h.bottom + 4, y1: s.top - 6 };
}
const canvas = $('space');
let g = null;
try {
  g = createGlobe(canvas, {
    mode: inside ? 'live' : 'hero', startShot: 'gate', exchanges: W.EX, isOpen: e => W.state(e).open, sunNow: () => W.sun(), noDrag: true, labels: tags,
    labelFilter: (x, y) => inside && !!region && x > region.x0 && x < region.x1 - 128 && y > region.y0 && y < region.y1 && !(mob() && scrollY > 30),
    onReady: () => canvas.classList.add('ready'),
  });
} catch (e) { canvas.classList.add('ready'); }
setTimeout(() => canvas.classList.add('ready'), 7000);
const homeOf = m => m && m.home ? W.BYK[m.home] : null;
function point(e) {
  if (g && e) { g.focus(e.lat, e.lon); g.highlight(e.k); }
  else if (g) g.highlight(null);
  tags.forEach(t => t.el.classList.toggle('cur', !!e && t.e.k === e.k));
  document.querySelectorAll('.s-c').forEach(c => c.classList.toggle('cur', !!e && c.dataset.k === e.k));
}

// ---------- the gate ----------
const gate = $('gate'), term = $('term');
function enter() {
  if (inside) return;
  inside = true; root.classList.add('inside');
  try { sessionStorage.setItem('wrld:in', '1'); } catch (e) {}
  gate.classList.add('out');
  if (g) { g.shot('term', reduced ? 0 : 2600); g.toLive(reduced ? 1 : 2600); }
  setTimeout(() => gate.remove(), 900);
  setTimeout(() => { term.classList.add('in'); requestAnimationFrame(measure); }, reduced ? 0 : 650);
  setTimeout(() => { point(homeOf(BY[sel])); g && g.drift(1.1); measure(); }, reduced ? 50 : 2700);
}
if (inside) {
  gate.remove(); term.classList.add('in');
  if (g) { g.shot('term', 0); g.drift(1.1); }
  requestAnimationFrame(() => { measure(); point(homeOf(BY[sel])); });
} else {
  $('g-enter').addEventListener('click', enter);
  addEventListener('keydown', e => { if (!inside && e.key === 'Enter' && !document.querySelector('.wmodal.on')) { e.preventDefault(); enter(); } });
}
addEventListener('resize', () => requestAnimationFrame(() => { measure(); drawChart(); }));

// ---------- watchlist ----------
const CATS = ['All', ...new Set(MKTS.map(m => m.cat))];
$('w-cats').innerHTML = CATS.map(c => `<button type="button" data-c="${c}"${c === cat ? ' class="on"' : ''}>${c}</button>`).join('');
$('w-cats').addEventListener('click', e => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  cat = b.dataset.c; [...$('w-cats').children].forEach(x => x.classList.toggle('on', x === b)); drawWatch(true);
});
function drawWatch(rebuild) {
  const list = MKTS.filter(m => cat === 'All' || m.cat === cat), box = $('w-list');
  if (rebuild || box.childElementCount !== list.length) {
    box.innerHTML = list.map(m => `<button type="button" class="w-row" data-m="${m.mint}"><img alt="" width="26" height="26"><span class="w-s"><b>${esc(m.sym)}</b><small>${esc(m.name)}</small></span><span class="w-h mono"></span><span class="w-p mono"><span class="v">—</span><small>—</small></span></button>`).join('');
  }
  const now = Date.now();
  [...box.children].forEach(r => {
    const m = BY[r.dataset.m], d = data[m.mint], e = homeOf(m);
    r.classList.toggle('sel', m.mint === sel);
    const img = r.querySelector('img'); if (d && d.icon && img.getAttribute('src') !== d.icon) img.src = d.icon;
    const h = r.querySelector('.w-h');
    if (e) { const s = W.state(e, now); h.innerHTML = `<i class="${s.open ? 'on' : ''}"></i>${e.k}`; h.title = `${e.name}: ${s.open ? 'open' : 'closed'} now`; }
    else h.innerHTML = '<i class="on"></i>24/7';
    const v = r.querySelector('.v'), c = r.querySelector('.w-p small');
    if (d) {
      const txt = WRLD.px(d.price); if (v.textContent !== txt) v.textContent = txt;
      c.textContent = WRLD.pct(d.ch24); c.className = WRLD.cls(d.ch24);
      if (d.prev != null && d.prev !== d.price && !r._f) { r.classList.add(d.price > d.prev ? 'fu' : 'fd'); r._f = setTimeout(() => { r.classList.remove('fu', 'fd'); r._f = 0; }, 900); }
    }
  });
}
$('w-list').addEventListener('click', e => { const r = e.target.closest('[data-m]'); if (r) select(r.dataset.m); });

// ---------- the selected market ----------
let lastPx = null;
function drawHead() {
  const m = BY[sel], d = data[sel];
  $('m-sym').textContent = m.sym; $('m-cat').textContent = m.cat;
  $('m-name').textContent = (d && d.name) || m.name;
  const ic = $('m-ic'); if (d && d.icon) { if (ic.getAttribute('src') !== d.icon) ic.src = d.icon; ic.style.visibility = ''; } else ic.style.visibility = 'hidden';
  const el = $('m-px');
  if (d && d.price != null) { if (lastPx && lastPx.mint === sel && lastPx.v !== d.price && WRLD.roll) WRLD.roll(el, lastPx.v, d.price, WRLD.px); else el.textContent = WRLD.px(d.price); lastPx = { mint: sel, v: d.price }; }
  else el.textContent = '—';
  $('m-ch').innerHTML = d ? `<b class="${WRLD.cls(d.ch24)}">${WRLD.pct(d.ch24)}</b> 24h` : '—';
  $('m-liq').textContent = d && d.liq ? `Liquidity ${WRLD.usd(d.liq)}` : '';
  homeLine();
}
function homeLine() {
  const e = homeOf(BY[sel]), el = $('m-home');
  if (!e) { el.innerHTML = '<i class="hd on"></i>Crypto · trades 24/7 on Solana'; return; }
  const s = W.state(e), now = Date.now();
  el.innerHTML = s.open
    ? `<i class="hd on"></i>${e.k} open · ${esc(e.city)} ${W.hhmm(s.local)} · closes in ${W.dur(s.until - now)}`
    : `<i class="hd"></i>${e.k} ${s.lunch ? 'at lunch' : 'closed'} · ${esc(e.city)} ${W.hhmm(s.local)} · opens in ${W.dur(s.until - now)} · <b>trading on Solana now</b>`;
}
function select(mint) {
  if (!BY[mint]) return;
  sel = mint; ls('wrld:sel', mint); lastPx = null;
  drawWatch(); drawHead(); loadChart(); setPair(); if (inside) point(homeOf(BY[sel]));
}

// ---------- chart: real hourly closes from the market's most liquid pool ----------
const charts = {};
async function loadChart() {
  const m = BY[sel];
  $('c-h').textContent = `${m.sym} · 72h`; $('c-src').textContent = '';
  if (!charts[m.mint]) {
    $('c-msg').textContent = 'Loading…'; $('c-svg').innerHTML = '';
    try { charts[m.mint] = await api('/api/chart?mint=' + m.mint, 14000); }
    catch (e) { if (sel === m.mint) { $('c-msg').textContent = 'Chart unavailable right now'; } return; }
  }
  if (sel === m.mint) { $('c-msg').textContent = ''; drawChart(true); }
}
function drawChart(anim) {
  const c = charts[sel], svg = $('c-svg'), box = $('c-box'); if (!c) return;
  const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
  const pts = c.points.slice(), live = data[sel] && data[sel].price;
  if (live) pts.push([Date.now(), live]);
  const ys = pts.map(p => p[1]), x0 = pts[0][0], x1 = pts[pts.length - 1][0];
  let lo = Math.min(...ys), hi = Math.max(...ys); if (hi - lo < hi * 1e-6) { hi *= 1.001; lo *= .999; }
  const P = { l: 10, r: 62, t: 12, b: 12 };
  const X = t => P.l + (t - x0) / (x1 - x0 || 1) * (w - P.l - P.r), Y = v => P.t + (1 - (v - lo) / (hi - lo)) * (h - P.t - P.b);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
  const first = ys[0], lastV = ys[ys.length - 1], up = lastV >= first, col = up ? '#6ff0b5' : '#ff7d8a';
  const grid = [hi, (hi + lo) / 2, lo].map(v => `<line x1="${P.l}" x2="${w - P.r + 6}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="cg"/><text x="${w - P.r + 10}" y="${(Y(v) + 3.5).toFixed(1)}" class="ct">${WRLD.px(v)}</text>`).join('');
  const lx = X(x1), ly = Y(lastV);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = grid + `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round" class="cl${anim && !reduced ? ' draw' : ''}"/>` +
    `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.2" fill="${col}"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.2" fill="none" stroke="${col}" class="cp"/>`;
  const p = svg.querySelector('.cl.draw'); if (p) { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; requestAnimationFrame(() => { p.style.transition = 'stroke-dashoffset 1.3s cubic-bezier(.2,.7,.1,1)'; p.style.strokeDashoffset = 0; }); }
  const ch = (lastV / first - 1) * 100; $('c-src').innerHTML = `<b class="${up ? 'up' : 'down'}">${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%</b>`;
}

// ---------- trade ticket: live Jupiter quotes; the swap is built by Jupiter and signed in your wallet ----------
const pair = () => { const b = BY[sel], q = b.mint === SOL ? USDC : BY[SOL]; return side === 'buy' ? { pay: q, get: b } : { pay: b, get: q }; };
const amtIn = $('k-amt');
const fmtA = v => !isFinite(v) ? '—' : v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : v >= 1 ? v.toFixed(4) : v >= .0001 ? v.toFixed(6) : v.toPrecision(3);
const balOf = mint => { const h = wallet.holdings; if (!h || h.error) return null; return mint === SOL ? h.sol : (h.tokens && h.tokens[mint]) || 0; };
function setPair() {
  const p = pair();
  $('k-unit').textContent = p.pay.sym;
  document.querySelectorAll('.tk-side button').forEach(b => b.classList.toggle('on', b.dataset.side === side));
  const q = p.pay.mint === SOL ? ['0.1', '0.5', '1'] : p.pay.mint === USDC.mint ? ['10', '50', '100'] : [];
  const bal = balOf(p.pay.mint);
  $('k-q').innerHTML = q.map(v => `<button type="button" data-v="${v}">${v}</button>`).join('') + (bal ? `<button type="button" data-v="half">Half</button><button type="button" data-v="max">Max</button>` : '');
  goLabel(); requote();
}
function goLabel() { const m = BY[sel]; $('k-go').textContent = !wallet.address ? 'Connect wallet' : (side === 'buy' ? 'Buy ' : 'Sell ') + m.sym; $('k-go').classList.toggle('sell', side === 'sell' && !!wallet.address); }
document.querySelector('.tk-side').addEventListener('click', e => { const b = e.target.closest('[data-side]'); if (!b || b.dataset.side === side) return; side = b.dataset.side; if (side === 'sell') amtIn.value = ''; else amtIn.value = '1'; setPair(); });
$('k-q').addEventListener('click', e => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  const p = pair(), bal = balOf(p.pay.mint) || 0, v = b.dataset.v;
  amtIn.value = v === 'max' ? String(+Math.max(0, p.pay.mint === SOL ? bal - .02 : bal).toFixed(6)) : v === 'half' ? String(+(bal / 2).toFixed(6)) : v;
  requote();
});
amtIn.addEventListener('input', () => { amtIn.value = amtIn.value.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'); requote(); });
let qT = 0, qSeq = 0;
const rows = (o, mi, im, ro) => { $('k-out').textContent = o; $('k-min').textContent = mi; $('k-imp').textContent = im; $('k-route').textContent = ro; };
function requote() { clearTimeout(qT); qT = setTimeout(quote, 360); }
function rawAmt(p) { const a = parseFloat(amtIn.value); return a > 0 ? Math.round(a * Math.pow(10, p.pay.dec)) : 0; }
async function quote() {
  const p = pair(), raw = rawAmt(p), seq = ++qSeq;
  if (!(raw >= 1)) { rows('—', '—', '—', '—'); $('k-st').textContent = ''; return; }
  $('k-st').textContent = 'Quoting…';
  try {
    const j = await api(`/api/quote?in=${p.pay.mint}&out=${p.get.mint}&amount=${raw}`, 12000);
    if (seq !== qSeq) return;
    const k = Math.pow(10, p.get.dec);
    const route = (j.hops || []).length ? [SYM[j.hops[0].in] || j.hops[0].in.slice(0, 4), ...j.hops.map(h => SYM[h.out] || h.out.slice(0, 4))].filter((s, i, a) => s !== a[i - 1]).join(' → ') : '—';
    rows(`${fmtA(+j.outAmount / k)} ${p.get.sym}`, `${fmtA(+j.minOut / k)} ${p.get.sym}`, `${(j.priceImpactPct * 100).toFixed(2)}%`, route);
    $('k-st').textContent = 'Live · Jupiter';
  } catch (e) { if (seq !== qSeq) return; rows('No route', '—', '—', '—'); $('k-st').textContent = 'Quote unavailable'; }
}
setInterval(() => { if (inside && !document.hidden) quote(); }, 25000);
const say = h => { $('k-msg').innerHTML = h; };
$('k-go').addEventListener('click', async () => {
  if (!wallet.address) return wallet.open();
  const p = pair(), raw = rawAmt(p), b = $('k-go');
  if (!(raw >= 1)) return say('Enter an amount.');
  b.disabled = true; say('Building the swap…');
  try {
    const j = await api(`/api/swap?in=${p.pay.mint}&out=${p.get.mint}&amount=${raw}&user=${wallet.address}`, 20000);
    say('Confirm in your wallet…');
    const sig = await wallet.signAndSend(j.tx);
    say(`Sent · <a href="https://solscan.io/tx/${esc(sig)}" target="_blank" rel="noopener">${esc(sig.slice(0, 6))}…${esc(sig.slice(-4))} ↗</a>`);
    setTimeout(() => wallet.refresh(true), 5000); setTimeout(() => wallet.refresh(true), 15000);
  } catch (e) {
    const m = String((e && e.message) || e);
    say(/reject|cancel|denied|declined/i.test(m) ? 'Cancelled in your wallet.' : esc(m.slice(0, 140)));
  } finally { b.disabled = false; }
});

// ---------- wallet panel ----------
function drawWallet() {
  const box = $('wl'), a = wallet.address;
  goLabel();
  if (!a) { $('wl-st').textContent = ''; box.innerHTML = '<div class="wl-empty"><button type="button" class="btn sec" data-wallet>Connect</button><span class="mono">Phantom · Solflare · Backpack</span></div>'; return; }
  const h = wallet.holdings, px = WRLD.lastPrices || {};
  $('wl-st').innerHTML = `<i class="hd on"></i>${esc(wallet.name || '')}`;
  let body = `<div class="wl-a mono"><code>${esc(wallet.short(a))}</code><a href="https://solscan.io/account/${esc(a)}" target="_blank" rel="noopener">Solscan ↗</a></div>`;
  if (!h) body += '<p class="wl-m mono">Reading the chain…</p>';
  else if (h.error) body += '<p class="wl-m mono">Balances unavailable right now.</p>';
  else {
    const list = [['SOL', h.sol, (px[SOL] || 0) * h.sol, SOL]];
    MKTS.forEach(m => { if (m.mint !== SOL && h.tokens && h.tokens[m.mint]) list.push([m.sym, h.tokens[m.mint], (px[m.mint] || 0) * h.tokens[m.mint], m.mint]); });
    if (h.tokens && h.tokens[USDC.mint]) list.push(['USDC', h.tokens[USDC.mint], h.tokens[USDC.mint], USDC.mint]);
    const tot = list.reduce((s, r) => s + (r[2] || 0), 0);
    body += `<div class="wl-tot"><span class="mono">Value</span><b>${tot ? '$' + tot.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—'}</b></div>` +
      `<div class="wl-list">${list.map(r => `<button type="button" class="wl-r mono" data-m="${r[3]}"><b>${esc(r[0])}</b><span>${fmtA(r[1])}</span><em>${r[2] ? '$' + r[2].toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—'}</em></button>`).join('')}</div>`;
  }
  box.innerHTML = body;
}
$('wl').addEventListener('click', e => { const r = e.target.closest('.wl-r'); if (r && BY[r.dataset.m]) select(r.dataset.m); });
wallet.on(() => { drawWallet(); setPair(); });
setInterval(() => { if (wallet.address && !document.hidden) wallet.refresh(); }, 30000);

// ---------- world sessions ----------
$('s-grid').innerHTML = W.EX.map(e => `<button type="button" class="s-c" data-k="${e.k}"><b><i></i>${e.k}</b><span class="t">--:--</span><small>—</small></button>`).join('');
$('s-grid').addEventListener('click', e => { const c = e.target.closest('[data-k]'); if (c) point(W.BYK[c.dataset.k]); });
function drawSess() {
  const now = Date.now(); let open = 0;
  document.querySelectorAll('.s-c').forEach(c => {
    const e = W.BYK[c.dataset.k], s = W.state(e, now); if (s.open) open++;
    c.classList.toggle('open', s.open);
    c.querySelector('.t').textContent = W.hhmm(s.local);
    c.querySelector('small').textContent = s.open ? 'closes ' + W.dur(s.until - now) : (s.lunch ? 'lunch · ' : '') + 'opens ' + W.dur(s.until - now);
    c.title = `${e.name}, ${e.city}`;
  });
  $('s-st').textContent = `${open} of 12 open`;
  tags.forEach(t => { const s = W.state(t.e, now); t.em.textContent = W.hhmm(s.local); t.el.classList.toggle('open', s.open); });
}

// ---------- Solana, live ----------
let net = null;
async function pullNet() {
  try { const j = await api('/api/solana'); j.t = Date.now(); net = j; $('n-tps').textContent = Math.round(j.tps).toLocaleString('en-US'); $('n-ep').textContent = `${j.epoch} · ${Math.floor(j.epochPct)}%`; }
  catch (e) { if (!net) { $('n-tps').textContent = '—'; $('n-ep').textContent = '—'; } }
}
pullNet(); setInterval(() => { if (!document.hidden) pullNet(); }, 20000);
setInterval(() => { if (net) $('n-slot').textContent = Math.floor(net.slot + (Date.now() - net.t) / 400).toLocaleString('en-US'); }, 400);

// ---------- the clock, and the feed that drives the rest ----------
const tick = () => { $('t-clock').textContent = new Date().toISOString().slice(11, 19) + ' UTC'; drawSess(); homeLine(); };
tick(); setInterval(tick, 1000);
feed.on((last, err) => {
  if (last) { last.markets.forEach(m => { data[m.mint] = m; }); $('w-st').innerHTML = `<i class="hd on"></i>${last.markets.length} live`; }
  else if (err) $('w-st').textContent = 'Offline';
  drawWatch(); drawHead(); drawWallet();
  if (charts[sel]) drawChart();
});
drawWatch(true); drawHead(); setPair(); loadChart(); drawWallet();
