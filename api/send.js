// relays a transaction the wallet already signed (for wallets that sign but do not send). It cannot change it.
const L = require('./_lib');
const { rpc } = require('./_rpc');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'POST a signed transaction' });
  try {
    let body = ''; for await (const c of req) { body += c; if (body.length > 20000) throw new Error('too large'); }
    const tx = (JSON.parse(body || '{}').tx || '');
    if (!/^[A-Za-z0-9+/=]{100,4000}$/.test(tx)) return L.send(res, 400, { error: 'signed transaction (base64) required' });
    const sig = await rpc('sendTransaction', [tx, { encoding: 'base64', maxRetries: 3, preflightCommitment: 'confirmed' }], 12000);
    L.send(res, 200, { sig });
  } catch (e) { L.send(res, 502, { error: String(e.message || e) }); }
};
