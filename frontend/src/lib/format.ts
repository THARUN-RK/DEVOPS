export function formatINR(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return '—'
  return `₹${Number(amount).toLocaleString('en-IN')}`
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Rolling / TBA'
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function getDaysLeft(value: string | null | undefined): number | null {
  if (!value) return null
  const target = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(target.getTime())) return null
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

export function getDeadlineMeta(value: string | null | undefined): {
  label: string
  tone: 'urgent' | 'soon' | 'normal' | 'closed' | 'none'
} {
  const days = getDaysLeft(value)
  if (days === null) return { label: 'Open / TBA', tone: 'none' }
  if (days < 0) return { label: 'Closed', tone: 'closed' }
  if (days === 0) return { label: 'Due today', tone: 'urgent' }
  if (days <= 14) return { label: `${days}d left`, tone: 'urgent' }
  if (days <= 45) return { label: `${days}d left`, tone: 'soon' }
  return { label: `${days}d left`, tone: 'normal' }
}

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const res = (err as { response?: { data?: { detail?: unknown } } }).response
    const detail = res?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string; loc?: string[] }
      const field = first.loc && first.loc.length > 1 ? `${first.loc[first.loc.length - 1]}: ` : ''
      return `${field}${first.msg || fallback}`
    }
  }
  if (err instanceof Error && err.message) {
    if (err.message.toLowerCase().includes('network error')) {
      return 'Unable to reach the ScholarConnect API server. Please ensure the backend is running.'
    }
    return err.message
  }
  return fallback
}
