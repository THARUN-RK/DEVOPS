export function formatINR(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return '—'
  if (Number(amount) === 0) return 'Fee Reimbursement / Variable'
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

export function getDaysLeft(value: string | null | undefined, nowDate?: Date): number | null {
  if (!value) return null
  const target = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(target.getTime())) return null
  const now = nowDate ? new Date(nowDate.getTime()) : new Date()
  now.setHours(0, 0, 0, 0)
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

export function getDeadlineMeta(
  value: string | null | undefined,
  nowDate?: Date,
): {
  label: string
  tone: 'urgent' | 'soon' | 'normal' | 'closed' | 'none'
} {
  const days = getDaysLeft(value, nowDate)
  if (days === null) return { label: 'Open / TBA', tone: 'none' }
  if (days < 0) return { label: 'Closed', tone: 'closed' }
  if (days === 0) return { label: 'Due today', tone: 'urgent' }
  if (days <= 14) return { label: `${days}d left`, tone: 'urgent' }
  if (days <= 45) return { label: `${days}d left`, tone: 'soon' }
  return { label: `${days}d left`, tone: 'normal' }
}

export function isValidProductionApiUrl(url: string): boolean {
  const trimmed = url.trim()
  if (!trimmed) return false
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(trimmed)) return false
  return /^https?:\/\/.+/i.test(trimmed)
}
