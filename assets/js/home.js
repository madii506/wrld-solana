// WRLD home: live hero status, meteors, ticker, exchange clocks, the 24h line, the day/night map, the markets board,
// Solana's live numbers and the FAQ. Everything shown is measured or computed; a failed feed shows a dash.
(() => {
  const { $, $$, esc, px, usd, pct, cls, W, MKTS } = WRLD;
  const EXH = W.EX.filter(e => e.k !== 'TSX'); // eleven cities on the clocks; Toronto shares New York's hours

  // ---------------- hero status line ----------------
  function heroStatus() {
    const open = W.EX.filter(e => W.state(e).open);
    const o = $('#hs-open'), c = $('#hs-cities'); if (!o) return;
    o.textContent = `${open.length} of ${W.EX.length} exchanges open now`;
    c.innerHTML = open.length ? '· ' + open.map(e => `<b>${esc(e.city)}</b>`).join(', ') : '· every bell has rung, WRLD is still open';
    const r = $('#r-open'); if (r && !r.dataset.done) { r.dataset.done = 1; WRLD.countTo(r, open.length, v => Math.round(v)); } else if (r) r.textContent = open.length;
  }

  // ---------------- meteors in the hero sky (crisp streaks, no glow) ----------------
  function meteors() {
    const cv = $('.hero canvas.fx'); if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = cv.getContext('2d'); let list = [], next = performance.now() + 2500, on = true;
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener('resize', size);
    new IntersectionObserver(es => { on = es[0].isIntersecting; }).observe(cv);
    const f = now => {
      requestAnimationFrame(f); if (!on || document.hidden) return;
      const w = cv.clientWidth, h = cv.clientHeight; g.clearRect(0, 0, w, h);
      if (now > next) { next = now + 3800 + Math.random() * 5200; const a = (200 + Math.random() * 22) * Math.PI / 180; list.push({ x: w * (.35 + Math.random() * .6), y: h * (.04 + Math.random() * .3), a, L: 90 + Math.random() * 120, t0: now, d: 650 + Math.random() * 400 }); }
      list = list.filter(m => now - m.t0 < m.d);
      list.forEach(m => {
        const k = (now - m.t0) / m.d, s = 300 * k, hx = m.x + Math.cos(m.a) * s, hy = m.y - Math.sin(m.a) * s, tx = hx - Math.cos(m.a) * m.L, ty = hy + Math.sin(m.a) * m.L;
        const gr = g.createLinearGradient(hx, hy, tx, ty); const al = Math.sin(Math.PI * k);
        gr.addColorStop(0, `rgba(235,250,255,${.95 * al})`); gr.addColorStop(1, 'rgba(195,233,245,0)');
        g.strokeStyle = gr; g.lineWidth = 1.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(tx, ty); g.stroke();
      });
    };
    requestAnimationFrame(f);
  }

  // ---------------- ticker ----------------
  function ticker(data) {
    const el = $('#ticker'); if (!el) return;
    const by = {}; (data && data.markets || []).forEach(m => { by[m.mint] = m; });
    const item = m => { const d = by[m.mint] || {}; const ic = d.icon ? `<img src="${esc(d.icon)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : '';
      return `<span class="tk">${ic}<b>${esc(m.sym)}</b>${px(d.price)}<span class="${cls(d.ch24)}">${pct(d.ch24)}</span></span>`; };
    const row = MKTS.map(item).join('');
    el.innerHTML = row + row;
  }

  // ---------------- 01 clocks ----------------
  function clocks() {
    const g = $('#clockgrid'); if (!g) return;
    g.innerHTML = `<div class="ck w247 open"><div class="top"><span>WRLD</span><span class="st"><i></i>Open</span></div><div class="city">Everywhere</div><div class="t" data-utc>--:--<small>:--</small></div><div class="nx">Never closes. <b>24/7/365</b></div><div class="bar"><i style="width:100%"></i></div></div>` +
      EXH.map(e => `<div class="ck" data-k="${e.k}"><div class="top"><span>${esc(e.k)}</span><span class="st"><i></i><em>—</em></span></div><div class="city">${esc(e.city)}</div><div class="t">--:--<small>:--</small></div><div class="nx">—</div><div class="bar"><i></i></div><div class="sun"></div></div>`).join('');
    const sv = W.sun();
    const tick = () => {
      const now = Date.now();
      const u = new Date(now); $('[data-utc]', g).innerHTML = u.toISOString().slice(11, 16) + `<small>:${u.toISOString().slice(17, 19)}</small>`;
      EXH.forEach(e => {
        const el = $(`[data-k="${e.k}"]`, g), s = W.state(e, now), p = s.local;
        el.classList.toggle('open', s.open); el.classList.toggle('lunch', s.lunch);
        $('.st em', el).textContent = s.open ? 'Open' : s.lunch ? 'Lunch' : 'Closed';
        $('.t', el).innerHTML = W.hhmm(p) + `<small>:${String(p.s).padStart(2, '0')}</small>`;
        const span = s.until && s.from ? (now - s.from) / (s.until - s.from) : 0;
        $('.bar i', el).style.width = Math.max(2, Math.min(100, span * 100)) + '%';
        const when = s.until ? W.dur(s.until - now) : '—';
        $('.nx', el).innerHTML = s.open ? `Closes in <b>${when}</b>` : `${s.lunch ? 'Back from lunch' : 'Opens'} in <b>${when}</b>`;
      });
    };
    const suns = () => { const s = W.sun(); EXH.forEach(e => { $(`[data-k="${e.k}"] .sun`, g).innerHTML = WRLD.sunSVG(W.daylight(e, s)); }); };
    tick(); suns(); setInterval(tick, 1000); setInterval(suns, 60000);
  }

  // ---------------- 02 the 24h line ----------------
  function timeline() {
    const tl = $('#timeline'); if (!tl) return;
    const now = Date.now(), d = new Date(now), d0 = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), d1 = d0 + 864e5;
    const P = t => ((t - d0) / 864e5 * 100);
    const hrs = Array.from({ length: 9 }, (_, i) => `<span style="left:${i * 12.5}%">${String(i * 3).padStart(2, '0')}</span>`).join('');
    let html = `<div class="hrs"><span>UTC</span><div class="h24">${hrs}</div></div>`;
    html += `<div class="row w open"><div class="nm"><i></i>WRLD</div><div class="lane"></div></div>`;
    EXH.forEach(e => {
      const segs = W.sessions(e, now, 2, 2).filter(s => s.b > d0 && s.a < d1).map(s => {
        const a = Math.max(s.a, d0), b = Math.min(s.b, d1), live = s.a <= now && now < s.b;
        return `<div class="seg${live ? ' now' : ''}" style="left:${P(a)}%;width:${P(b) - P(a)}%"></div>`;
      }).join('');
      // night at that city, sampled every 10 minutes
      let nights = '', st = null;
      for (let t = d0; t <= d1; t += 6e5) {
        const sv = W.sun(t), dark = W.daylight(e, sv) < -.05;
        if (dark && st == null) st = t; if ((!dark || t >= d1) && st != null) { nights += `<div class="night" style="left:${P(st)}%;width:${P(t) - P(st)}%"></div>`; st = null; }
      }
      html += `<div class="row${W.state(e, now).open ? ' open' : ''}" data-k="${e.k}"><div class="nm"><i></i>${esc(e.city)}</div><div class="lane">${nights}${segs}</div></div>`;
    });
    html += `<div class="now" id="tlnow"><b></b></div>`;
    tl.innerHTML = html;
    const place = () => {
      const t = Date.now(), lane = $('.row .lane', tl), r0 = tl.getBoundingClientRect(), r1 = lane.getBoundingClientRect();
      const x = r1.left - r0.left + (t - d0) / 864e5 * r1.width, n = $('#tlnow');
      n.style.left = x + 'px'; $('b', n).textContent = new Date(t).toISOString().slice(11, 16) + ' UTC';
    };
    place(); addEventListener('resize', place); setInterval(place, 30000);
    setTimeout(() => { if (Date.now() > d1) timeline(); }, d1 - Date.now() + 2000);
  }

  // ---------------- 03 the day/night map ----------------
  function map() {
    const box = $('#map'); if (!box) return;
    // heavy pixel work waits until the map is near the screen, so the intro stays smooth
    const near = new IntersectionObserver(es => { if (es[0].isIntersecting) { near.disconnect(); mapInit(box); } }, { rootMargin: '700px 0px' });
    near.observe(box);
  }
  function mapInit(box) {
    const cv = $('canvas', box), g = cv.getContext('2d', { willReadFrequently: true });
    const MW = innerWidth < 700 ? 768 : 1280, MH = MW / 2; cv.width = MW; cv.height = MH;
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    let day, lit, N;
    const pins = W.EX.map(e => {
      const d = document.createElement('div'); d.className = 'pin' + (['NYSE', 'LSE', 'B3', 'JSE', 'NSE', 'HKEX', 'TSE', 'ASX'].includes(e.k) ? ' big' : '');
      d.style.left = ((e.lon + 180) / 360 * 100) + '%'; d.style.top = ((90 - e.lat) / 180 * 100) + '%';
      d.innerHTML = `<span>${esc(e.city)} <em></em></span>`; box.appendChild(d); return { e, d };
    });
    const sunEl = document.createElement('div'); sunEl.className = 'sunmk'; sunEl.innerHTML = WRLD.sunSVG(1); box.appendChild(sunEl);
    function draw(t) {
      if (!day) return;
      const s = W.sun(t), sv = s.v, out = g.createImageData(MW, MH), o = out.data;
      for (let i = 0, p = 0; i < MW * MH; i++, p += 4) {
        const mu = N[i * 3] * sv[0] + N[i * 3 + 1] * sv[1] + N[i * 3 + 2] * sv[2];
        let k = (mu + .09) / .18; k = k < 0 ? 0 : k > 1 ? 1 : k; k = k * k * (3 - 2 * k);
        const tw = Math.exp(-(mu / .045) * (mu / .045)) * .07;
        const n = 1 - k;
        o[p] = day[p] * (.12 * n + k) + lit[p] * n * 1.25 + 255 * tw;
        o[p + 1] = day[p + 1] * (.16 * n + k) + lit[p + 1] * n * 1.25 + 120 * tw;
        o[p + 2] = day[p + 2] * (.22 * n + k) + lit[p + 2] * n * 1.25 + 40 * tw;
        o[p + 3] = 255;
      }
      g.putImageData(out, 0, 0);
      sunEl.style.left = ((s.lon + 180) / 360 * 100) + '%'; sunEl.style.top = ((90 - s.lat) / 180 * 100) + '%';
    }
    function pinsTick() {
      const now = Date.now();
      pins.forEach(({ e, d }) => { const st = W.state(e, now); d.classList.toggle('open', st.open); $('em', d).textContent = W.hhmm(st.local); });
      const s = W.sun(now), open = W.EX.filter(e => W.state(e, now).open).length, night = W.EX.filter(e => W.daylight(e, s) < 0).length;
      const lg = $('#maplegend');
      if (lg) lg.innerHTML = `<span>Sun overhead: <b>${Math.abs(s.lat).toFixed(1)}°${s.lat >= 0 ? 'N' : 'S'} ${Math.abs(s.lon).toFixed(1)}°${s.lon >= 0 ? 'E' : 'W'}</b></span><span>Exchanges open: <b>${open} of ${W.EX.length}</b></span><span>Cities in the dark: <b>${night}</b></span><span>WRLD: <b>open</b></span>`;
    }
    Promise.all([load('assets/img/day-2k.jpg'), load('assets/img/lights-2k.jpg')]).then(([a, b]) => {
      const c2 = document.createElement('canvas'); c2.width = MW; c2.height = MH; const x = c2.getContext('2d', { willReadFrequently: true });
      x.drawImage(a, 0, 0, MW, MH); day = x.getImageData(0, 0, MW, MH).data;
      x.clearRect(0, 0, MW, MH); x.drawImage(b, 0, 0, MW, MH); lit = x.getImageData(0, 0, MW, MH).data;
      N = new Float32Array(MW * MH * 3);
      for (let y = 0; y < MH; y++) { const la = (90 - (y + .5) / MH * 180) * W.rad, cl = Math.cos(la), sl = Math.sin(la);
        for (let xx = 0; xx < MW; xx++) { const lo = (-180 + (xx + .5) / MW * 360) * W.rad, i = (y * MW + xx) * 3; N[i] = cl * Math.cos(lo); N[i + 1] = cl * Math.sin(lo); N[i + 2] = sl; } }
      draw(Date.now() - 8 * 3600e3);
      // on reveal, sweep the terminator from eight hours ago to now
      const io = new IntersectionObserver(es => {
        if (!es[0].isIntersecting) return; io.disconnect();
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(Date.now()); return; }
        const t0 = performance.now(), D = 1800, from = Date.now() - 8 * 3600e3;
        const f = n => { const k = Math.min(1, (n - t0) / D), e = 1 - Math.pow(1 - k, 3); draw(from + (Date.now() - from) * e); if (k < 1) requestAnimationFrame(f); };
        requestAnimationFrame(f);
      }, { threshold: .25 });
      io.observe(box);
      setInterval(() => draw(Date.now()), 60000);
    }).catch(() => {});
    pinsTick(); setInterval(pinsTick, 15000);
  }

  // ---------------- 04 markets board ----------------
  let FILTER = 'All', LAST = null, ERR = null, HIST = {};
  function spark(arr, up) {
    if (!arr || arr.length < 2) return `<svg class="sp" viewBox="0 0 100 34" preserveAspectRatio="none"><line x1="0" y1="17" x2="100" y2="17" stroke="rgba(195,233,245,.18)" stroke-dasharray="3 4"/></svg>`;
    const mn = Math.min(...arr), mx = Math.max(...arr), r = mx - mn || 1;
    const pts = arr.map((v, i) => `${(i / (arr.length - 1) * 100).toFixed(1)},${(30 - (v - mn) / r * 26).toFixed(1)}`).join(' ');
    return `<svg class="sp" viewBox="0 0 100 34" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${up ? '#6ff0b5' : '#ff7d8a'}" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function homeLine(m) {
    if (!m.home) return `<span class="home open"><i></i>24/7 · no bell</span>`;
    const e = W.BYK[m.home], s = W.state(e);
    return s.open ? `<span class="home open"><i></i>${esc(e.city)} open</span>` : `<span class="home"><i></i>${esc(e.city)} closed</span>`;
  }
  function board() {
    const box = $('#mkts'); if (!box) return;
    const by = {}; (LAST && LAST.markets || []).forEach(m => { by[m.mint] = m; });
    // the home board shows the sixteen deepest markets under All; every market is on /markets
    let list = MKTS.filter(m => FILTER === 'All' || m.cat === FILTER);
    if (FILTER === 'All') list = list.map(m => [m, (by[m.mint] || {}).liq || 0]).sort((a, b) => b[1] - a[1]).slice(0, 16).map(x => x[0]);
    const offline = ERR && !LAST;
    box.innerHTML = (offline ? `<div class="offl" style="margin-bottom:14px"><div class="msg"><i></i>Can't reach the price feed right now. Prices show a dash until it answers.</div><button class="btn sec" type="button" data-retry>Retry ↻</button></div>` : '') +
      `<div class="mk-grid">` + list.map((m, i) => {
        const d = by[m.mint] || {}, h = HIST[m.mint] || [], up = (d.ch24 || 0) >= 0;
        const ic = d.icon ? `<img src="${esc(d.icon)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ph',textContent:'${esc(m.sym.slice(0, 3))}'}))">` : `<span class="ph">${esc(m.sym.slice(0, 3))}</span>`;
        const loading = !LAST && !ERR;
        return `<article class="mk rv vis" style="--i:${i % 8}"><span class="tag">${esc(m.cat)}</span>
          <div class="id">${ic}<div><div class="sym">${esc(m.sym)}</div><div class="nm">${esc(d.name || m.name)}</div></div></div>
          <div class="row2"><div>${loading ? '<div class="skel" style="width:110px;height:24px"></div>' : `<div class="px" data-m="${m.mint}">${px(d.price)}</div>`}<div class="ch ${cls(d.ch24)}" style="margin-top:6px">${loading ? '' : pct(d.ch24) + ' <span class="muted">24h</span>'}</div></div>${d.liq != null ? `<div class="liq${d.liq < 5000 ? ' thin' : ''}">${d.liq < 5000 ? 'Thin pool' : 'Liq ' + usd(d.liq)}</div>` : ''}</div>
          ${spark(h, up)}
          <div class="foot">${homeLine(m)}<a href="${WRLD.swap(m.mint)}" target="_blank" rel="noopener">Trade ↗</a></div></article>`;
      }).join('') + `</div>`;
    // flash the prices that moved since the last read
    if (LAST) LAST.markets.forEach(m => { if (m.prev && m.price !== m.prev) { const el = box.querySelector(`.px[data-m="${m.mint}"]`); if (el) { el.classList.add(m.price > m.prev ? 'fu' : 'fd'); WRLD.roll && WRLD.roll(el, m.prev, m.price, px); setTimeout(() => el.classList.remove('fu', 'fd'), 1200); } } });
  }
  function filters() {
    const f = $('#filters'); if (!f) return;
    const cats = ['All', 'Stocks', 'Indexes', 'Metals', 'FX', 'Crypto'];
    f.innerHTML = cats.map(c => `<button type="button" class="chip${c === FILTER ? ' on' : ''}" data-f="${c}">${c}<span class="muted">${c === 'All' ? MKTS.length : MKTS.filter(m => m.cat === c).length}</span></button>`).join('');
    f.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; FILTER = b.dataset.f; $$('.chip', f).forEach(x => x.classList.toggle('on', x === b)); board(); });
    document.addEventListener('click', e => { if (e.target.closest('[data-retry]')) { e.target.closest('[data-retry]').textContent = 'Retrying…'; WRLD.feed.retry(); } });
  }

  // ---------------- 06 Solana's live numbers ----------------
  async function solana() {
    const tp = $('#s-tps'), sl = $('#s-slot'), ep = $('#s-epoch'); if (!tp) return;
    try {
      const j = await WRLD.api('/api/solana');
      if (j && isFinite(j.tps)) WRLD.countTo(tp, j.tps, v => Math.round(v).toLocaleString('en-US'));
      if (j && isFinite(j.slot)) { WRLD.countTo(sl, j.slot, v => Math.round(v).toLocaleString('en-US'), 1600); sl.dataset.base = j.slot; sl.dataset.t0 = Date.now(); }
      if (j && isFinite(j.epoch)) ep.textContent = `${j.epoch} · ${j.epochPct != null ? j.epochPct.toFixed(0) + '%' : '—'}`;
    } catch (e) { /* honest dash stays */ }
    // the slot keeps ticking at Solana's pace (about 2.5 a second) between reads
    setInterval(() => { if (sl.dataset.base && Date.now() - +sl.dataset.t0 > 1800) sl.textContent = Math.round(+sl.dataset.base + (Date.now() - +sl.dataset.t0) / 400).toLocaleString('en-US'); }, 400);
  }

  // ---------------- 08 FAQ ----------------
  const FAQ = [
    ['What is WRLD?', 'A front door to the world’s markets on Solana: tokenized stocks, indexes, gold, the euro and crypto, each tradeable at any hour. $WRLD is its token, launching on Solana.'],
    ['Is trading private today?', 'Not yet. WRLD’s privacy layer is still being built. Until it ships, a swap is a normal public Solana transaction that anyone can see.'],
    ['Where do the prices come from?', 'Jupiter’s price API for every token, refreshed every 20 seconds, and a public Solana RPC for the network stats. If a feed is down you see a dash, never a made-up number.'],
    ['How can Apple trade when Nasdaq is closed?', 'These are tokens (xStocks) that track the share and trade on Solana around the clock. Outside market hours the token can drift from the last close and liquidity is thinner, so check the pool before a big trade.'],
    ['Are the exchange hours exact?', 'They are the regular weekday sessions in each city’s own time zone, with daylight saving handled by your browser. Exchange holidays and half days are not included.'],
    ['Does WRLD hold my funds?', 'No. You trade from your own wallet on Solana, and WRLD never takes custody of anything.'],
    ['Is WRLD part of Jupiter or the stock issuers?', 'No. WRLD is independent. Jupiter, xStocks and the companies on the board are third parties.'],
    ['Is this financial advice?', 'No. Tokenized assets carry issuer, liquidity and smart-contract risk, and prices can move fast. Do your own research.']];
  function faq() {
    const f = $('#faqlist'); if (!f) return;
    f.innerHTML = FAQ.map(([q, a], i) => `<div class="qa${i === 0 ? ' op' : ''}"><button type="button" aria-expanded="${i === 0}">${esc(q)}<span class="pl"></span></button><div class="ans"><div><p>${esc(a)}</p></div></div></div>`).join('');
    f.addEventListener('click', e => { const b = e.target.closest('.qa button'); if (!b) return; const qa = b.parentElement, op = !qa.classList.contains('op'); qa.classList.toggle('op', op); b.setAttribute('aria-expanded', op); });
  }

  // ---------------- 08 explore: live lines on the room cards ----------------
  function explore() {
    const g = $('#xgrid'); if (!g) return;
    const tick = () => {
      const now = Date.now(), ev = [];
      W.EX.forEach(e => W.sessions(e, now, 0, 7).forEach(s => { if (s.a > now) ev.push({ e, t: s.a, k: 'opens' }); if (s.b > now) ev.push({ e, t: s.b, k: 'closes' }); }));
      ev.sort((a, b) => a.t - b.t); const n = ev[0];
      const b = $('[data-xs="bell"]', g); if (b && n) b.textContent = `Next: ${n.e.city} ${n.k} in ${W.dur(n.t - now)}`;
      const s = W.sun(now), su = $('[data-xs="sun"]', g);
      if (su) su.textContent = `Sun overhead ${Math.abs(s.lat).toFixed(0)}°${s.lat >= 0 ? 'N' : 'S'} ${Math.abs(s.lon).toFixed(0)}°${s.lon >= 0 ? 'E' : 'W'}`;
    };
    tick(); setInterval(tick, 30000);
  }

  document.addEventListener('DOMContentLoaded', () => {
    explore();
    heroStatus(); setInterval(heroStatus, 30000);
    meteors(); clocks(); timeline(); map(); filters(); board(); faq(); solana();
    ticker(null);
    WRLD.feed.on((data, err, hist) => { LAST = data; ERR = err; HIST = hist; ticker(data); board(); });
  });
})();
