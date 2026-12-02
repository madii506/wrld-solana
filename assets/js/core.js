// WRLD core: config, the world's exchange hours, the sun, formatting, nav, reveals, decoding headings, live data.
window.WRLD = window.WRLD || {};
const CONFIG = Object.assign({
  ca: '',            // $WRLD contract address: the CA pill, Buy and Chart render only once this is set
  x: '',             // X profile URL: the X button renders only once this is set
}, window.WRLD_CONFIG || {});
WRLD.CONFIG = CONFIG;

// ---------- the world's exchanges: regular weekday sessions in local time (minutes), holidays not included ----------
const EX = [
  { k: 'NYSE', city: 'New York', name: 'NYSE · Nasdaq', lat: 40.71, lon: -74.01, tz: 'America/New_York', S: [[570, 960]] },
  { k: 'TSX', city: 'Toronto', name: 'Toronto Stock Exchange', lat: 43.65, lon: -79.38, tz: 'America/Toronto', S: [[570, 960]] },
  { k: 'B3', city: 'São Paulo', name: 'B3', lat: -23.55, lon: -46.63, tz: 'America/Sao_Paulo', S: [[600, 1015]] },
  { k: 'LSE', city: 'London', name: 'London Stock Exchange', lat: 51.51, lon: -0.09, tz: 'Europe/London', S: [[480, 990]] },
  { k: 'XETRA', city: 'Frankfurt', name: 'Xetra', lat: 50.11, lon: 8.68, tz: 'Europe/Berlin', S: [[540, 1050]] },
  { k: 'JSE', city: 'Johannesburg', name: 'Johannesburg SE', lat: -26.2, lon: 28.05, tz: 'Africa/Johannesburg', S: [[540, 1020]] },
  { k: 'NSE', city: 'Mumbai', name: 'National Stock Exchange', lat: 19.08, lon: 72.88, tz: 'Asia/Kolkata', S: [[555, 930]] },
  { k: 'SSE', city: 'Shanghai', name: 'Shanghai Stock Exchange', lat: 31.23, lon: 121.47, tz: 'Asia/Shanghai', S: [[570, 690], [780, 900]] },
  { k: 'HKEX', city: 'Hong Kong', name: 'Hong Kong Exchanges', lat: 22.28, lon: 114.16, tz: 'Asia/Hong_Kong', S: [[570, 720], [780, 960]] },
  { k: 'KRX', city: 'Seoul', name: 'Korea Exchange', lat: 37.57, lon: 126.98, tz: 'Asia/Seoul', S: [[540, 930]] },
  { k: 'TSE', city: 'Tokyo', name: 'Tokyo Stock Exchange', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo', S: [[540, 690], [750, 930]] },
  { k: 'ASX', city: 'Sydney', name: 'Australian Securities Exchange', lat: -33.87, lon: 151.21, tz: 'Australia/Sydney', S: [[600, 960]] }];
const BYK = Object.fromEntries(EX.map(e => [e.k, e]));
const rad = Math.PI / 180;
const vec = (lat, lon) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
EX.forEach(e => { e.v = vec(e.lat, e.lon); });
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], FMT = {};
function parts(tz, t) {
  const f = FMT[tz] || (FMT[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' }));
  const p = {}; f.formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; });
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second, wd: WD.indexOf(p.weekday) };
}
const off = (tz, t) => { const p = parts(tz, t); return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(t / 1000) * 1000; };
function wall(tz, y, mo, d, min) { const g = Date.UTC(y, mo - 1, d, 0, min); let t = g - off(tz, g); const o2 = off(tz, t); if (g - o2 !== t) t = g - o2; return t; }
function sessions(e, now = Date.now(), back = 6, fwd = 6) {
  const p = parts(e.tz, now), out = [];
  for (let k = -back; k <= fwd; k++) {
    const dt = new Date(Date.UTC(p.y, p.mo - 1, p.d + k)), wd = dt.getUTCDay(); if (wd === 0 || wd === 6) continue;
    const y = dt.getUTCFullYear(), mo = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    e.S.forEach(([a, b], i) => out.push({ a: wall(e.tz, y, mo, d, a), b: wall(e.tz, y, mo, d, b), last: i === e.S.length - 1, first: i === 0 }));
  }
  return out.sort((x, y) => x.a - y.a);
}
function state(e, now = Date.now()) {
  const ss = sessions(e, now); let cur = null, next = null, prev = null;
  for (const s of ss) { if (s.a <= now && now < s.b) cur = s; if (s.a > now && !next) next = s; if (s.b <= now) prev = s; }
  const lt = parts(e.tz, now);
  if (cur) return { open: true, lunch: false, from: cur.a, until: cur.b, local: lt, cur };
  const lunch = !!(prev && !prev.last && next && next.a - prev.b < 4 * 3600e3 && parts(e.tz, prev.b).d === lt.d);
  return { open: false, lunch, from: prev ? prev.b : null, until: next ? next.a : null, local: lt, next };
}
const hhmm = p => String(p.h).padStart(2, '0') + ':' + String(p.mi).padStart(2, '0');
function dur(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  const m = Math.max(0, Math.round(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${String(mi).padStart(2, '0')}m` : `${mi}m`;
}
// the point on Earth where the sun is overhead right now
function sun(now = Date.now()) {
  const d = new Date(now), y0 = Date.UTC(d.getUTCFullYear(), 0, 0), doy = (now - y0) / 864e5;
  const decl = -23.44 * Math.cos(2 * Math.PI / 365 * (doy + 10)), B = 2 * Math.PI * (doy - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const h = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600; let lon = -15 * (h - 12) - eot / 4; lon = ((lon + 540) % 360) - 180;
  return { lat: decl, lon, v: vec(decl, lon) };
}
const daylight = (e, s = sun()) => e.v[0] * s.v[0] + e.v[1] * s.v[1] + e.v[2] * s.v[2];
WRLD.W = { EX, BYK, vec, parts, sessions, state, hhmm, dur, sun, daylight, rad };

// ---------- the markets WRLD lists: the world's assets as Solana tokens ----------
WRLD.MKTS = [
  { sym: 'NVDAx', dec: 8, name: 'NVIDIA', cat: 'Stocks', home: 'NYSE', mint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh' },
  { sym: 'AAPLx', dec: 8, name: 'Apple', cat: 'Stocks', home: 'NYSE', mint: 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp' },
  { sym: 'TSLAx', dec: 8, name: 'Tesla', cat: 'Stocks', home: 'NYSE', mint: 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB' },
  { sym: 'MSFTx', dec: 8, name: 'Microsoft', cat: 'Stocks', home: 'NYSE', mint: 'XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX' },
  { sym: 'GOOGLx', dec: 8, name: 'Alphabet', cat: 'Stocks', home: 'NYSE', mint: 'XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN' },
  { sym: 'AMZNx', dec: 8, name: 'Amazon', cat: 'Stocks', home: 'NYSE', mint: 'Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg' },
  { sym: 'METAx', dec: 8, name: 'Meta', cat: 'Stocks', home: 'NYSE', mint: 'Xsa62P5mvPszXL1krVUnU5ar38bBSVcWAB6fmPCo5Zu' },
  { sym: 'COINx', dec: 8, name: 'Coinbase', cat: 'Stocks', home: 'NYSE', mint: 'Xs7ZdzSHLU9ftNJsii5fCeJhoRWSC32SQGzGQtePxNu' },
  { sym: 'SPYx', dec: 8, name: 'S&P 500', cat: 'Indexes', home: 'NYSE', mint: 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W' },
  { sym: 'QQQx', dec: 8, name: 'Nasdaq-100', cat: 'Indexes', home: 'NYSE', mint: 'Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ' },
  { sym: 'GLDx', dec: 8, name: 'Gold ETF', cat: 'Metals', home: 'NYSE', mint: 'Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re' },
  { sym: 'XAUt0', dec: 6, name: 'Tether Gold', cat: 'Metals', home: 'LSE', mint: 'AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P' },
  { sym: 'SLVx', dec: 8, name: 'Silver ETF', cat: 'Metals', home: 'NYSE', mint: 'XsxAd6okt8y1RRK6gNg7iJaqiWNiq5Md5EDf3ZrF2dm' },
  { sym: 'EURC', dec: 6, name: 'Euro', cat: 'FX', home: 'LSE', mint: 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr' },
  { sym: 'SOL', dec: 9, name: 'Solana', cat: 'Crypto', home: null, mint: 'So11111111111111111111111111111111111111112' },
  { sym: 'cbBTC', dec: 8, name: 'Bitcoin', cat: 'Crypto', home: null, mint: 'cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij' },
  { sym: 'ETH', dec: 8, name: 'Ether', cat: 'Crypto', home: null, mint: '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs' }];
// one-click swap on Solana (routed across Solana's pools by Jupiter)
WRLD.swap = (mint, sell) => mint === 'So11111111111111111111111111111111111111112' ? 'https://jup.ag/swap/USDC-SOL' : sell ? `https://jup.ag/swap/${mint}-SOL` : `https://jup.ag/swap/SOL-${mint}`;

// ---------- formatting ----------
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function px(v) {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v), d = a >= 1000 ? 2 : a >= 1 ? 2 : a >= .01 ? 4 : 6;
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function usd(v) {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
  return '$' + v.toFixed(0);
}
const pct = v => v == null || !isFinite(v) ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
const cls = v => v == null || !isFinite(v) ? '' : v >= 0 ? 'up' : 'down';
Object.assign(WRLD, { $, $$, esc, px, usd, pct, cls });

// ---------- live data: our own /api, honest when it fails ----------
async function api(path, ms = 9000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(path, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
WRLD.api = api;
// one shared markets feed for every page: polled, with a short in-page history for sparklines (since you opened the page)
WRLD.feed = (() => {
  const subs = new Set(); let last = null, err = null, timer = null; const hist = {};
  async function pull() {
    try {
      const j = await api('/api/markets');
      if (!j || !Array.isArray(j.markets) || !j.markets.length) throw new Error('empty');
      const prev = last;
      j.markets.forEach(m => { (hist[m.mint] = hist[m.mint] || []).push(m.price); if (hist[m.mint].length > 60) hist[m.mint].shift(); m.prev = prev && (prev.markets.find(x => x.mint === m.mint) || {}).price; });
      last = j; err = null; WRLD.lastPrices = Object.fromEntries(j.markets.map(m => [m.mint, m.price]));
    } catch (e) { err = e; }
    subs.forEach(f => f(last, err, hist));
  }
  return {
    on(f) { subs.add(f); if (last || err) f(last, err, hist); if (!timer) { pull(); timer = setInterval(() => { if (!document.hidden) pull(); }, 20000); } },
    retry: pull, hist,
  };
})();

// ---------- nav: one source for every page; logo, six links, live clock, Trade button ----------
const PAGES = [['/app', 'Terminal'], ['/markets', 'Markets'], ['/sessions', 'Sessions'], ['/world', 'World'], ['/privacy', 'Privacy'], ['/docs', 'Docs']];
function navHTML(cur) {
  return `<a class="brand" href="/" aria-label="WRLD home"><img src="/fav-64.png" alt="" width="26" height="26"><span>WRLD</span></a>` +
    `<div class="links">${PAGES.map(([h, t]) => `<a href="${h}"${cur === h ? ' class="on"' : ''}>${t}</a>`).join('')}` +
    `<a class="m-only" href="/app">Open the terminal →</a></div>` +
    `<div class="right"><span class="clock"><span class="dotlive"></span><b>--:--:-- UTC</b></span>` +
    `<a class="x-btn" data-x target="_blank" rel="noopener" aria-label="WRLD on X">𝕏</a>` +
    `<button class="btn sec sm wbtn" type="button" data-wallet>Connect</button>` +
    `<a class="btn pri sm tbtn" href="/app">Trade <span class="arr">→</span></a></div>` +
    `<button class="menu" type="button" aria-label="Menu"><i></i><i></i><i></i></button>`;
}
function nav() {
  const n = $('.nav'); if (!n) return;
  n.innerHTML = navHTML(n.dataset.page || location.pathname.replace(/\.html$/, ''));
  const on = () => n.classList.toggle('solid', scrollY > 30 || n.dataset.solid === '1');
  on(); addEventListener('scroll', on, { passive: true });
  const m = $('.menu', n); if (m) m.addEventListener('click', () => n.classList.toggle('open'));
  $$('.links a', n).forEach(a => a.addEventListener('click', () => n.classList.remove('open')));
  const c = $('.clock b', n);
  if (c) { const tick = () => { const d = new Date(); c.textContent = d.toISOString().slice(11, 19) + ' UTC'; }; tick(); setInterval(tick, 1000); }
}
// ---------- reveal on scroll ----------
function reveals() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  $$('.rv, .tl').forEach(el => io.observe(el));
  setTimeout(() => $$('.rv').forEach(el => el.getBoundingClientRect().top < innerHeight && el.classList.add('vis')), 4000);
}
// ---------- headings decode in: letters roll through glyphs, then settle ----------
const GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/·+=-';
function decode(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const nodes = []; const walk = n => { n.childNodes.forEach(c => { if (c.nodeType === 3 && c.textContent.trim()) nodes.push({ n: c, t: c.textContent }); else if (c.nodeType === 1) walk(c); }); }; walk(el);
  const total = nodes.reduce((a, x) => a + x.t.length, 0); let f = 0; const F = 26;
  const step = () => {
    f++; let k = 0;
    nodes.forEach(x => { let s = ''; for (const ch of x.t) { const done = f / F > k / total * .85 + .15; s += ch === ' ' || done ? ch : GL[(Math.random() * GL.length) | 0]; k++; } x.n.textContent = s; });
    if (f < F) setTimeout(step, 34); else nodes.forEach(x => { x.n.textContent = x.t; });
  };
  step();
}
function decodes() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { decode(e.target); io.unobserve(e.target); } }), { threshold: .4 });
  $$('[data-decode]').forEach(el => io.observe(el));
}
// ---------- count-ups for real numbers only ----------
WRLD.countTo = (el, to, fmt, ms = 1400) => {
  const from = +(el.dataset.v || 0); el.dataset.v = to; const t0 = performance.now();
  const f = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f); setTimeout(() => { el.textContent = fmt(to); }, ms + 300);
};
// ---------- the CA pill, Buy, Chart and X: only once they exist ----------
function token() {
  $$('[data-ca-slot]').forEach(slot => {
    if (!CONFIG.ca) { slot.remove(); return; }
    const short = CONFIG.ca.slice(0, 5) + '…' + CONFIG.ca.slice(-5);
    slot.outerHTML = `<div class="ca"><span class="muted">CA</span><code>${esc(short)}</code><button type="button" data-copy>Copy</button>` +
      `<a href="https://jup.ag/swap/SOL-${esc(CONFIG.ca)}" target="_blank" rel="noopener">Buy</a>` +
      `<a href="https://dexscreener.com/solana/${esc(CONFIG.ca)}" target="_blank" rel="noopener">Chart</a></div>`;
  });
  $$('[data-x]').forEach(a => { if (CONFIG.x) a.href = CONFIG.x; else a.remove(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]'); if (!b || !CONFIG.ca) return;
    const done = () => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1400); };
    if (navigator.clipboard) navigator.clipboard.writeText(CONFIG.ca).then(done, done); else done();
  });
}
// ---------- the sun icon: small crisp rays, no glow ----------
WRLD.sunSVG = (on = 1) => `<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="${on > 0 ? 5.5 : 5}" fill="${on > 0 ? '#f2c879' : 'none'}" stroke="${on > 0 ? 'none' : '#85a9b3'}" stroke-width="1.4"/>` +
  (on > 0 ? Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, x1 = 15 + Math.cos(a) * 8.5, y1 = 15 + Math.sin(a) * 8.5, x2 = 15 + Math.cos(a) * 12, y2 = 15 + Math.sin(a) * 12; return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#f2c879" stroke-width="1.6" stroke-linecap="round"/>`; }).join('') : '') + '</svg>';

document.addEventListener('DOMContentLoaded', () => { nav(); reveals(); decodes(); token(); });

// ---------- page transitions: a panel wipes up on the way out and lifts on the way in ----------
(function () {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { root.classList.remove('wiping'); return; }
  const w = document.createElement('div'); w.className = 'wipe'; w.setAttribute('aria-hidden', 'true');
  w.innerHTML = '<div class="wp-in"><img src="/assets/img/logo-512.png" alt="" width="58" height="58"><span class="mono"></span></div>';
  document.body.appendChild(w);
  const label = w.querySelector('span');
  if (root.classList.contains('wiping')) {
    w.classList.add('cover'); root.classList.remove('wiping');
    requestAnimationFrame(() => requestAnimationFrame(() => { w.classList.add('lift'); setTimeout(() => w.classList.remove('cover', 'lift'), 950); }));
  }
  try { sessionStorage.removeItem('wrld:wipe'); } catch (e) {}
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]'); if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-nowipe')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || /\.(png|jpe?g|webp|zip|pdf|ico)$/i.test(u.pathname)) return;
    if (u.pathname.replace(/\/$/, '') === location.pathname.replace(/\/$/, '') && u.search === location.search) return;   // same page: hash links just scroll
    e.preventDefault();
    try { sessionStorage.setItem('wrld:wipe', '1'); } catch (err) {}
    label.textContent = (a.getAttribute('aria-label') || a.textContent || '').replace(/[→↗]/g, '').trim().slice(0, 30).toUpperCase();
    w.classList.remove('cover', 'lift'); w.classList.add('go');
    setTimeout(() => { location.href = u.href; }, 540);
  });
  addEventListener('pageshow', ev => { if (ev.persisted) { w.classList.remove('go', 'cover', 'lift'); root.classList.remove('wiping'); } });
})();
