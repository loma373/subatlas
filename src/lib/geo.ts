import { COUNTRIES } from '../data/countries'

/**
 * Best-effort home-country detection: IP geolocation (key-less ipapi.co,
 * ~4s budget) → browser locale region → null. Only returns countries we
 * actually know about.
 */
export async function detectCountry(): Promise<string | null> {
  try {
    const key = import.meta.env.VITE_IPAPI_KEY as string | undefined
    const url = key ? `https://ipapi.co/json/?key=${key}` : 'https://ipapi.co/json/'
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) })
    if (res.ok) {
      const j = await res.json()
      const code = typeof j?.country_code === 'string' ? j.country_code.toUpperCase() : null
      if (code && COUNTRIES[code]) return code
    }
  } catch {
    /* offline / adblocked — fall through */
  }

  try {
    const region = new Intl.Locale(navigator.language).maximize().region
    if (region && COUNTRIES[region]) return region
  } catch {
    /* unsupported locale API */
  }

  return null
}
