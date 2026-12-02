// GeckoTerminal reads for Solana: a market's most liquid pool (cached 10 min), its candles and its latest trades.
const L = require('./_lib');
const GT = 'https://api.geckoterminal.com/api/v2/networks/solana';
const OK = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const pools = new Map();
async function topPool(mint) {
  const hit = pools.get(mint); if (hit && Date.now() - hit.at < 600000) return hit;
  const j = await L.getJSON(`${GT}/tokens/${mint}/pools?page=1`, 8000);
  // the pool where the market really trades: most 24h volume (listed liquidity can be spoofed by spam pools)
  const vol = x => +((x.attributes || {}).volume_usd || {}).h24 || 0;
  const p = (j && j.data || []).slice().sort((x, y) => vol(y) - vol(x))[0]; if (!p) throw new Error('no pool');
  const a = p.attributes || {}, tx = a.transactions || {}, n = v => (v == null ? null : +v);
  const out = {
    at: Date.now(), address: a.address, reserve: n(a.reserve_in_usd),
    volume: { m5: n(a.volume_usd && a.volume_usd.m5), h1: n(a.volume_usd && a.volume_usd.h1), h24: n(a.volume_usd && a.volume_usd.h24) },
    change: { m5: n(a.price_change_percentage && a.price_change_percentage.m5), h1: n(a.price_change_percentage && a.price_change_percentage.h1), h6: n(a.price_change_percentage && a.price_change_percentage.h6), h24: n(a.price_change_percentage && a.price_change_percentage.h24) },
    tx: { h1: tx.h1 ? { buys: tx.h1.buys, sells: tx.h1.sells } : null, h24: tx.h24 ? { buys: tx.h24.buys, sells: tx.h24.sells } : null },
  };
  pools.set(mint, out); return out;
}
module.exports = { GT, OK, topPool };
