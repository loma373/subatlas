export function fmtMoney(value: number, currency: string, opts?: { approx?: boolean }): string {
  const digits = Math.abs(value) >= 100 ? 0 : 2
  let s: string
  try {
    s = new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    }).format(value)
  } catch {
    s = `${value.toFixed(digits)} ${currency}`
  }
  return opts?.approx ? `≈${s}` : s
}

/**
 * Format a savings fraction (1 − price/baseline) as a signed percentage.
 * Positive savings → "−63%" (you pay 63% less); negative → "+12%".
 */
export function fmtSaving(saving: number): string {
  const pct = Math.round(Math.abs(saving) * 100)
  return `${saving >= 0 ? '−' : '+'}${pct}%`
}

export function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d}d ago`
  return new Date(ts).toLocaleDateString()
}
