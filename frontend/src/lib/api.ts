import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'

/**
 * Same-origin API client. Laravel Sanctum authenticates the SPA with its session cookie;
 * axios copies the XSRF-TOKEN cookie into the X-XSRF-TOKEN header on every write.
 */
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
})

let csrf: Promise<unknown> | null = null

export function ensureCsrfCookie(force = false) {
  if (force || !csrf) {
    csrf = axios.get('/sanctum/csrf-cookie', { withCredentials: true }).catch((e) => {
      csrf = null
      throw e
    })
  }
  return csrf
}

const WRITES = new Set(['post', 'put', 'patch', 'delete'])

api.interceptors.request.use(async (config) => {
  if (WRITES.has((config.method ?? 'get').toLowerCase())) await ensureCsrfCookie()
  return config
})

// An expired CSRF token (419) gets one fresh cookie and one retry.
api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined
  if (error.response?.status === 419 && config && !config._retried) {
    config._retried = true
    await ensureCsrfCookie(true)
    return api(config)
  }
  throw error
})

type LaravelError = { message?: string; errors?: Record<string, string[]> }

export function isApiError(e: unknown, status?: number): e is AxiosError<LaravelError> {
  return axios.isAxiosError(e) && (status === undefined || e.response?.status === status)
}

/** A sentence to show the user for any failed request. */
export function errorMessage(e: unknown): string {
  if (isApiError(e)) {
    if (!e.response) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'
    const data = e.response.data
    const firstField = data?.errors && Object.values(data.errors)[0]?.[0]
    if (e.response.status === 422 && firstField) return firstField
    if (data?.message) return data.message
    if (e.response.status >= 500) return 'Terjadi kesalahan di server. Coba lagi beberapa saat lagi.'
  }
  return 'Terjadi kesalahan. Coba lagi.'
}

/**
 * Copies Laravel's 422 field errors onto a react-hook-form form. Returns true if any field
 * error was applied; otherwise sets a root error with the general message.
 */
export function applyServerErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>, fields: readonly Path<T>[]) {
  const errors = isApiError(e, 422) ? e.response?.data?.errors : undefined
  let applied = false
  if (errors) {
    for (const [key, messages] of Object.entries(errors)) {
      if ((fields as readonly string[]).includes(key)) {
        setError(key as Path<T>, { type: 'server', message: messages[0] })
        applied = true
      }
    }
  }
  if (!applied) setError('root.server' as Path<T>, { type: 'server', message: errorMessage(e) })
  return applied
}
