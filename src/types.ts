export type Period = 'month' | 'year'
export type Confidence = 'high' | 'medium' | 'low'

export interface PriceEntry {
  country: string
  iso2: string
  currency: string
  /** Recurring price in local currency for `period` */
  price: number
  period: Period
  confidence: Confidence
  /** True when an independent verification pass confirmed (or corrected) this price */
  verified: boolean
  notes?: string
}

export interface Service {
  key: string
  name: string
  plan: string
  entries: PriceEntry[]
}

export interface Dataset {
  generatedAt: string
  services: Service[]
}

export interface Fx {
  base: string
  date: string
  rates: Record<string, number>
  /** True when rates were fetched live this session (vs the bundled snapshot) */
  live: boolean
}
