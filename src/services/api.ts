import { localApi } from './localApi'
import { createSupabaseApi } from './supabaseApi'
import type { Api } from './types'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim()

/** true quando o Supabase não está configurado (usa o localStorage do navegador). */
export const isDemoMode = !url || !key

export const api: Api = url && key ? createSupabaseApi(url, key) : localApi
