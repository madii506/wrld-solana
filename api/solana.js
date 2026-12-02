// Solana's own pulse, live from a public RPC: transactions per second (recent performance samples), the current slot
// and the epoch's progress. Cached for 20 seconds.
const L = require('./_lib');
const RPCS = () => [process.env.RPC_URL, 'https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'].filter(Boolean);
async function rpc(method, params = []) {
  let last;
  for (const url of RPCS()) {
    try {
      const r = await L.fetchT(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }, 7000);
      const j = await r.json(); if (j.error) throw new Error(j.error.message || 'rpc error'); return j.result;
    } catch (e) { last = e; }
  }
  throw last || new Error('no rpc');
}
let last = null, lastAt = 0;
module.exports = async (req, res) => {
  try {
    if (!last || Date.now() - lastAt > 20000) {
      const [perf, ep] = await Promise.all([rpc('getRecentPerformanceSamples', [6]), rpc('getEpochInfo')]);
      const tx = perf.reduce((a, s) => a + s.numTransactions, 0), secs = perf.reduce((a, s) => a + s.samplePeriodSecs, 0);
      last = { tps: secs ? tx / secs : null, slot: ep.absoluteSlot, epoch: ep.epoch, epochPct: ep.slotsInEpoch ? ep.slotIndex / ep.slotsInEpoch * 100 : null, at: Date.now() };
      lastAt = Date.now();
    }
    L.send(res, 200, last, 'public, s-maxage=20, stale-while-revalidate=40');
  } catch (e) { L.send(res, 502, { error: String(e.message || e) }); }
};
