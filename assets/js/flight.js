// WRLD flight: scrolling follows the opening bell round the world. The live Earth (lit by where the sun really is
// right now) flies Sydney → Tokyo → Hong Kong → Mumbai → London → New York and back out over the Pacific, a gold
// path drawing behind it. Every number on the card is worked out live in the browser: local time, session, next bell.
import { createGlobe } from './globe.js?v=6';

const D = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const v3 = (lat, lon) => [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)];
const ang = (a, b) => { const A = v3(a.lat, a.lon), B = v3(b.lat, b.lon); return Math.acos(clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1)); };
// along the great circle from a to b; the longitude stays continuous with a's (no jumps at the date line)
function slerp(a, b, t) {
  const A = v3(a.lat, a.lon), B = v3(b.lat, b.lon), om = ang(a, b);
  if (om < 1e-6) return { lat: a.lat, lon: a.lon };
  const s = Math.sin(om), k1 = Math.sin((1 - t) * om) / s, k2 = Math.sin(t * om) / s;
  const v = A.map((x, i) => x * k1 + B[i] * k2);
  const lat = Math.asin(clamp(v[2], -1, 1)) / D, raw = Math.atan2(v[1], v[0]) / D;
  return { lat, lon: a.lon + ((((raw - a.lon) % 360) + 540) % 360 - 180) };
}

