#!/usr/bin/env node
/**
 * Refresh the bundled FX snapshot (src/data/fx.json).
 *
 * Usage: npm run fx
 *
 * Uses the key-less open.er-api.com endpoint by default; set
 * EXCHANGERATE_API_KEY to use your exchangerate-api.com key instead.
 * Note: the app also fetches live FX at runtime — this snapshot is only the
 * offline fallback, so refreshing it occasionally is plenty.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const key = process.env.EXCHANGERATE_API_KEY
const url = key
  ? `https://v6.exchangerate-api.com/v6/${key}/latest/USD`
  : 'https://open.er-api.com/v6/latest/USD'

const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
if (!res.ok) {
  console.error(`FX request failed: HTTP ${res.status}`)
  process.exit(1)
}
const j = await res.json()
const rates = j.rates ?? j.conversion_rates
if (j.result !== 'success' || !rates || rates.USD !== 1) {
  console.error('FX response failed sanity checks (result/rates/USD===1):', j.result)
  process.exit(1)
}

const outPath = fileURLToPath(new URL('../src/data/fx.json', import.meta.url))
const date = j.time_last_update_utc ?? j.time_last_update_str ?? new Date().toUTCString()
writeFileSync(outPath, JSON.stringify({ base: 'USD', date, rates }, null, 2) + '\n')
console.log(`wrote ${outPath} — ${Object.keys(rates).length} rates, as of ${date}`)
