// builds a swap for the connected wallet: a fresh Jupiter quote, then Jupiter's own swap transaction for that address.
// Nothing is signed or sent here: the transaction goes back to the page and the wallet shows it before signing.
const L = require('./_lib');
const { rpc } = require('./_rpc');
const OK = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
module.exports = async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x'), g = k => u.searchParams.get(k);
    const inM = g('in'), outM = g('out'), amt = g('amount'), user = g('user');
    const slip = Math.max(10, Math.min(1500, parseInt(g('slip'), 10) || 50));   // basis points; memecoins need more room than stocks
    if (![inM, outM, user].every(v => OK.test(v || '')) || !/^\d{1,20}$/.test(amt || '') || amt === '0') return L.send(res, 400, { error: 'in, out, amount and user are required' });
    const q = await L.getJSON(`${L.JUP}/swap/v1/quote?inputMint=${inM}&outputMint=${outM}&amount=${amt}&slippageBps=${slip}`, 9000);
    if (!q || !q.outAmount) throw new Error('No route for this amount');
    const r = await L.fetchT(`${L.JUP}/swap/v1/swap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      quoteResponse: q, userPublicKey: user, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1000000, priorityLevel: 'high' } } }) }, 12000);
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || !j.swapTransaction) throw new Error((j && (j.error || j.message)) || 'Jupiter could not build this swap');
    const out = { tx: j.swapTransaction, lastValidBlockHeight: j.lastValidBlockHeight, inAmount: q.inAmount, outAmount: q.outAmount, minOut: q.otherAmountThreshold, priceImpactPct: +q.priceImpactPct || 0 };
    if (g('sim') === '1') {   // dry run on mainnet, no signature: proves the transaction would land
      const s = await rpc('simulateTransaction', [j.swapTransaction, { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'processed' }], 9000);
      out.sim = { err: s.value.err, units: s.value.unitsConsumed, logs: (s.value.logs || []).slice(-4) };
    }
    L.send(res, 200, out);
  } catch (e) { L.send(res, 502, { error: String(e.message || e) }); }
};
