// the latest real trades in a market's most liquid Solana pool (GeckoTerminal), newest first. Cached 10 s.
const L = require('./_lib');
const { GT, OK, topPool } = require('./_gt');
const cache = new Map();
module.exports = async (req, res) => {
  const mint = new URL(req.url, 'http://x').searchParams.get('mint');
  if (!OK.test(mint || '')) return L.send(res, 400, { error: 'mint required' });
  try {
    const hit = cache.get(mint); if (hit && Date.now() - hit.at < 10000) return L.send(res, 200, hit, 'public, s-maxage=10, stale-while-revalidate=20');
    const pool = await topPool(mint);
    const j = await L.getJSON(`${GT}/pools/${pool.address}/trades`, 9000);
    const trades = (j && j.data || []).slice(0, 60).map(d => {
      const a = d.attributes || {}, buy = String(a.to_token_address || '').endsWith(mint);
      return { t: Date.parse(a.block_timestamp), side: buy ? 'buy' : 'sell', amount: +(buy ? a.to_token_amount : a.from_token_amount), price: +(buy ? a.price_to_in_usd : a.price_from_in_usd), usd: +a.volume_in_usd, tx: a.tx_hash };
    }).filter(t => isFinite(t.t) && t.amount > 0 && t.price > 0);
    const out = { mint, pool: pool.address, trades, at: Date.now() };
    cache.set(mint, out);
    L.send(res, 200, out, 'public, s-maxage=10, stale-while-revalidate=20');
  } catch (e) { L.send(res, 502, { error: String(e.message || e) }); }
};
