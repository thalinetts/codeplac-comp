import { createHttpApi } from './httpApi'
import { localApi } from './localApi'
import type { Api } from './types'

const url = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')

/** true quando não há backend configurado (usa o localStorage do navegador). */
export const isDemoMode = !url

export const api: Api = url ? createHttpApi(url) : localApi
