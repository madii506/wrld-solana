// WRLD pages: the full markets table, the quote tool, the sessions board and the docs contents. Each part runs only
// where its element exists. Every number is live or computed; a failed read shows a dash.
(() => {
  const { $, $$, esc, px, usd, pct, cls, W, MKTS } = WRLD;
  const icon = (d, m, size = 30) => d && d.icon ? `<img src="${esc(d.icon)}" alt="" width="${size}" height="${size}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ph',textContent:'${esc(m.sym.slice(0, 3))}'}))">` : `<span class="ph">${esc(m.sym.slice(0, 3))}</span>`;
  const homeCell = m => { if (!m.home) return `<span class="home open"><i></i>24/7</span>`; const e = W.BYK[m.home], s = W.state(e); return `<span class="home${s.open ? ' open' : ''}"><i></i>${esc(e.city)} ${s.open ? 'open' : 'closed'}</span>`; };
  const spark = (arr, up) => {
    if (!arr || arr.length < 2) return '<span class="muted">—</span>';
    const mn = Math.min(...arr), mx = Math.max(...arr), r = mx - mn || 1;
    return `<svg viewBox="0 0 90 26" width="90" height="26"><polyline points="${arr.map((v, i) => `${(i / (arr.length - 1) * 90).toFixed(1)},${(23 - (v - mn) / r * 20).toFixed(1)}`).join(' ')}" fill="none" stroke="${up ? '#6ff0b5' : '#ff7d8a'}" stroke-width="1.4"/></svg>`;
  };

  // ---------------- /markets: the full table ----------------
  function marketsPage() {
    const tb = $('#mtable'); if (!tb) return;
    let LAST = null, ERR = null, HIST = {}, F = 'All', Q = '', S = { k: 'liq', d: -1 }, at = 0;
    const chips = $('#mfilters'), cats = ['All', 'Stocks', 'Indexes', 'Metals', 'FX', 'Crypto'];
    chips.innerHTML = cats.map(c => `<button type="button" class="chip${c === F ? ' on' : ''}" data-f="${c}">${c}</button>`).join('');
    chips.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; F = b.dataset.f; $$('.chip', chips).forEach(x => x.classList.toggle('on', x === b)); draw(); });
    $('#msearch').addEventListener('input', e => { Q = e.target.value.trim().toLowerCase(); draw(); });
    $$('#mtable thead th[data-k]').forEach(th => th.addEventListener('click', () => { const k = th.dataset.k; S = { k, d: S.k === k ? -S.d : (k === 'sym' || k === 'cat' ? 1 : -1) }; draw(); }));
    function draw() {
      const by = {}; (LAST && LAST.markets || []).forEach(m => { by[m.mint] = m; });
      let rows = MKTS.filter(m => (F === 'All' || m.cat === F) && (!Q || (m.sym + ' ' + m.name + ' ' + m.cat).toLowerCase().includes(Q)))
        .map(m => ({ m, d: by[m.mint] || {} }));
      const val = r => S.k === 'sym' ? r.m.sym.toLowerCase() : S.k === 'cat' ? r.m.cat : (r.d[S.k] == null ? -Infinity : r.d[S.k]);
      rows.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * S.d);
      $$('#mtable thead th[data-k]').forEach(th => th.classList.toggle('sorted', th.dataset.k === S.k));
      $('tbody', tb).innerHTML = rows.length ? rows.map((r, i) => {
        const { m, d } = r, h = HIST[m.mint] || [];
        const fl = d.prev && d.price !== d.prev ? (d.price > d.prev ? ' flash-u' : ' flash-d') : '';
        return `<tr class="${fl}"><td class="num muted hide-m">${i + 1}</td>
          <td><div class="cell-id">${icon(d, m)}<div><b>${esc(m.sym)}</b><div class="muted" style="font-size:12.5px">${esc(d.name || m.name)}</div></div></div></td>
          <td class="hide-m"><span class="muted">${esc(m.cat)}</span></td>
          <td class="hide-m">${homeCell(m)}</td>
          <td class="r num">${px(d.price)}</td>
          <td class="r num ${cls(d.ch24)}">${pct(d.ch24)}</td>
          <td class="r num hide-m">${d.liq == null ? '—' : d.liq < 5000 ? '<span style="color:var(--gold)">thin</span>' : usd(d.liq)}</td>
          <td class="r hide-m">${spark(h, (d.ch24 || 0) >= 0)}</td>
          <td class="r"><a class="go" href="${WRLD.swap(m.mint)}" target="_blank" rel="noopener" aria-label="Trade ${esc(m.sym)}"><span class="hide-m">Trade </span>↗</a></td></tr>`;
      }).join('') : `<tr><td colspan="9" class="muted" style="padding:28px 12px">No market matches “${esc(Q)}”.</td></tr>`;
      const st = $('#mstatus');
      st.innerHTML = ERR && !LAST ? `<span style="color:var(--gold)">●</span> Price feed unreachable. Prices show a dash. <button class="chip" type="button" id="mretry">Retry ↻</button>`
        : LAST ? `<span class="dotlive"></span> Live from Jupiter · updated <b id="mago">0s</b> ago · refreshes every 20s` : 'Connecting to the price feed…';
      const rb = $('#mretry'); if (rb) rb.onclick = () => { rb.textContent = 'Retrying…'; WRLD.feed.retry(); };
    }
    setInterval(() => { const a = $('#mago'); if (a && at) a.textContent = Math.round((Date.now() - at) / 1000) + 's'; }, 1000);
    WRLD.feed.on((data, err, hist) => { LAST = data; ERR = err; HIST = hist; if (data) at = Date.now(); draw(); });
    draw();
  }

  // ---------------- /trade: the quote tool ----------------
  function tradePage() {
    const box = $('#trade'); if (!box) return;
    const SOL = MKTS.find(m => m.sym === 'SOL');
    let sel = MKTS.find(m => m.sym === 'NVDAx'), side = 'buy', PR = {}, timer = null, lastQ = null;
    const list = $('#tlist');
    function drawList() {
      list.innerHTML = MKTS.filter(m => m.sym !== 'SOL').map(m => { const d = PR[m.mint] || {};
        return `<button type="button" class="tl-row${m === sel ? ' on' : ''}" data-s="${m.sym}">${icon(d, m, 28)}<span class="nm"><b>${esc(m.sym)}</b><small>${esc(m.name)}</small></span><span class="pr num">${px(d.price)}<small class="${cls(d.ch24)}">${pct(d.ch24)}</small></span></button>`; }).join('');
    }
    list.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; sel = MKTS.find(m => m.sym === b.dataset.s); drawList(); head(); quote(); });
    $$('#tside button').forEach(b => b.addEventListener('click', () => { side = b.dataset.side; $$('#tside button').forEach(x => x.classList.toggle('on', x === b)); head(); quote(); }));
    const amt = $('#tamt');
    amt.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(quote, 450); });
    $$('[data-amt]').forEach(b => b.addEventListener('click', () => { amt.value = b.dataset.amt; quote(); }));
    function head() {
      const d = PR[sel.mint] || {};
      $('#tsel').innerHTML = `${icon(d, sel, 40)}<div><div class="sym">${esc(sel.sym)} <span class="muted" style="font-size:13px">${esc(sel.name)}</span></div><div class="muted mono" style="font-size:12px">${homeCell(sel)}</div></div><div class="pr num">${px(d.price)}<div class="${cls(d.ch24)}" style="font-size:12.5px">${pct(d.ch24)} 24h</div></div>`;
      $('#tunit').textContent = side === 'buy' ? 'SOL' : sel.sym;
      $('#tray').href = WRLD.swap(sel.mint, side === 'sell');
      $('#tjup').href = `https://solscan.io/token/${sel.mint}`;
    }
    const fmtAmt = (raw, dec) => { const v = Number(raw) / Math.pow(10, dec); return v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : v.toLocaleString('en-US', { maximumFractionDigits: 6 }); };
    const routeTxt = r => r && r.route ? r.route.map(x => esc(x.label || '?')).join(' → ') : '—';
    async function quote() {
      const v = parseFloat(amt.value);
      const res = $('#tres');
      if (!(v > 0)) { res.innerHTML = `<div class="muted">Enter an amount to see a live quote.</div>`; return; }
      const inM = side === 'buy' ? SOL : sel, outM = side === 'buy' ? sel : SOL;
      const raw = BigInt(Math.round(v * Math.pow(10, inM.dec)));
      res.classList.add('busy');
      try {
        const j = await WRLD.api(`/api/quote?in=${inM.mint}&out=${outM.mint}&amount=${raw}`);
        lastQ = { j, at: Date.now() };
        const SYM = { EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC', Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT' }; MKTS.forEach(m => { SYM[m.mint] = m.sym; });
        const path = j.hops && j.hops.length ? [j.hops[0].in, ...j.hops.map(h => h.out)].filter((x, i, a) => i === 0 || x !== a[i - 1]).map(x => esc(SYM[x] || 'token')).join(' → ') : '—';
        res.innerHTML = `<div class="qcard rq"><div class="qk">Best route on Solana</div>
          <div class="qv num" id="qout">${fmtAmt(j.outAmount, outM.dec)} <span>${esc(outM.sym)}</span></div>
          <div class="qrow"><span>You pay</span><b class="num">${esc(String(v))} ${esc(inM.sym)}</b></div>
          <div class="qrow"><span>Minimum received</span><b class="num">${j.minOut ? fmtAmt(j.minOut, outM.dec) + ' ' + esc(outM.sym) : '—'}</b></div>
          <div class="qrow"><span>Price impact</span><b class="num">${(j.priceImpactPct * 100).toFixed(3)}%</b></div>
          <div class="qrow"><span>Value</span><b class="num">${j.usd != null ? '$' + j.usd.toFixed(2) : '—'}</b></div>
          <div class="qrow"><span>Route</span><b>${path}</b></div></div>
          <div class="qnote"><span class="dotlive"></span> Live quote · 0.5% slippage · refreshed <b id="qago">0s</b> ago</div>`;
      } catch (e) {
        res.innerHTML = `<div class="offl"><div class="msg"><i></i>Can't reach the quote service right now.</div><button class="btn sec" type="button" id="qretry">Retry ↻</button></div>`;
        $('#qretry').onclick = quote;
      } finally { res.classList.remove('busy'); }
    }
    setInterval(() => { const a = $('#qago'); if (a && lastQ) a.textContent = Math.round((Date.now() - lastQ.at) / 1000) + 's'; }, 1000);
    setInterval(() => { if (!document.hidden) quote(); }, 30000);
    WRLD.feed.on(data => { (data && data.markets || []).forEach(m => { PR[m.mint] = m; }); drawList(); head(); });
    drawList(); head(); quote();
  }

  // ---------------- /sessions: next bells, the full board, the weekend ----------------
  function sessionsPage() {
    const nb = $('#nextbells'); if (!nb) return;
    const you = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const yt = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const yd = t => new Date(t).toLocaleDateString([], { weekday: 'short' });
    $('#youtz').textContent = you;
    function bells() {
      const now = Date.now(), ev = [];
      W.EX.forEach(e => W.sessions(e, now, 0, 7).forEach(s => { if (s.a > now) ev.push({ e, t: s.a, k: s.first ? 'Opens' : 'Back from lunch' }); if (s.b > now) ev.push({ e, t: s.b, k: s.last ? 'Closes' : 'Lunch' }); }));
      ev.sort((a, b) => a.t - b.t);
      nb.innerHTML = ev.slice(0, 10).map(x => `<div class="bell ${x.k === 'Opens' || x.k === 'Back from lunch' ? 'op' : 'cl'}"><span class="k">${x.k}</span><span class="c">${esc(x.e.city)} <small>${esc(x.e.k)}</small></span><span class="when num">${W.dur(x.t - now)}</span><span class="at num">${yd(x.t)} ${yt(x.t)}</span></div>`).join('');
      // the board
      $('#sboard tbody').innerHTML = W.EX.map(e => {
        const s = W.state(e, now), ss = W.sessions(e, now, 0, 7), today = ss.filter(x => W.parts(e.tz, x.a).d === s.local.d);
        const loc = today.length ? today.map(x => `${W.hhmm(W.parts(e.tz, x.a))}–${W.hhmm(W.parts(e.tz, x.b))}`).join(', ') : 'closed today';
        const yours = today.length ? today.map(x => `${yt(x.a)}–${yt(x.b)}`).join(', ') : '—';
        return `<tr><td><b>${esc(e.city)}</b><div class="muted" style="font-size:12px">${esc(e.name)}</div></td><td class="num">${W.hhmm(s.local)}</td>
          <td><span class="home${s.open ? ' open' : ''}"><i></i>${s.open ? 'Open' : s.lunch ? 'Lunch' : 'Closed'}</span></td>
          <td class="num hide-m">${loc}</td><td class="num">${yours}</td><td class="r num">${s.until ? (s.open ? 'closes ' : 'opens ') + 'in ' + W.dur(s.until - now) : '—'}</td></tr>`;
      }).join('');
      // the weekend: New York's Friday close to Monday open
      const ny = W.BYK.NYSE, st = W.state(ny, now), p = st.local;
      const wk = $('#weekend');
      if (p.wd === 6 || p.wd === 0 || (p.wd === 5 && !st.open && p.h >= 16) || (p.wd === 1 && !st.open && p.h < 10)) {
        wk.innerHTML = `<div class="k">Weekend</div><div class="v num">${W.dur(st.until - now)}</div><div class="s">until New York's opening bell. WRLD's markets trade straight through it.</div>`;
      } else {
        const fri = W.sessions(ny, now, 0, 7).find(s => s.last && W.parts(ny.tz, s.b).wd === 5);
        wk.innerHTML = `<div class="k">Next weekend</div><div class="v num">${fri ? W.dur(fri.b - now) : '—'}</div><div class="s">until New York closes for the weekend, Friday 16:00 local. WRLD doesn't.</div>`;
      }
    }
    bells(); setInterval(bells, 1000 * 15);
  }

  // ---------------- /docs: highlight the section in view ----------------
  function docs() {
    const toc = $('.toc'); if (!toc) return;
    const links = $$('a', toc), secs = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-30% 0px -60% 0px' });
    secs.forEach(s => io.observe(s));
  }

  document.addEventListener('DOMContentLoaded', () => { marketsPage(); tradePage(); sessionsPage(); docs(); });
})();
