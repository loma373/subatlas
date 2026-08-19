import snapshot from '../data/fx.json'
import type { Fx } from '../types'

const CACHE_KEY = 'subatlas.fx.v1'
const CACHE_TTL_MS = 12 * 60 * 60 * 1000 // 12h

interface CachedFx {
  fetchedAt: number
  date: string
  rates: Record<string, number>
}

function fromSnapshot(): Fx {
  return { base: 'USD', date: snapshot.date, rates: snapshot.rates, live: false }
}

/**
 * Live FX with layered fallbacks: fresh localStorage cache → key-less
 * open.er-api.com (or exchangerate-api.com when a key is configured) →
 * bundled snapshot.
 */
export async function loadFx(): Promise<Fx> {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (raw) {
      const cached = JSON.parse(raw) as CachedFx
      if (Date.now() - cached.fetchedAt < CACHE_TTL_MS && cached.rates?.USD === 1) {
        return { base: 'USD', date: cached.date, rates: cached.rates, live: true }
      }
    }
  } catch {
    /* corrupt cache — fall through */
  }

  try {
    const key = import.meta.env.VITE_EXCHANGERATE_API_KEY as string | undefined
    const url = key
      ? `https://v6.exchangerate-api.com/v6/${key}/latest/USD`
      : 'https://open.er-api.com/v6/latest/USD'
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
    if (res.ok) {
      const j = await res.json()
      const rates: Record<string, number> | undefined = j.rates ?? j.conversion_rates
      if (rates && rates.USD === 1) {
        const date: string = j.time_last_update_utc ?? j.time_last_update_str ?? 'today'
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), date, rates } satisfies CachedFx))
        } catch {
          /* storage full/blocked — non-fatal */
        }
        return { base: 'USD', date, rates, live: true }
      }
    }
  } catch {
    /* offline / blocked — fall through to snapshot */
  }

  return fromSnapshot()
}

export const fxSnapshot: Fx = fromSnapshot()
