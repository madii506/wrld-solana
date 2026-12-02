// shared helpers for the serverless functions (Vercel, Node 20+): timeouts, JSON replies, Jupiter reads
async function fetchT(url, opts = {}, ms = 8000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opts, signal: c.signal, headers: { accept: 'application/json', ...(opts.headers || {}) } }); } finally { clearTimeout(t); }
}
function send(res, code, body, cache = 'no-store') {
  res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', cache);
  res.end(JSON.stringify(body));
}
async function getJSON(url, ms) { const r = await fetchT(url, {}, ms); const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && (j.error || j.message)) || 'http ' + r.status); return j; }
const JUP = 'https://lite-api.jup.ag';
async function prices(mints) {
  const out = {};
  for (let i = 0; i < mints.length; i += 50) {
    const j = await getJSON(JUP + '/price/v3?ids=' + mints.slice(i, i + 50).join(','), 9000);
    for (const [m, v] of Object.entries(j || {})) if (v && v.usdPrice) out[m] = { price: v.usdPrice, ch24: typeof v.priceChange24h === 'number' ? v.priceChange24h : null, liq: typeof v.liquidity === 'number' ? v.liquidity : null };
  }
  return out;
}
module.exports = { fetchT, send, getJSON, prices, JUP };
