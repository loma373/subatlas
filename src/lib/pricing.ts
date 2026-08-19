import type { Fx, PriceEntry, Service } from '../types'
import { COUNTRIES } from '../data/countries'

export interface Ranked extends PriceEntry {
  usdMonthly: number
  homeMonthly: number
  /** 1 − price/baseline. Positive = cheaper than baseline. Null when no baseline exists. */
  saving: number | null
  isHome: boolean
}

export interface Ranking {
  /** Sorted cheapest → priciest (USD-normalized monthly equivalent) */
  entries: Ranked[]
  /** ISO2 whose price is the comparison baseline (home when available, else US, else priciest) */
  baselineIso2: string | null
  baselineIsHome: boolean
  homeCurrency: string
}

export function monthlyLocal(e: PriceEntry): number {
  return e.period === 'year' ? e.price / 12 : e.price
}

export function rankService(service: Service, homeIso2: string, fx: Fx): Ranking {
  // If the live FX response is missing the home currency, fall back to USD
  // for BOTH label and rate — never render USD magnitudes under another symbol.
  let homeCurrency = COUNTRIES[homeIso2]?.currency ?? 'USD'
  if (fx.rates[homeCurrency] == null) homeCurrency = 'USD'
  const homeRate = fx.rates[homeCurrency] ?? 1

  const entries: Ranked[] = service.entries
    .filter((e) => fx.rates[e.currency] != null && e.price > 0)
    .map((e) => {
      const usdMonthly = monthlyLocal(e) / fx.rates[e.currency]
      return {
        ...e,
        usdMonthly,
        homeMonthly: usdMonthly * homeRate,
        saving: null,
        isHome: e.iso2 === homeIso2,
      }
    })
    .sort((a, b) => a.usdMonthly - b.usdMonthly)

  const baseline =
    entries.find((e) => e.iso2 === homeIso2) ??
    entries.find((e) => e.iso2 === 'US') ??
    entries[entries.length - 1] ??
    null

  if (baseline) {
    for (const e of entries) e.saving = 1 - e.usdMonthly / baseline.usdMonthly
  }

  return {
    entries,
    baselineIso2: baseline?.iso2 ?? null,
    baselineIsHome: baseline?.iso2 === homeIso2,
    homeCurrency,
  }
}
