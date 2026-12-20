import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')

// Only fall back to localhost during local Vite development (`npm run dev`).
// Production builds MUST provide VITE_API_URL at build time.
export const API_URL = import.meta.env.DEV ? rawApiUrl || 'http://localhost:8000' : rawApiUrl

export const IS_API_CONFIGURED = Boolean(API_URL) && (
  import.meta.env.DEV || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(API_URL)
)

export const TOKEN_KEY = 'sc_token'
export const USER_KEY = 'sc_user'

export class ApiNotConfiguredError extends Error {
  constructor() {
    super(
      'Backend API URL is not configured for this production build. Set the GitHub Actions variable VITE_API_URL to your deployed Render backend URL and redeploy.',
    )
    this.name = 'ApiNotConfiguredError'
  }
}

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
}

export const api = axios.create({
  baseURL: API_URL || undefined,
  // Allow up to 60s so Render free-tier services have time to wake from sleep.
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  if (!IS_API_CONFIGURED) {
    return Promise.reject(new ApiNotConfiguredError())
  }
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error?.config as RetriableConfig | undefined
    const status = error?.response?.status
    const url = config?.url || ''

    // Retry idempotent GET requests once on transient Render cold-start / gateway errors.
    const isGet = (config?.method || 'get').toLowerCase() === 'get'
    const isTransient =
      error.code === 'ECONNABORTED' ||
      error.code === 'ERR_NETWORK' ||
      status === 502 ||
      status === 503 ||
      status === 504

    if (config && isGet && isTransient && !config._retried && IS_API_CONFIGURED) {
      config._retried = true
      await new Promise((resolve) => window.setTimeout(resolve, 2000))
      return api.request(config)
    }

    if (status === 401 && !url.includes('/api/auth/login') && !url.includes('/api/auth/register')) {
      unauthorizedHandler?.()
    }
    return Promise.reject(error)
  },
)
