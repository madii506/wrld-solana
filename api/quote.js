// a live quote for any WRLD market, read from Jupiter's quote API: the best route across Solana's pools.
// Read-only: nothing is signed or sent here.
const L = require('./_lib');
const OK = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
module.exports = async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x'), inM = u.searchParams.get('in'), outM = u.searchParams.get('out'), amt = u.searchParams.get('amount');
    const slip = Math.max(10, Math.min(1500, parseInt(u.searchParams.get('slip'), 10) || 50));   // basis points; memecoins need more room than stocks
    if (!OK.test(inM || '') || !OK.test(outM || '') || !/^\d{1,20}$/.test(amt || '') || amt === '0') return L.send(res, 400, { error: 'in, out and a whole-number amount are required' });
    const q = await L.getJSON(`${L.JUP}/swap/v1/quote?inputMint=${inM}&outputMint=${outM}&amount=${amt}&slippageBps=${slip}`, 9000);
    if (!q || !q.outAmount) throw new Error('no route');
    L.send(res, 200, { inAmount: q.inAmount, outAmount: q.outAmount, minOut: q.otherAmountThreshold, priceImpactPct: +q.priceImpactPct || 0, usd: q.swapUsdValue ? +q.swapUsdValue : null, slip,
      hops: (q.routePlan || []).map(r => ({ in: r.swapInfo && r.swapInfo.inputMint, out: r.swapInfo && r.swapInfo.outputMint, percent: r.percent })), at: Date.now() }, 'no-store');
  } catch (e) { L.send(res, 502, { error: String(e.message || e) }); }
};
