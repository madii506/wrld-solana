// WRLD trenches: memecoins on pump.fun and StonkFun, live from GeckoTerminal. Three columns (new pairs, trending,
// graduated), refreshed every 15 s; new coins slide in, ages tick, numbers roll. Any coin opens in the WRLD terminal.
(function () {
  const { api, esc } = WRLD;
  const $ = id => document.getElementById(id);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let src = 'all', q = '', data = null, seen = { new: new Set(), hot: new Set(), grad: new Set() }, first = true;
  const usdS = v => v == null || !isFinite(v) ? '—' : v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(1) + 'K' : '$' + Math.round(v);
  const age = t => { if (!t) return '—'; const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? Math.floor(s) + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; };
  const pct = v => v == null ? '—' : (v >= 0 ? '+' : '') + (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : (+v).toFixed(1)) + '%';
  const SRC = { pump: 'pump.fun', stonk: 'StonkFun', swap: 'PumpSwap' };
  const ini = s => esc(String(s || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?');
  const open = c => `/app?mint=${encodeURIComponent(c.mint)}&sym=${encodeURIComponent(c.sym || '')}&name=${encodeURIComponent(c.name || '')}&dec=${c.dec != null ? c.dec : 6}${c.img ? '&img=' + encodeURIComponent(c.img) : ''}`;
  function card(c, isNew) {
    const tot = c.buys + c.sells, bw = tot ? (c.buys / tot * 100).toFixed(0) : 50;
    return `<a class="tc${isNew ? ' new' : ''}" href="${open(c)}" data-p="${esc(c.pool)}" data-t="${c.created || ''}">` +
      `<span class="tc-im">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<b>${ini(c.sym)}</b></span>` +
      `<span class="tc-m"><span class="tc-n"><b>${esc(c.sym)}</b><small>${esc(c.name || '')}</small></span>` +
      `<span class="tc-s"><i class="sb ${c.src}"></i>${SRC[c.src] || ''}${c.quote ? ` · ${esc(c.quote)}` : ''} · <span class="ag">${age(c.created)}</span></span>` +
      `<span class="tc-k"><span>MC <b>${usdS(c.mc)}</b></span><span>V <b>${usdS(c.vol)}</b></span><span>TX <b>${tot.toLocaleString('en-US')}</b></span></span>` +
      `<span class="tc-bs"><i style="width:${bw}%"></i></span></span>` +
      `<span class="tc-c ${c.ch1 == null ? '' : c.ch1 >= 0 ? 'up' : 'down'}">${pct(c.ch1)}<small>1h</small></span></a>`;
  }
  function draw() {
    if (!data) return;
    const f = c => (src === 'all' || c.src === src || (src === 'pump' && c.src === 'swap')) && (!q || (c.sym + ' ' + c.name + ' ' + c.mint).toLowerCase().includes(q));
    [['new', 'l-new', 'c-new'], ['hot', 'l-hot', 'c-hot'], ['grad', 'l-grad', 'c-grad']].forEach(([k, id, cid]) => {
      const list = (data[k] || []).filter(f), box = $(id), s = seen[k];
      box.innerHTML = list.length ? list.map(c => { const nw = !first && !s.has(c.pool); return card(c, nw); }).join('') : `<p class="tb-empty">${k === 'grad' && src === 'stonk' ? 'StonkFun graduates are not listed here yet.' : 'Nothing here right now.'}</p>`;
      list.forEach(c => s.add(c.pool));
      $(cid).textContent = list.length ? `${list.length} coins` : '—';
      if (first && !RM) box.querySelectorAll('.tc').forEach((el, i) => { el.style.animationDelay = Math.min(i, 14) * 40 + 'ms'; el.classList.add('in'); });
    });
    first = false;
  }
  async function pull() {
    try {
      const j = await api('/api/trench', 14000); data = j; draw();
      $('tr-st').innerHTML = `<i class="hd on"></i>${j.stale ? 'Live · catching up' : 'Live'}<span class="tr-at"> · updated ${new Date(j.at).toLocaleTimeString('en-GB', { hour12: false })}</span>`;
    } catch (e) { $('tr-st').innerHTML = '<i class="hd"></i>Trenches unavailable right now · retrying'; }
  }
  $('tr-src').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; src = b.dataset.s; [...$('tr-src').children].forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('tr-mt').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; $('term').dataset.mc = b.dataset.c; [...$('tr-mt').children].forEach(x => x.classList.toggle('on', x === b)); scrollTo({ top: 0, behavior: 'smooth' }); });
  $('tr-q').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); });
  setInterval(() => document.querySelectorAll('.tc[data-t]').forEach(el => { const a = el.querySelector('.ag'); if (a && el.dataset.t) a.textContent = age(+el.dataset.t); }), 1000);
  pull(); setInterval(() => { if (!document.hidden) pull(); }, 15000);
  // Solana pulse and the clock, like the terminal
  let net = null;
  const pullNet = async () => { try { const j = await api('/api/solana'); j.t = Date.now(); net = j; $('n-tps').textContent = Math.round(j.tps).toLocaleString('en-US'); } catch (e) {} };
  pullNet(); setInterval(() => { if (!document.hidden) pullNet(); }, 20000);
  setInterval(() => { if (net) $('n-slot').textContent = Math.floor(net.slot + (Date.now() - net.t) / 400).toLocaleString('en-US'); $('t-clock').textContent = new Date().toISOString().slice(11, 19) + ' UTC'; }, 400);
})();
