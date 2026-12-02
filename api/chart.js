// real price history for a market: hourly candles from its most liquid Solana pool, via GeckoTerminal. Cached 5 min.
const L = require('./_lib');
const OK = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const GT = 'https://api.geckoterminal.com/api/v2/networks/solana';
const cache = new Map();
module.exports = async (req, res) => {
  const mint = new URL(req.url, 'http://x').searchParams.get('mint');
  if (!OK.test(mint || '')) return L.send(res, 400, { error: 'mint required' });
  try {
    const hit = cache.get(mint); if (hit && Date.now() - hit.at < 300000) return L.send(res, 200, hit, 'public, s-maxage=300, stale-while-revalidate=600');
    const pools = await L.getJSON(`${GT}/tokens/${mint}/pools?page=1`, 8000);
    const top = pools && pools.data && pools.data[0]; if (!top) throw new Error('no pool');
    const pool = top.attributes.address;
    const o = await L.getJSON(`${GT}/pools/${pool}/ohlcv/hour?aggregate=1&limit=72&currency=usd&token=${mint}`, 8000);
    const list = (o && o.data && o.data.attributes && o.data.attributes.ohlcv_list || []).map(c => [c[0] * 1000, +c[4]]).filter(c => c[1] > 0).sort((a, b) => a[0] - b[0]);
    if (list.length < 2) throw new Error('no history');
    const out = { mint, pool, dex: (top.relationships && top.relationships.dex && top.relationships.dex.data && top.relationships.dex.data.id) || null, points: list, at: Date.now() };
    cache.set(mint, out);
    L.send(res, 200, out, 'public, s-maxage=300, stale-while-revalidate=600');
  } catch (e) { L.send(res, 502, { error: String(e.message || e) }); }
};
