#!/usr/bin/env node
/**
 * Build src/data/prices.json from the raw research-workflow output.
 *
 * Usage: node scripts/build-dataset.mjs <raw-research.json> [generatedAt]
 *
 * Raw shape: [{ key, name, plan, countries: [{country, iso2, currency,
 * price_local, period, confidence, source?, notes?}], verdicts: [{iso2,
 * verdict, corrected_price?, corrected_currency?, corrected_period?, note?}] }]
 *
 * Verdict handling:
 *  - confirmed        → keep, verified: true
 *  - wrong_price      → apply correction, verified: true (corrected price came
 *                        from the independent check); without a corrected_price
 *                        drop the row — keeping a known-wrong price is worse
 *                        than missing a market
 *  - not_available    → drop the country
 *  - unverified       → keep, verified: false
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const [, , inPath, generatedAt] = process.argv
if (!inPath) {
  console.error('usage: node scripts/build-dataset.mjs <raw-research.json> [generatedAt]')
  process.exit(1)
}

const outPath = fileURLToPath(new URL('../src/data/prices.json', import.meta.url))
const raw = JSON.parse(readFileSync(inPath, 'utf8'))

const services = raw.map((s) => {
  const verdictByIso = Object.fromEntries(
    (s.verdicts ?? []).map((v) => [String(v.iso2 ?? '').toUpperCase(), v]),
  )
  const entries = []
  const seen = new Set()

  for (const c of s.countries ?? []) {
    const iso2 = String(c.iso2 ?? '').toUpperCase()
    if (!iso2 || seen.has(iso2)) continue
    if (typeof c.price_local !== 'number' || c.price_local <= 0) continue

    const v = verdictByIso[iso2]
    if (v?.verdict === 'not_available') continue

    let price = c.price_local
    let currency = String(c.currency ?? '').toUpperCase()
    let period = c.period === 'year' ? 'year' : 'month'
    let confidence = ['high', 'medium', 'low'].includes(c.confidence) ? c.confidence : 'medium'
    let verified = false

    if (v?.verdict === 'confirmed') {
      verified = true
    } else if (v?.verdict === 'wrong_price') {
      if (typeof v.corrected_price === 'number' && v.corrected_price > 0) {
        price = v.corrected_price
        if (v.corrected_currency) currency = String(v.corrected_currency).toUpperCase()
        if (v.corrected_period) period = v.corrected_period === 'year' ? 'year' : 'month'
        verified = true
      } else {
        continue // known-wrong price with no usable correction
      }
    }

    seen.add(iso2)
    entries.push({
      country: c.country,
      iso2,
      currency,
      price,
      period,
      confidence,
      verified,
      ...(c.notes ? { notes: c.notes } : {}),
    })
  }

  return { key: s.key, name: s.name, plan: s.plan, entries }
})

const dataset = { generatedAt: generatedAt ?? new Date().toISOString().slice(0, 10), services }
writeFileSync(outPath, JSON.stringify(dataset, null, 2) + '\n')
console.log(
  'wrote',
  outPath,
  '—',
  services.map((s) => `${s.key}:${s.entries.length}`).join(' '),
)
