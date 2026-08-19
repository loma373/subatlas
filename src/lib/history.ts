import { supabase } from './auth'

export interface SearchRecord {
  id: string
  /** epoch ms */
  at: number
  serviceKey: string
  serviceName: string
  homeIso2: string
  cheapestIso2: string
  cheapestCountry: string
  /** fraction vs baseline (0 when home is already cheapest); null if no baseline */
  saving: number | null
  /** cheapest market's monthly price converted to home currency */
  homeMonthly: number
  homeCurrency: string
}

const LOCAL_KEY = 'subatlas.history.v1'
const LIMIT = 50

interface CloudRow {
  id: string
  created_at: string
  service_key: string
  service_name: string
  home_iso2: string
  cheapest_iso2: string
  cheapest_country: string
  saving: number | null
  home_monthly: number
  home_currency: string
}

function rowToRecord(r: CloudRow): SearchRecord {
  return {
    id: r.id,
    at: Date.parse(r.created_at),
    serviceKey: r.service_key,
    serviceName: r.service_name,
    homeIso2: r.home_iso2,
    cheapestIso2: r.cheapest_iso2,
    cheapestCountry: r.cheapest_country,
    saving: r.saving,
    homeMonthly: r.home_monthly,
    homeCurrency: r.home_currency,
  }
}

function recordToRow(r: SearchRecord, userId: string): CloudRow & { user_id: string } {
  return {
    id: r.id,
    user_id: userId,
    created_at: new Date(r.at).toISOString(),
    service_key: r.serviceKey,
    service_name: r.serviceName,
    home_iso2: r.homeIso2,
    cheapest_iso2: r.cheapestIso2,
    cheapest_country: r.cheapestCountry,
    saving: r.saving,
    home_monthly: r.homeMonthly,
    home_currency: r.homeCurrency,
  }
}

function readLocal(): SearchRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeLocal(records: SearchRecord[]): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(records.slice(0, LIMIT)))
  } catch {
    /* storage unavailable — history just won't persist */
  }
}

/** Newest first. Cloud when signed in, device otherwise. */
export async function loadHistory(userId: string | null): Promise<SearchRecord[]> {
  if (userId && supabase) {
    const { data, error } = await supabase
      .from('searches')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(LIMIT)
    if (error || !data) return []
    return data.map(rowToRecord)
  }
  return readLocal()
}

function newId(): string {
  // crypto.randomUUID only exists in secure contexts (https/localhost).
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`
}

/** Resolves only once the record is actually persisted; rejects otherwise. */
export async function addSearch(
  userId: string | null,
  r: Omit<SearchRecord, 'id' | 'at'>,
): Promise<SearchRecord> {
  const record: SearchRecord = { ...r, id: newId(), at: Date.now() }
  if (userId && supabase) {
    const { error } = await supabase.from('searches').insert(recordToRow(record, userId))
    if (error) throw error
  } else {
    writeLocal([record, ...readLocal()])
  }
  return record
}

export async function clearHistory(userId: string | null): Promise<void> {
  if (userId && supabase) {
    await supabase.from('searches').delete().eq('user_id', userId)
  } else {
    writeLocal([])
  }
}

/** One-time on sign-in: push device history to the account, then clear it. */
export async function migrateLocalToCloud(userId: string): Promise<void> {
  if (!supabase) return
  const local = readLocal()
  if (local.length === 0) return
  const { error } = await supabase.from('searches').insert(local.map((r) => recordToRow(r, userId)))
  if (!error) writeLocal([])
}
