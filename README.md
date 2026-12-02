# WRLD — private trading on Solana. Worldwide markets, 24/7.

Static site + three Vercel functions. No build step.

## Pages
- `/` — intro film (letterboxed, live captions, ENTER), live WebGL Earth hero, ticker, 12 exchange clocks, 24h session line, live day/night map, markets board, how it works, why Solana (live TPS, slot, epoch), $WRLD, explore, FAQ.
- `/markets` — every market, live, sortable, searchable, one-click Solana swap per market.
- `/trade` — live quote for any market in SOL across every Solana pool (read-only).
- `/sessions` — next ten bells in the visitor's time zone, today's sessions, weekend countdown, 24h line, clocks.
- `/world` — live 3D Earth lit by the real sun, drag to turn, exchanges list.
- `/privacy`, `/docs`, `/404`.

## Data (all live, a dash when a source is down)
- `api/markets.js` — Jupiter price v3 (+ token names/icons); cached 15 s.
- `api/solana.js` — public Solana RPC: TPS, slot, epoch; cached 20 s.
- `api/quote.js` — Jupiter quote API, best route across Solana.
- Exchange hours and the sun are computed in the browser (no holidays).

## Config
`assets/js/core.js` → `CONFIG.ca` (the CA pill, Buy, Chart appear only when set) and `CONFIG.x` (X button).

## Local
`MOCK=1 node dev/server.cjs` serves the site with recorded fixtures in `dev/fixtures/` (real reads from 2 Dec 2026, for screenshots only — never deployed as data).
