// real candles for a market: OHLCV from its most liquid Solana pool via GeckoTerminal, plus that pool's 24h stats.
// tf = 5m | 15m | 1h | 4h | 1d. Cached briefly per market and timeframe.
const L = require('./_lib');
const { GT, OK, topPool } = require('./_gt');
const TF = { '5m': ['minute', 5, 60000], '15m': ['minute', 15, 90000], '1h': ['hour', 1, 120000], '4h': ['hour', 4, 300000], '1d': ['day', 1, 600000] };
const cache = new Map();
module.exports = async (req, res) => {
  const u = new URL(req.url, 'http://x'), mint = u.searchParams.get('mint'), tf = TF[u.searchParams.get('tf')] ? u.searchParams.get('tf') : '1h';
  if (!OK.test(mint || '')) return L.send(res, 400, { error: 'mint required' });
  const key = mint + tf, [frame, agg, ttl] = TF[tf];
  try {
    const hit = cache.get(key); if (hit && Date.now() - hit.at < ttl) return L.send(res, 200, hit, `public, s-maxage=${ttl / 1000}, stale-while-revalidate=${ttl / 500}`);
    const pool = await topPool(mint);
    const o = await L.getJSON(`${GT}/pools/${pool.address}/ohlcv/${frame}?aggregate=${agg}&limit=200&currency=usd&token=${mint}`, 9000);
    const candles = (o && o.data && o.data.attributes && o.data.attributes.ohlcv_list || [])
      .map(c => ({ t: c[0], o: +c[1], h: +c[2], l: +c[3], c: +c[4], v: +c[5] })).filter(c => c.c > 0).sort((a, b) => a.t - b.t);
    if (candles.length < 2) throw new Error('no history');
    const out = { mint, tf, candles, points: candles.map(c => [c.t * 1000, c.c]), pool: { address: pool.address, reserve: pool.reserve, volume: pool.volume, change: pool.change, tx: pool.tx }, at: Date.now() };
    cache.set(key, out);
    L.send(res, 200, out, `public, s-maxage=${ttl / 1000}, stale-while-revalidate=${ttl / 500}`);
  } catch (e) { L.send(res, 502, { error: String(e.message || e) }); }
};
