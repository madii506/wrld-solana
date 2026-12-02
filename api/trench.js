// the trenches: live memecoin pools on pump.fun and StonkFun from GeckoTerminal.
// New pairs come from Solana's newest pools (two pages, about the last five minutes) kept to pump.fun and StonkFun;
// trending is each launchpad's top pools by 24h volume; graduated is PumpSwap, the newest graduates first.
// GeckoTerminal allows about 30 reads a minute, so the fast list refreshes every 30 s and the slow ones every 2 min.
// If a read fails, the last good list is served and marked stale.
const L = require('./_lib');
const GT = 'https://api.geckoterminal.com/api/v2/networks/solana';
const SRC = { 'pump-fun': 'pump', stonkfun: 'stonk', pumpswap: 'swap' };
const cache = { fresh: null, freshAt: 0, slow: null, slowAt: 0 };
const n = v => (v == null || v === '' ? null : +v);
// GeckoTerminal leaves market cap empty for the first minutes; a pump.fun coin (its address ends in 'pump') always has
// exactly 1,000,000,000 tokens, so price x 1B is its market cap. Other coins keep a dash until GeckoTerminal fills it in.
const pumpMc = (mint, px) => (/pump$/.test(mint || '') && n(px) ? n(px) * 1e9 : null);
function rows(j) {
  const toks = Object.fromEntries((j && j.included || []).filter(t => t.type === 'token').map(t => [t.id, t.attributes || {}]));
  return (j && j.data || []).map(p => {
    const a = p.attributes || {}, r = p.relationships || {}, id = x => x && x.data && x.data.id;
    const b = toks[id(r.base_token)] || {}, q = toks[id(r.quote_token)] || {}, dex = id(r.dex);
    const tx = a.transactions && a.transactions.h24 || {}, ch = a.price_change_percentage || {}, vol = a.volume_usd || {};
    return {
      mint: b.address, sym: b.symbol, name: b.name, img: b.image_url && !/missing/.test(b.image_url) ? b.image_url : null, dec: n(b.decimals),
      quote: q.symbol || null, pool: a.address, src: SRC[dex] || null, created: Date.parse(a.pool_created_at) || null,
      price: n(a.base_token_price_usd), mc: n(a.market_cap_usd) || n(a.fdv_usd) || pumpMc(b.address, a.base_token_price_usd), vol: n(vol.h24), vol1: n(vol.h1),
      ch5: n(ch.m5), ch1: n(ch.h1), ch24: n(ch.h24), buys: tx.buys || 0, sells: tx.sells || 0,
    };
  }).filter(x => x.mint && x.sym && x.pool && x.src);
}
const get = path => L.getJSON(`${GT}${path}`, 9000).then(rows, () => null);
const tag = (list, dex) => (list || []).map(x => Object.assign(x, { src: x.src || SRC[dex] }));
const uniq = list => { const s = new Set(); return list.filter(x => !s.has(x.pool) && s.add(x.pool)); };
const byNew = (a, b) => (b.created || 0) - (a.created || 0), byVol = (a, b) => (b.vol || 0) - (a.vol || 0);
async function fresh() {
  if (cache.fresh && Date.now() - cache.freshAt < 30000) return cache.fresh;
  const [p1, p2] = [await get('/new_pools?include=base_token,quote_token,dex&page=1'), await get('/new_pools?include=base_token,quote_token,dex&page=2')];
  if (!p1 && !p2) { if (cache.fresh) return Object.assign({}, cache.fresh, { stale: true }); throw new Error('new pools unavailable'); }
  const all = uniq([...(p1 || []), ...(p2 || [])]);
  cache.fresh = { neu: all.filter(x => x.src === 'pump' || x.src === 'stonk').sort(byNew), grads: all.filter(x => x.src === 'swap') };
  cache.freshAt = Date.now(); return cache.fresh;
}
async function slow() {
  if (cache.slow && Date.now() - cache.slowAt < 120000) return cache.slow;
  const [ph, sh, gr] = [await get('/dexes/pump-fun/pools?include=base_token,quote_token,dex&page=1&sort=h24_volume_usd_desc'),
    await get('/dexes/stonkfun/pools?include=base_token,quote_token,dex&page=1&sort=h24_volume_usd_desc'),
    await get('/dexes/pumpswap/pools?include=base_token,quote_token,dex&page=1&sort=h24_tx_count_desc')];
  if (!ph && !sh && !gr) { if (cache.slow) return Object.assign({}, cache.slow, { stale: true }); throw new Error('trending unavailable'); }
  cache.slow = { hot: uniq([...tag(ph, 'pump-fun'), ...tag(sh, 'stonkfun')]).sort(byVol), act: tag(gr, 'pumpswap') };
  cache.slowAt = Date.now(); return cache.slow;
}
module.exports = async (req, res) => {
  try {
    let f = null, s = null;
    try { f = await fresh(); } catch (e) {}
    try { s = await slow(); } catch (e) {}
    if (!f && !s) throw new Error('trenches unavailable');
    L.send(res, 200, {
      new: f ? f.neu.slice(0, 40) : [],
      hot: s ? s.hot.slice(0, 40) : [],
      grad: uniq([...(f ? f.grads : []), ...(s ? s.act : [])]).sort(byNew).slice(0, 30),
      stale: !!((f && f.stale) || (s && s.stale)) || undefined, at: Date.now(),
    }, 'public, s-maxage=20, stale-while-revalidate=90');
  } catch (e) { L.send(res, 502, { error: String(e.message || e) }); }
};