export function initFlight() {
  const sec = document.getElementById('flight'); if (!sec || !window.WRLD) return;
  const { W } = WRLD;
  const KEYS = ['ASX', 'TSE', 'HKEX', 'NSE', 'LSE', 'NYSE'];
  const CODE = { ASX: 'SYD', TSE: 'TYO', HKEX: 'HKG', NSE: 'BOM', LSE: 'LDN', NYSE: 'NYC' };
  const S = KEYS.map(k => W.BYK[k]), N = S.length;
  const $ = id => document.getElementById(id);
  const canvas = sec.querySelector('canvas'), tagsEl = $('fl-tags'), rail = $('fl-rail'), card = $('fl-card'), code = $('fl-code');
  const mob = () => innerWidth < 820;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the view keyframes: each stop, then 55% of the way from New York back to Sydney, zoomed out
  const V = [];
  S.forEach((e, i) => { const p = { lat: e.lat, lon: e.lon }; if (i) p.lon = V[i - 1].lon + ((((e.lon - V[i - 1].lon) % 360) + 540) % 360 - 180); V.push(p); });
  const back = slerp(V[N - 1], { lat: S[0].lat, lon: S[0].lon }, .55); V.push(back);
  const legA = V.slice(0, -1).map((p, i) => ang(p, V[i + 1]));

  // labels for all twelve exchanges
  const tags = W.EX.map(e => {
    const el = document.createElement('div'); el.className = 'tg';
    el.innerHTML = `<span><i></i>${e.city}<em></em></span>`; tagsEl.appendChild(el);
    return { lat: e.lat, lon: e.lon, el, e, em: el.querySelector('em') };
  });
  let g;
  try {
    g = createGlobe(canvas, {
      mode: 'live', noDrag: true, exchanges: W.EX, isOpen: e => W.state(e).open, sunNow: () => W.sun(), hiLights: !mob(),
      lat0: V[0].lat, lon0: V[0].lon, labels: tags,
      labelFilter: (x, y, w, h) => mob() ? (y > h * .17 && y < h * .56 && x < w - 112) : (x > w * .43 && x < w - 170 && y > 96 && y < h - 104),
    });
  } catch (e) { sec.classList.add('nogl'); }
  if (g) g.path([...S.map(e => ({ lat: e.lat, lon: e.lon })), { lat: S[0].lat, lon: S[0].lon }]);

  // the rail: one stop per exchange, then round again
  const items = [...KEYS.map(k => CODE[k]), '↻'];
  rail.innerHTML = items.map((c, i) => `<li><button type="button" data-i="${i}" aria-label="${i < N ? S[i].city : 'Round again'}"><b>${c}</b></button></li>`).join('') + '<li class="bar" aria-hidden="true"><i id="fl-bar"></i></li>';
  const bar = $('fl-bar'), btns = [...rail.querySelectorAll('button')];
  const total = () => Math.max(1, sec.offsetHeight - innerHeight);
  btns.forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.i; const top = sec.getBoundingClientRect().top + scrollY + (i === N ? 1 : i / N + .02) * total();
    scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  }));

  // the card
  const utc = (e, now) => {
    const p = W.parts(e.tz, now), off = Math.round((Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) - Math.floor(now / 60000) * 60000) / 60000);
    const h = Math.floor(Math.abs(off) / 60), m = Math.abs(off) % 60;
    return `UTC${off < 0 ? '−' : '+'}${h}${m ? ':' + String(m).padStart(2, '0') : ''}`;
  };
  const light = e => { const el = Math.asin(clamp(W.daylight(e), -1, 1)) / D; return el > 0 ? 'Daylight' : el > -6 ? 'Twilight' : 'Night'; };
  const mm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  let active = -1;
  function fill() {
    const now = Date.now();
    if (active < N) {
      const e = S[active], s = W.state(e, now), p = s.local;
      $('fl-time').innerHTML = `${W.hhmm(p)}<small>:${String(p.s).padStart(2, '0')}</small>`;
      const st = $('fl-st'); st.textContent = s.open ? 'Open' : s.lunch ? 'Lunch break' : 'Closed'; st.className = 'fl-st ' + (s.open ? 'on' : 'off');
      $('fl-next').textContent = s.open ? `Closes in ${W.dur(s.until - now)}` : `Opens in ${W.dur(s.until - now)}`;
      $('fl-sun').textContent = light(e); $('fl-utc').textContent = utc(e, now);
    } else {
      const open = W.EX.filter(e => W.state(e, now).open).length, syd = W.state(S[0], now);
      $('fl-open').textContent = `${open} of 12`;
      $('fl-again').textContent = syd.open ? 'Sydney is trading right now.' : `Sydney's bell rings again in ${W.dur(syd.until - now)}.`;
    }
  }
  function tagTimes() {
    const now = Date.now();
    tags.forEach(t => { const s = W.state(t.e, now); t.em.textContent = W.hhmm(s.local); t.el.classList.toggle('open', s.open); });
  }
  function scramble(el, text) {
    if (reduced) { el.textContent = text; return; }
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', t0 = performance.now(), ms = 460;
    clearInterval(el._sc);
    const step = () => {
      const k = (performance.now() - t0) / ms;
      if (k >= 1) { clearInterval(el._sc); el.textContent = text; return; }
      el.textContent = text.split('').map((c, i) => c === ' ' || i < k * text.length ? c : A[(Math.random() * A.length) | 0]).join('');
    };
    el._sc = setInterval(step, 30); step();
  }
  function setActive(i) {
    const first = active === -1; active = i;
    btns.forEach((b, j) => { b.classList.toggle('on', j === i); b.classList.toggle('done', j < i); });
    card.classList.add('swap');
    clearTimeout(card._t);
    card._t = setTimeout(() => {
      sec.classList.toggle('end', i === N);
      if (i < N) {
        const e = S[i];
        $('fl-k').textContent = `${String(i + 1).padStart(2, '0')} / 06 · ${e.k} · ${e.name}`;
        scramble($('fl-city'), e.city);
        $('fl-bell').textContent = `Opening bell ${mm(e.S[0][0])} local`;
        code.textContent = CODE[e.k];
      } else code.textContent = '24/7';
      fill(); card.classList.remove('swap');
    }, first ? 0 : 170);
    g && g.highlight(i < N ? S[i].k : 'ASX');
    tags.forEach(t => t.el.classList.toggle('cur', i < N && t.e.k === S[i].k));
  }

  // scroll → position along the route, eased so wheel steps glide
  let xt = 0, xc = -1, inView = false, looping = false;
  function target() { const r = sec.getBoundingClientRect(); return clamp(-r.top / total(), 0, 1) * N; }
  function render(x) {
    const i = Math.min(N - 1, Math.floor(x)), fr = x - i;
    const f = ease(sstep(.26, .9, fr));
    const p = slerp(V[i], V[i + 1], f), m = mob();
    const Rs = m ? .46 : .82, Rf = m ? .26 : .37;
    const R = i < N - 1 ? Rs * (1 - (.16 + .4 * Math.min(1, legA[i] / (Math.PI / 2.4))) * Math.sin(Math.PI * f)) : Rs + (Rf - Rs) * f;
    if (g) { g.view(p.lat, p.lon, 1); g.frame(m ? { cx: .5, cy: .38, R } : { cx: .64, cy: .5, R }); g.progress(i + f); }
    const act = x >= N - .001 ? N : fr < .6 ? i : i + 1;
    if (act !== active) setActive(act);
    bar.style.transform = `scaleX(${(x / N).toFixed(4)})`;
    sec.style.setProperty('--fp', (x / N).toFixed(4));
  }
  function loop() {
    xt = target();
    xc = xc < 0 || reduced ? xt : xc + (xt - xc) * .12;
    if (Math.abs(xt - xc) < 1e-4) xc = xt;
    render(xc);
    if (inView) requestAnimationFrame(loop); else looping = false;
  }
  new IntersectionObserver(es => {
    inView = es[0].isIntersecting;
    if (inView && !looping) { looping = true; requestAnimationFrame(loop); }
  }, { rootMargin: '300px 0px' }).observe(sec);
  render(0); tagTimes();
  setInterval(() => { if (inView) { fill(); tagTimes(); } }, 1000);
  addEventListener('resize', () => render(xc < 0 ? 0 : xc));
}
