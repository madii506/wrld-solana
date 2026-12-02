// the world's markets on Solana: tokenized stocks and indexes (xStocks), gold, the euro and crypto.
// Prices and liquidity from Jupiter's price API; names and icons from Jupiter's token list.
const L = require('./_lib');
const LIST = [
  ['NVDAx', 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh'], ['AAPLx', 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp'], ['TSLAx', 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB'],
  ['MSFTx', 'XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX'], ['GOOGLx', 'XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN'], ['AMZNx', 'Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg'],
  ['METAx', 'Xsa62P5mvPszXL1krVUnU5ar38bBSVcWAB6fmPCo5Zu'], ['COINx', 'Xs7ZdzSHLU9ftNJsii5fCeJhoRWSC32SQGzGQtePxNu'], ['SPYx', 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W'],
  ['QQQx', 'Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ'], ['GLDx', 'Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re'], ['XAUt0', 'AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P'],
  ['SLVx', 'XsxAd6okt8y1RRK6gNg7iJaqiWNiq5Md5EDf3ZrF2dm'], ['EURC', 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr'], ['SOL', 'So11111111111111111111111111111111111111112'],
  ['cbBTC', 'cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij'], ['ETH', '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs']];
let meta = null, metaAt = 0, last = null, lastAt = 0;
async function getMeta() {
  if (meta && Date.now() - metaAt < 6 * 3600e3) return meta;
  const m = {};
  try { for (const t of await L.getJSON(L.JUP + '/tokens/v2/search?query=' + LIST.map(x => x[1]).join(','), 9000)) m[t.id] = { name: t.name, icon: t.icon || null }; } catch (e) {}
  if (Object.keys(m).length) { meta = m; metaAt = Date.now(); }
  return m;
}
module.exports = async (req, res) => {
  try {
    if (last && Date.now() - lastAt < 15000) return L.send(res, 200, last, 'public, s-maxage=15, stale-while-revalidate=30');
    const [m, px] = await Promise.all([getMeta(), L.prices(LIST.map(x => x[1]))]);
    const markets = LIST.map(([sym, mint]) => ({ sym, mint, name: (m[mint] || {}).name || null, icon: (m[mint] || {}).icon || null,
      price: px[mint] ? px[mint].price : null, ch24: px[mint] ? px[mint].ch24 : null, liq: px[mint] ? px[mint].liq : null}))
      .filter(x => x.price != null);
    if (!markets.length) throw new Error('no prices');
    last = { markets, at: Date.now(), source: 'jupiter' }; lastAt = Date.now();
    L.send(res, 200, last, 'public, s-maxage=15, stale-while-revalidate=30');
  } catch (e) { L.send(res, 502, { error: String(e.message || e), markets: [] }); }
};
