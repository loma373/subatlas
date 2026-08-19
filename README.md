# SubAtlas 🌍

**Pay what the world pays.** The same subscription can cost 10× less across a
border — SubAtlas sweeps real per-country prices for popular subscriptions,
converts them to your home currency with live FX, and ranks every market
against the price you pay at home.

![](docs/screenshot.png)

## Services covered

YouTube Premium · Canva Pro · Adobe Creative Cloud (All Apps) · ChatGPT Plus ·
Microsoft 365 Personal · LinkedIn Premium Career · Super Duolingo

## Quick start

```sh
npm install
npm run dev
```

No API keys required — see `.env.example` for the two optional ones.

## How it works

- **Prices** are a curated snapshot (`src/data/prices.json`), compiled by a
  multi-agent web-research pipeline and independently spot-verified for each
  service's cheapest markets (the `verified` flag). Providers only show local
  prices to local IPs, so a curated-and-verified snapshot beats scraping.
- **FX** is fetched live at runtime from the key-less
  [open.er-api.com](https://www.exchangerate-api.com/docs/free) endpoint,
  cached for 12 h, with a bundled snapshot (`src/data/fx.json`) as offline
  fallback.
- **Home country** is auto-detected via key-less
  [ipapi.co](https://ipapi.co) → browser locale → manual picker; savings are
  computed against your home market's price (US price when the service has no
  home listing).
- Annual-only plans (e.g. Super Duolingo in most markets) are shown as
  monthly equivalents and tagged `yr`.

## Accounts & search history (optional)

Every completed scan is saved to **search history** (the `history` button in
the header) — click an entry to jump straight back to those results.

- **Signed out** (default): history lives on this device (localStorage).
- **Signed in**: history syncs to your account across devices. Sign-in is
  passwordless (email magic link) and entirely optional.

To enable accounts, create a free [Supabase](https://supabase.com) project,
run `supabase/schema.sql` in its SQL Editor (creates the `searches` table with
row-level security), and set `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` in
`.env` (see `.env.example`). Without those vars the sign-in button simply
doesn't render. On first sign-in, device history migrates into the account.

## Keeping the data fresh

Savings percentages are never stale — they're computed in the browser from
`prices × FX`, and FX is fetched live on every visit (12 h cache). Two scripts
cover the rest:

| What | Command | How often |
| --- | --- | --- |
| Bundled FX snapshot (offline fallback only) | `npm run fx` | occasionally |
| Price dataset | re-run research → `npm run dataset <raw.json> [YYYY-MM-DD]` | when providers re-price |

- `npm run fx` rewrites `src/data/fx.json` from the key-less FX endpoint
  (set `EXCHANGERATE_API_KEY` to use exchangerate-api.com instead).
- Prices can't be scraped from one IP (providers geo-fence their pricing), so
  the price refresh is agent-driven: ask Claude Code to run
  `scripts/research-prices.workflow.js` (a saved multi-agent research +
  adversarial-verification workflow), then feed its result JSON to
  `npm run dataset`. The builder applies verification verdicts: confirmed
  prices are flagged `verified`, corrected prices are replaced, unavailable
  markets are dropped.

## Notes

Buying a subscription at another country's price usually requires a VPN plus a
local payment method, and may breach the provider's terms of service. SubAtlas
is a research tool, not advice.
