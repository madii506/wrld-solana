// WRLD terminal: the world's markets on Solana on one screen. Prices from Jupiter, candles and trades from each
// market's most liquid Solana pool (GeckoTerminal), exchange sessions worked out in your browser, swaps built by
// Jupiter and signed in your own wallet. Every number is live or a dash.
(function () {
  const { W, MKTS, feed, wallet, api, esc } = WRLD;
  const $ = id => document.getElementById(id);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SOL = 'So11111111111111111111111111111111111111112';
  const USDC = { sym: 'USDC', dec: 6, mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' };
  // a coin opened from the trenches (?mint=…) joins the list for this visit
  const iniSvg = t => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#0b2a31"/><text x="24" y="30" text-anchor="middle" font-family="monospace" font-size="16" font-weight="700" fill="#8fb3bd">${String(t).replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?'}</text></svg>`);
  const qs = new URLSearchParams(location.search), qm = qs.get('mint');
  if (qm && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(qm) && !MKTS.some(m => m.mint === qm)) {
    const dec = Math.max(0, Math.min(12, parseInt(qs.get('dec'), 10) || 6));
    MKTS.push({ sym: (qs.get('sym') || qm.slice(0, 4)).slice(0, 16), dec, name: (qs.get('name') || 'Memecoin').slice(0, 40), cat: 'Trenches', home: null, mint: qm, custom: true, img: /^https:\/\//.test(qs.get('img') || '') ? qs.get('img') : iniSvg(qs.get('sym') || qm) });
  }
  const BY = Object.fromEntries(MKTS.map(m => [m.mint, m]));
  const SYM = Object.assign({ [USDC.mint]: 'USDC' }, Object.fromEntries(MKTS.map(m => [m.mint, m.sym])));
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const TFS = ['5m', '15m', '1h', '4h', '1d'], TSEC = { '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  let sel = qm && BY[qm] ? qm : BY[ls('wrld:sel')] && !BY[ls('wrld:sel')].custom ? ls('wrld:sel') : MKTS[0].mint, tf = TFS.includes(ls('wrld:tf')) ? ls('wrld:tf') : '1h';
  let side = 'buy', cat = 'All', query = '';
  const data = {};
  MKTS.forEach(m => { if (m.custom) data[m.mint] = { mint: m.mint, name: m.name, icon: m.img, price: null, ch24: null, liq: null }; });
  const homeOf = m => m && m.home ? W.BYK[m.home] : null;
  // decimals that keep three significant digits on sub-cent memecoins (0.00000573, not 0.000006)
  const precFor = v => { const a = Math.abs(v); return a >= 1 ? 2 : a >= .01 ? 4 : a > 0 ? Math.min(12, Math.max(6, Math.ceil(-Math.log10(a)) + 2)) : 6; };
  const fmtP = v => v == null || !isFinite(v) ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: precFor(v), maximumFractionDigits: precFor(v) });
  const fmtA = v => !isFinite(v) ? '—' : v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : v >= 1 ? v.toFixed(4) : v >= .0001 ? v.toFixed(6) : v.toPrecision(3);
  const usdS = v => v == null || !isFinite(v) ? '—' : v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(1) + 'K' : '$' + v.toFixed(2);
  const hms = t => new Date(t).toLocaleTimeString('en-GB', { hour12: false });
  const flash = (el, up) => { el.classList.remove('fu', 'fd'); void el.offsetWidth; el.classList.add(up ? 'fu' : 'fd'); clearTimeout(el._fl); el._fl = setTimeout(() => el.classList.remove('fu', 'fd'), 900); };

  // ---------- tape: every market, scrolling ----------
  function buildTape() {
    const one = MKTS.map(m => `<span class="tp-i" data-m="${m.mint}"><img alt="" width="16" height="16"><b>${esc(m.sym)}</b><span class="v">—</span><span class="c">—</span></span>`).join('');
    $('tape').innerHTML = one + one;
  }
  function drawTape() {
    document.querySelectorAll('.tp-i').forEach(el => {
      const d = data[el.dataset.m]; if (!d) return;
      const img = el.querySelector('img'); if (d.icon && img.getAttribute('src') !== d.icon) img.src = d.icon;
      const v = el.querySelector('.v'), t = WRLD.px(d.price); if (v.textContent !== t) { if (v.textContent !== '—' && d.prev != null) flash(el, d.price > d.prev); v.textContent = t; }
      const c = el.querySelector('.c'); c.textContent = WRLD.pct(d.ch24); c.className = 'c ' + WRLD.cls(d.ch24);
    });
  }
  $('tape').addEventListener('click', e => { const i = e.target.closest('[data-m]'); if (i) select(i.dataset.m); });

  // ---------- markets list ----------
  const CATS = ['All', ...new Set(MKTS.map(m => m.cat))];
  $('w-cats').innerHTML = CATS.map(c => `<button type="button" data-c="${c}"${c === cat ? ' class="on"' : ''}>${c}</button>`).join('');
  $('w-cats').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; [...$('w-cats').children].forEach(x => x.classList.toggle('on', x === b)); drawWatch(true); });
  $('w-q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); drawWatch(true); });
  const visible = () => MKTS.filter(m => (cat === 'All' || m.cat === cat) && (!query || (m.sym + ' ' + m.name + ' ' + (data[m.mint] && data[m.mint].name || '')).toLowerCase().includes(query)));
  function drawWatch(rebuild) {
    const list = visible(), box = $('w-list');
    if (rebuild || box.childElementCount !== list.length) box.innerHTML = list.length ? list.map(m => `<button type="button" class="w-row" data-m="${m.mint}"><img alt="" width="24" height="24"><span class="w-s"><b>${esc(m.sym)}<i></i></b><small>${esc(m.name)}</small></span><span class="w-p"><span class="v">—</span><small>—</small></span></button>`).join('') : '<p class="tb-empty">No market matches.</p>';
    const now = Date.now();
    box.querySelectorAll('.w-row').forEach(r => {
      const m = BY[r.dataset.m], d = data[m.mint], e = homeOf(m);
      r.classList.toggle('sel', m.mint === sel);
      const dot = r.querySelector('.w-s i'); const open = e ? W.state(e, now).open : true; dot.classList.toggle('on', open); dot.title = e ? `${e.k} ${open ? 'open' : 'closed'}` : 'Trades 24/7';
      if (!d) return;
      const img = r.querySelector('img'); if (d.icon && img.getAttribute('src') !== d.icon) img.src = d.icon;
      const v = r.querySelector('.v'), t = WRLD.px(d.price);
      if (v.textContent !== t) { if (v.textContent !== '—' && d.prev != null && d.prev !== d.price) flash(r, d.price > d.prev); v.textContent = t; }
      const c = r.querySelector('.w-p small'); c.textContent = WRLD.pct(d.ch24); c.className = WRLD.cls(d.ch24);
    });
  }
  $('w-list').addEventListener('click', e => { const r = e.target.closest('[data-m]'); if (r) select(r.dataset.m); });
  addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '');
    if (e.key === '/' && !typing) { e.preventDefault(); $('w-q').focus(); return; }
    if (typing || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || document.querySelector('.wmodal.on')) return;
    const list = visible(), i = list.findIndex(m => m.mint === sel); if (!list.length) return;
    e.preventDefault(); const n = list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
    select(n.mint); const r = document.querySelector(`.w-row[data-m="${n.mint}"]`); r && r.scrollIntoView({ block: 'nearest' });
  });

  // ---------- header ----------
  let lastPx = null, day = null;
  function drawHead() {
    const m = BY[sel], d = data[sel];
    $('h-sym').textContent = m.sym; $('h-name').textContent = (d && d.name) || m.name;
    const ic = $('h-ic'); if (d && d.icon && ic.getAttribute('src') !== d.icon) ic.src = d.icon;
    const el = $('h-px');
    if (d && d.price != null) {
      if (lastPx && lastPx.mint === sel && lastPx.v !== d.price) { flash(el, d.price > lastPx.v); WRLD.roll ? WRLD.roll(el, lastPx.v, d.price, WRLD.px) : (el.textContent = WRLD.px(d.price)); }
      else el.textContent = WRLD.px(d.price);
      lastPx = { mint: sel, v: d.price };
    } else el.textContent = '—';
    $('h-ch').innerHTML = d ? `<span class="${WRLD.cls(d.ch24)}">${WRLD.pct(d.ch24)}</span>` : '—';
    $('h-liq').textContent = d && d.liq ? WRLD.usd(d.liq) : '—';
    if (day && day.mint === sel) { const p = d && d.price; $('h-hi').textContent = fmtP(Math.max(day.hi, p || 0)); $('h-lo').textContent = fmtP(p ? Math.min(day.lo, p) : day.lo); $('h-vol').textContent = day.vol != null ? usdS(day.vol) : '—'; }
    else { $('h-hi').textContent = '—'; $('h-lo').textContent = '—'; $('h-vol').textContent = '—'; }
    homeLine();
  }
  function homeLine() {
    const e = homeOf(BY[sel]), el = $('h-home');
    if (!e) { el.innerHTML = BY[sel].custom ? '<i class="hd on"></i>Trenches · 24/7' : '<i class="hd on"></i>Crypto · 24/7'; return; }
    const s = W.state(e), now = Date.now();
    el.innerHTML = s.open ? `<i class="hd on"></i>${e.k} open · closes in ${W.dur(s.until - now)}` : `<i class="hd"></i>${e.k} ${s.lunch ? 'at lunch' : 'closed'} · <b>on Solana now</b>`;
    el.title = `${e.name}, ${e.city} ${W.hhmm(s.local)}`;
  }

  // ---------- chart: real candles, live last candle ----------
  const LC = window.LightweightCharts;
  let chart = null, cs = null, vs = null, last = null, chartSeq = 0;
  const cache = {};
  $('c-tf').innerHTML = TFS.map(t => `<button type="button" data-tf="${t}"${t === tf ? ' class="on"' : ''}>${t.toUpperCase()}</button>`).join('');
  $('c-tf').addEventListener('click', e => { const b = e.target.closest('[data-tf]'); if (!b || b.dataset.tf === tf) return; tf = b.dataset.tf; ls('wrld:tf', tf); [...$('c-tf').children].forEach(x => x.classList.toggle('on', x === b)); loadChart(true); });
  function makeChart() {
    if (!LC) return;
    chart = LC.createChart($('c-lw'), {
      autoSize: true,
      layout: { background: { type: 'solid', color: 'rgba(0,0,0,0)' }, textColor: '#85a9b3', fontFamily: 'JBM, ui-monospace, Menlo, monospace', fontSize: 11 },
      grid: { vertLines: { color: 'rgba(195,233,245,.045)' }, horzLines: { color: 'rgba(195,233,245,.045)' } },
      rightPriceScale: { borderColor: 'rgba(195,233,245,.10)', scaleMargins: { top: .1, bottom: .24 } },
      timeScale: { borderColor: 'rgba(195,233,245,.10)', timeVisible: true, secondsVisible: false, rightOffset: 5, barSpacing: 7 },
      crosshair: { mode: LC.CrosshairMode.Normal, vertLine: { color: 'rgba(242,200,121,.55)', width: 1, style: 2, labelBackgroundColor: '#4a3b17' }, horzLine: { color: 'rgba(242,200,121,.55)', width: 1, style: 2, labelBackgroundColor: '#4a3b17' } },
    });
    cs = chart.addCandlestickSeries({ upColor: '#6ff0b5', downColor: '#ff7d8a', borderVisible: false, wickUpColor: 'rgba(111,240,181,.85)', wickDownColor: 'rgba(255,125,138,.85)', priceLineColor: '#f2c879', priceLineStyle: 2 });
    vs = chart.addHistogramSeries({ priceFormat: { type: 'volume' }, priceScaleId: 'v', lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('v').applyOptions({ scaleMargins: { top: .8, bottom: 0 } });
    chart.subscribeCrosshairMove(p => ohlc(p && p.time && p.seriesData ? p.seriesData.get(cs) : null));
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => requestAnimationFrame(placeDot));
    new ResizeObserver(() => requestAnimationFrame(placeDot)).observe($('c-lw'));
  }
  function ohlc(c) {
    const d = c || last, box = $('c-ohlc'); if (!d) { box.innerHTML = ''; return; }
    box.innerHTML = `<span>O <b>${fmtP(d.open)}</b></span><span>H <b>${fmtP(d.high)}</b></span><span>L <b>${fmtP(d.low)}</b></span><span>C <b class="${d.close >= d.open ? 'up' : 'down'}">${fmtP(d.close)}</b></span>`;
  }
  function placeDot() {
    const dot = $('c-dot'); if (!chart || !last) { dot.style.display = 'none'; return; }
    const x = chart.timeScale().timeToCoordinate(last.time), y = cs.priceToCoordinate(last.close);
    if (x == null || y == null) { dot.style.display = 'none'; return; }
    dot.style.display = 'block'; dot.style.left = x + 'px'; dot.style.top = y + 'px';
  }
  async function getChart(mint, t, maxAge) {
    const k = mint + '|' + t, c = cache[k];
    if (c && Date.now() - c._at < maxAge) return c;
    const d = await api(`/api/chart?mint=${mint}&tf=${t}`, 15000); d._at = Date.now(); cache[k] = d; return d;
  }
  async function loadChart(anim) {
    const m = BY[sel], my = ++chartSeq;
    $('c-h').textContent = `${m.sym} · ${tf.toUpperCase()}`;
    if (!cache[m.mint + '|' + tf]) { $('c-msg').textContent = 'Loading'; }
    try {
      const d = await getChart(m.mint, tf, 60000); if (my !== chartSeq) return;
      $('c-msg').textContent = ''; setChart(d, anim); if (d.pool) drawStats(d.pool);
    } catch (e) {
      if (my !== chartSeq) return;
      last = null; cs && cs.setData([]); vs && vs.setData([]); ohlc(null); placeDot(); $('c-msg').textContent = 'Chart unavailable right now';
    }
    getChart(m.mint, '1h', 120000).then(d => {
      if (sel !== m.mint) return;
      const c24 = d.candles.filter(c => c.t * 1000 >= Date.now() - 864e5);
      day = c24.length ? { mint: m.mint, hi: Math.max(...c24.map(c => c.h)), lo: Math.min(...c24.map(c => c.l)), vol: d.pool && d.pool.volume ? d.pool.volume.h24 : null } : null;
      drawHead(); if (d.pool) drawStats(d.pool);
    }).catch(() => {});
  }
  function setChart(d, anim) {
    if (!cs) return;
    const p = precFor(d.candles[d.candles.length - 1].c);
    cs.applyOptions({ priceFormat: { type: 'custom', minMove: Math.pow(10, -p), formatter: v => (v < 0 ? '' : v.toFixed(p)) } });   // no negative prices on the axis
    cs.setData(d.candles.map(c => ({ time: c.t, open: c.o, high: c.h, low: c.l, close: c.c })));
    vs.setData(d.candles.map(c => ({ time: c.t, value: c.v, color: c.c >= c.o ? 'rgba(111,240,181,.3)' : 'rgba(255,125,138,.3)' })));
    const L = d.candles[d.candles.length - 1]; last = { time: L.t, open: L.o, high: L.h, low: L.l, close: L.c };
    const n = d.candles.length; chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - 110), to: n + 4 });
    liveCandle(); ohlc(null);
    if (anim && !RM) { const b = $('c-body'); b.classList.remove('cwip'); void b.offsetWidth; b.classList.add('cwip'); }
    requestAnimationFrame(placeDot);
  }
  // the newest candle follows the live price between refreshes
  function liveCandle() {
    const d = data[sel]; if (!cs || !last || !d || !d.price) return;
    const T = TSEC[tf], b = Math.floor(Date.now() / 1000 / T) * T, p = d.price;
    if (b > last.time) last = { time: b, open: last.close, high: Math.max(last.close, p), low: Math.min(last.close, p), close: p };
    else last = { time: last.time, open: last.open, high: Math.max(last.high, p), low: Math.min(last.low, p), close: p };
    cs.update(last); ohlc(null); requestAnimationFrame(placeDot);
  }
  setInterval(() => { if (!document.hidden) loadChart(false); }, 60000);

  // ---------- activity: buy and sell pressure, change over time, the pool ----------
  function drawStats(pool) {
    const dd = data[sel]; if (BY[sel].custom && dd) { if (pool.change && pool.change.h24 != null) dd.ch24 = pool.change.h24; if (pool.reserve) dd.liq = pool.reserve; }
    const t = pool.tx && pool.tx.h24;
    if (t && (t.buys || t.sells)) {
      const b = t.buys / (t.buys + t.sells) * 100;
      $('st-buys').textContent = `${t.buys.toLocaleString('en-US')} buys`; $('st-sells').textContent = `${t.sells.toLocaleString('en-US')} sells`;
      $('st-b').style.width = b.toFixed(1) + '%'; $('st-s').style.width = (100 - b).toFixed(1) + '%';
    } else { $('st-buys').textContent = '— buys'; $('st-sells').textContent = '— sells'; }
    const ch = pool.change || {};
    $('st-ch').innerHTML = [['5m', ch.m5], ['1h', ch.h1], ['6h', ch.h6], ['24h', ch.h24]].map(([k, v]) => `<div><span>${k}</span><b class="${WRLD.cls(v)}">${v == null ? '—' : (v >= 0 ? '+' : '') + (+v).toFixed(2) + '%'}</b></div>`).join('');
    const vol = pool.volume || {}, e = homeOf(BY[sel]);
    $('st-kv').innerHTML = `<div><span>Pool volume 1h</span><b>${usdS(vol.h1)}</b></div><div><span>Pool volume 24h</span><b>${usdS(vol.h24)}</b></div><div><span>Pool liquidity</span><b>${usdS(pool.reserve)}</b></div>` +
      `<div><span>Home</span><b>${e ? esc(e.name) : 'Trades 24/7'}</b></div>` +
      (pool.address && pool.address !== 'recorded' ? `<div><span>Top pool</span><a href="https://solscan.io/account/${esc(pool.address)}" target="_blank" rel="noopener">${esc(pool.address.slice(0, 4) + '…' + pool.address.slice(-4))} ↗</a></div>` : '');
    $('st-pool').textContent = 'top pool · 24h';
  }

  // ---------- trades: the latest real trades, newest first ----------
  let seen = new Set(), tradesFor = null, tab = 'trades';
  async function pullTrades() {
    const mint = sel;
    try {
      const j = await api(`/api/trades?mint=${mint}`, 12000); if (sel !== mint) return; drawTrades(j.trades || [], tradesFor !== mint); tradesFor = mint;
      const d = data[mint]; if (BY[mint].custom && d && j.trades && j.trades[0]) { d.prev = d.price; d.price = j.trades[0].price; drawWatch(); drawHead(); liveCandle(); }
    }
    catch (e) { if (sel === mint && tradesFor !== mint) { $('p-trades').innerHTML = '<p class="tb-empty">Trades unavailable right now.</p>'; tradesFor = mint; } }
  }
  function drawTrades(list, fresh) {
    const box = $('p-trades'), max = Math.max(1, ...list.map(t => t.usd || 0)), sym = BY[sel].sym;
    if (fresh) seen = new Set();
    if (!list.length) { box.innerHTML = '<p class="tb-empty">No trades in the last day.</p>'; return; }
    const rows = list.map(t => {
      const id = (t.tx || '') + t.t + t.amount, nw = !fresh && !seen.has(id); seen.add(id);
      const w = ((t.usd || 0) / max * 100).toFixed(1) + '%';
      return `<div class="tr-row ${t.side}${nw ? ' new' : ''}"><i class="bar" data-w="${w}" style="width:${fresh ? 0 : w}"></i><span>${hms(t.t)}</span><span class="sd">${t.side === 'buy' ? 'Buy' : 'Sell'}</span><span>${fmtP(t.price)}</span><span class="am">${fmtA(t.amount)} ${esc(sym)}</span><span>${usdS(t.usd)}</span><span>${t.tx ? `<a href="https://solscan.io/tx/${esc(t.tx)}" target="_blank" rel="noopener" aria-label="View on Solscan">↗</a>` : ''}</span></div>`;
    });
    box.innerHTML = '<div class="tr-row hd2"><span>Time</span><span>Side</span><span>Price</span><span class="am">Amount</span><span>Value</span><span>Tx</span></div>' + rows.join('');
    if (fresh) requestAnimationFrame(() => box.querySelectorAll('.bar').forEach(b => { b.style.width = b.dataset.w; }));
    if (tab === 'trades') $('tb-st').innerHTML = `<i class="hd on"></i>${list.length} latest · top pool`;
  }
  setInterval(() => { if (!document.hidden) pullTrades(); }, 10000);

  // ---------- tabs ----------
  document.querySelector('.tb-h').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab;
    document.querySelectorAll('.tb-h [data-tab]').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.tb-p').forEach(p => p.classList.toggle('on', p.id === 'p-' + tab));
    $('tb-st').innerHTML = tab === 'trades' ? (tradesFor ? '<i class="hd on"></i>latest · top pool' : '') : tab === 'sess' ? $('tb-st').dataset.s || '' : '';
    if (tab === 'sess') drawSess(); if (tab === 'bal') drawBal();
  });

  // ---------- balances ----------
  function drawBal() {
    const box = $('p-bal'), a = wallet.address;
    if (!a) { box.innerHTML = '<div class="tb-empty"><button type="button" class="btn sec" data-wallet>Connect</button></div>'; return; }
    const h = wallet.holdings, px = WRLD.lastPrices || {};
    if (!h) { box.innerHTML = '<p class="tb-empty">Reading the chain…</p>'; return; }
    if (h.error) { box.innerHTML = '<p class="tb-empty">Balances unavailable right now.</p>'; return; }
    const list = [['SOL', h.sol, (px[SOL] || 0) * h.sol, SOL]];
    MKTS.forEach(m => { if (m.mint !== SOL && h.tokens && h.tokens[m.mint]) list.push([m.sym, h.tokens[m.mint], (px[m.mint] || 0) * h.tokens[m.mint], m.mint]); });
    if (h.tokens && h.tokens[USDC.mint]) list.push(['USDC', h.tokens[USDC.mint], h.tokens[USDC.mint], USDC.mint]);
    const tot = list.reduce((s, r) => s + (r[2] || 0), 0), max = Math.max(1, ...list.map(r => r[2] || 0));
    box.innerHTML = `<div class="tr-row hd2"><span>Asset</span><span></span><span>Balance</span><span class="am">Price</span><span>Value</span><span></span></div>` +
      list.map(r => `<div class="tr-row buy" data-m="${r[3]}" style="cursor:pointer"><i class="bar" style="width:${((r[2] || 0) / max * 100).toFixed(1)}%"></i><span><b>${esc(r[0])}</b></span><span></span><span>${fmtA(r[1])}</span><span class="am">${r[3] === USDC.mint ? '$1.00' : WRLD.px(px[r[3]])}</span><span>${r[2] ? usdS(r[2]) : '—'}</span><span></span></div>`).join('') +
      `<div class="tr-row"><span>Total</span><span></span><span></span><span class="am"></span><span><b>${tot ? usdS(tot) : '—'}</b></span><span></span></div>`;
  }
  $('p-bal').addEventListener('click', e => { const r = e.target.closest('[data-m]'); if (r && BY[r.dataset.m]) select(r.dataset.m); });

  // ---------- sessions ----------
  $('ss-grid').innerHTML = W.EX.map(e => `<button type="button" class="ss-c" data-k="${e.k}"><b><i class="hd"></i>${e.k} <small>${esc(e.city)}</small></b><span class="t">--:--</span><div class="pg"><i></i></div><small class="n">—</small></button>`).join('');
  function drawSess() {
    const now = Date.now(); let open = 0;
    document.querySelectorAll('.ss-c').forEach(c => {
      const e = W.BYK[c.dataset.k], s = W.state(e, now); if (s.open) open++;
      c.classList.toggle('open', s.open); c.querySelector('.hd').classList.toggle('on', s.open);
      c.querySelector('.t').textContent = W.hhmm(s.local);
      const span = s.until && s.from ? (now - s.from) / (s.until - s.from) : 0;
      c.querySelector('.pg i').style.width = Math.max(0, Math.min(100, span * 100)).toFixed(1) + '%';
      c.querySelector('.n').textContent = s.open ? 'closes in ' + W.dur(s.until - now) : (s.lunch ? 'lunch · ' : '') + 'opens in ' + W.dur(s.until - now);
    });
    $('tb-st').dataset.s = `<i class="hd on"></i>${open} of 12 open`;
    if (tab === 'sess') $('tb-st').innerHTML = $('tb-st').dataset.s;
  }

  // ---------- trade ticket ----------
  const pair = () => { const b = BY[sel], q = b.mint === SOL ? USDC : BY[SOL]; return side === 'buy' ? { pay: q, get: b } : { pay: b, get: q }; };
  const amtIn = $('k-amt');
  const balOf = mint => { const h = wallet.holdings; if (!h || h.error) return null; return mint === SOL ? h.sol : (h.tokens && h.tokens[mint]) || 0; };
  function setPair() {
    const p = pair(), bal = balOf(p.pay.mint);
    $('k-unit').textContent = p.pay.sym;
    document.querySelectorAll('.tk-side button').forEach(b => b.classList.toggle('on', b.dataset.side === side));
    $('k-bal').textContent = bal != null && wallet.address ? `Balance ${fmtA(bal)} ${p.pay.sym}` : '';
    const q = p.pay.mint === SOL ? ['0.1', '0.5', '1'] : p.pay.mint === USDC.mint ? ['10', '50', '100'] : [];
    $('k-q').innerHTML = q.map(v => `<button type="button" data-v="${v}">${v}</button>`).join('') + (bal ? '<button type="button" data-v="half">Half</button><button type="button" data-v="max">Max</button>' : '');
    goLabel(); requote();
  }
  function goLabel() { const g = $('k-go'), m = BY[sel]; g.textContent = !wallet.address ? 'Connect wallet' : (side === 'buy' ? 'Buy ' : 'Sell ') + m.sym; g.classList.toggle('sell', side === 'sell' && !!wallet.address); }
  document.querySelector('.tk-side').addEventListener('click', e => { const b = e.target.closest('[data-side]'); if (!b || b.dataset.side === side) return; side = b.dataset.side; amtIn.value = side === 'buy' ? '1' : ''; setPair(); });
  $('k-q').addEventListener('click', e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    const p = pair(), bal = balOf(p.pay.mint) || 0, v = b.dataset.v;
    amtIn.value = v === 'max' ? String(+Math.max(0, p.pay.mint === SOL ? bal - .02 : bal).toFixed(6)) : v === 'half' ? String(+(bal / 2).toFixed(6)) : v; requote();
  });
  amtIn.addEventListener('input', () => { amtIn.value = amtIn.value.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'); requote(); });
  let qT = 0, qSeq = 0, qEvery = 0;
  // memecoins move several percent between quote and signature; stocks and majors do not
  const slipBps = () => BY[sel].custom ? 300 : 50;
  const rowsQ = (o, mi, im, ro) => { $('k-out').textContent = o; $('k-min').textContent = mi; $('k-imp').textContent = im; $('k-route').textContent = ro; };
  function requote() { clearTimeout(qT); qT = setTimeout(quote, 340); }
  const rawAmt = p => { const a = parseFloat(amtIn.value); return a > 0 ? Math.round(a * Math.pow(10, p.pay.dec)) : 0; };
  async function quote() {
    clearTimeout(qEvery);
    const p = pair(), raw = rawAmt(p), seq = ++qSeq, ring = $('k-ring');
    $('k-slip').textContent = (slipBps() / 100) + '%';
    if (!(raw >= 1)) { rowsQ('—', '—', '—', '—'); $('k-st').textContent = ''; ring.classList.remove('run'); return; }
    $('k-st').textContent = 'Quoting';
    try {
      const j = await api(`/api/quote?in=${p.pay.mint}&out=${p.get.mint}&amount=${raw}&slip=${slipBps()}`, 12000); if (seq !== qSeq) return;
      const k = Math.pow(10, p.get.dec);
      const route = (j.hops || []).length ? [SYM[j.hops[0].in] || j.hops[0].in.slice(0, 4), ...j.hops.map(h => SYM[h.out] || h.out.slice(0, 4))].filter((s, i, a) => s !== a[i - 1]).join(' → ') : '—';
      const outEl = $('k-out'), prev = outEl._v, v = +j.outAmount / k;
      rowsQ(`${fmtA(v)} ${p.get.sym}`, `${fmtA(+j.minOut / k)} ${p.get.sym}`, `${(j.priceImpactPct * 100).toFixed(2)}%`, route);
      if (prev != null && prev !== v) flash(outEl, v > prev); outEl._v = v;
      $('k-st').textContent = 'Live';
    } catch (e) { if (seq !== qSeq) return; rowsQ('No route', '—', '—', '—'); $('k-st').textContent = 'Unavailable'; }
    ring.classList.remove('run'); void ring.getBoundingClientRect(); ring.style.setProperty('--rt', '15s'); ring.classList.add('run');
    qEvery = setTimeout(() => { if (!document.hidden) quote(); }, 15000);
  }
  const say = h => { $('k-msg').innerHTML = h; };
  $('k-go').addEventListener('click', async () => {
    if (!wallet.address) return wallet.open();
    const p = pair(), raw = rawAmt(p), b = $('k-go');
    if (!(raw >= 1)) return say('Enter an amount.');
    b.disabled = true; say('Building the swap…');
    try {
      const j = await api(`/api/swap?in=${p.pay.mint}&out=${p.get.mint}&amount=${raw}&user=${wallet.address}&slip=${slipBps()}`, 20000);
      say('Confirm in your wallet…');
      const sig = await wallet.signAndSend(j.tx);
      say(`Sent · <a href="https://solscan.io/tx/${esc(sig)}" target="_blank" rel="noopener">${esc(sig.slice(0, 6))}…${esc(sig.slice(-4))} ↗</a>`);
      setTimeout(() => wallet.refresh(true), 5000); setTimeout(() => wallet.refresh(true), 15000);
    } catch (e) { const m = String((e && e.message) || e); say(/reject|cancel|denied|declined/i.test(m) ? 'Cancelled in your wallet.' : esc(m.slice(0, 140))); }
    finally { b.disabled = false; }
  });
  wallet.on(() => { setPair(); if (tab === 'bal') drawBal(); });
  setInterval(() => { if (wallet.address && !document.hidden) wallet.refresh(); }, 30000);

  // ---------- selecting a market ----------
  function select(mint) {
    if (!BY[mint] || mint === sel) return;
    sel = mint; ls('wrld:sel', mint); lastPx = null; day = null; tradesFor = null;
    $('p-trades').innerHTML = '<p class="tb-empty">Loading trades…</p>';
    drawWatch(); drawHead(); setPair(); loadChart(true); pullTrades();
    const st = $('st-ch'); st.innerHTML = ''; $('st-kv').innerHTML = '';
  }

  // ---------- Solana and the clock ----------
  let net = null;
  async function pullNet() {
    try { const j = await api('/api/solana'); j.t = Date.now(); const tps = Math.round(j.tps); if (net && WRLD.roll) WRLD.roll($('n-tps'), Math.round(net.tps), tps, v => Math.round(v).toLocaleString('en-US')); else $('n-tps').textContent = tps.toLocaleString('en-US'); net = j; $('n-ep').textContent = `${j.epoch} · ${Math.floor(j.epochPct)}%`; }
    catch (e) {}
  }
  pullNet(); setInterval(() => { if (!document.hidden) pullNet(); }, 20000);
  setInterval(() => { if (net) $('n-slot').textContent = Math.floor(net.slot + (Date.now() - net.t) / 400).toLocaleString('en-US'); }, 400);
  setInterval(() => { $('t-clock').textContent = new Date().toISOString().slice(11, 19) + ' UTC'; homeLine(); drawSess(); }, 1000);

  // ---------- go ----------
  buildTape(); makeChart(); drawWatch(true); drawHead(); setPair(); drawSess(); loadChart(true); pullTrades();
  feed.on((lastFeed, err) => {
    if (lastFeed) { lastFeed.markets.forEach(m => { data[m.mint] = m; }); $('w-st').innerHTML = `<i class="hd on"></i>${lastFeed.markets.length} live`; }
    else if (err) $('w-st').textContent = 'Offline';
    drawTape(); drawWatch(); drawHead(); liveCandle(); if (tab === 'bal') drawBal();
  });
})();
