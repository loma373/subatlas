import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Null when Supabase isn't configured — the app then hides sign-in entirely
 * and keeps search history on-device. No network calls are ever made.
 */
export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null

export const authEnabled = supabase !== null

export type { User }
