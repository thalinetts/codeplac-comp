import { localApi } from './localApi'
import { createSupabaseApi } from './supabaseApi'
import type { Api } from './types'

/** Aceita a URL com caminho extra (ex.: ".../rest/v1/") e fica só com https://<projeto>.supabase.co */
function projectUrl(raw: string | undefined) {
  const value = raw?.trim()
  if (!value) return undefined
  try {
    return new URL(value.includes('://') ? value : `https://${value}`).origin
  } catch {
    return undefined
  }
}

const url = projectUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined)
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim()

/** true quando o Supabase não está configurado (usa o localStorage do navegador). */
export const isDemoMode = !url || !key

export const api: Api = url && key ? createSupabaseApi(url, key) : localApi
