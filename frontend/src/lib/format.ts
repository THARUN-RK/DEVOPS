import { API_URL, ApiNotConfiguredError, IS_API_CONFIGURED } from './api'

export { formatDate, formatINR, getDaysLeft, getDeadlineMeta, isValidProductionApiUrl } from './formatUtils'

export function extractErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (err instanceof ApiNotConfiguredError || !IS_API_CONFIGURED) {
    return 'Backend API URL is not configured for this deployment. Set the VITE_API_URL repository variable to your Render backend URL and redeploy.'
  }

  if (typeof err === 'object' && err !== null) {
    const axiosLike = err as {
      code?: string
      message?: string
      response?: { status?: number; data?: { detail?: unknown } }
    }
    const status = axiosLike.response?.status
    const detail = axiosLike.response?.data?.detail

    if (typeof detail === 'string' && detail.trim()) return detail
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string; loc?: string[] }
      const field = first.loc && first.loc.length > 1 ? `${first.loc[first.loc.length - 1]}: ` : ''
      return `${field}${first.msg || fallback}`
    }

    if (axiosLike.code === 'ECONNABORTED' || axiosLike.message?.toLowerCase().includes('timeout')) {
      return `The ScholarConnect API (${API_URL}) timed out. If hosted on Render free tier, it may still be waking up — please retry in 30 seconds.`
    }
    if (status === 502 || status === 503 || status === 504) {
      return `The ScholarConnect API is starting up or temporarily unavailable (HTTP ${status}). Please wait a moment and try again.`
    }
    if (axiosLike.code === 'ERR_NETWORK' || axiosLike.message?.toLowerCase().includes('network error')) {
      return `Unable to reach the ScholarConnect API server at ${API_URL}. Verify the backend is live and allows CORS from ${window.location.origin}.`
    }
  }

  if (err instanceof Error && err.message) {
    return err.message
  }
  return fallback
}
