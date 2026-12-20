import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, Loader2 } from 'lucide-react'
import { api } from '../lib/api'
import type { Scholarship } from '../lib/types'
import { extractErrorMessage, formatDate, formatINR, getDeadlineMeta } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'

const WINDOWS = [
  { label: 'Next 30 days', value: 30 },
  { label: 'Next 60 days', value: 60 },
  { label: 'Next 90 days', value: 90 },
  { label: 'Next 12 months', value: 365 },
]

export function DeadlinesPage() {
  const [days, setDays] = useState(90)
  const [items, setItems] = useState<Scholarship[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    api
      .get<Scholarship[]>('/api/scholarships/deadlines', { params: { days, limit: 50 } })
      .then((res) => {
        if (active) setItems(res.data)
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Could not load upcoming deadlines.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [days])

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-gradient-to-r from-amber-500 to-orange-600 p-8 text-white shadow-sm">
        <p className="text-xs font-bold tracking-widest text-amber-100 uppercase">
          Deadline Calendar
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Upcoming scholarship deadlines
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-amber-50 sm:text-base">
          Stay ahead of closing dates and prioritize urgent applications before submission portals
          close.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {WINDOWS.map((w) => (
          <button
            key={w.value}
            type="button"
            onClick={() => setDays(w.value)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              days === w.value
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {w.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 flex items-center justify-center py-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" /> Loading deadlines...
        </div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CalendarClock className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-base font-bold text-slate-900">
            No deadlines in this time window
          </p>
          <p className="mt-1 text-sm text-slate-500">Try expanding the window to 12 months.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {items.map((s) => {
            const meta = getDeadlineMeta(s.application_deadline)
            return (
              <div
                key={s.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        meta.tone === 'urgent'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : meta.tone === 'soon'
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {meta.label}
                    </span>
                    <StatusBadge label={s.verification_status} />
                    <span className="text-xs font-semibold text-slate-500">
                      {s.education_level}
                    </span>
                  </div>
                  <Link
                    to={`/scholarships/${s.id}`}
                    className="mt-2 block text-lg font-bold text-slate-900 hover:text-blue-600"
                  >
                    {s.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {s.organization} · {s.eligible_states || 'All India'}
                  </p>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-5 sm:flex-col sm:items-end sm:gap-1.5">
                  <p className="text-lg font-extrabold text-blue-600">{formatINR(s.amount)}</p>
                  <p className="text-xs font-semibold text-slate-600">
                    Due {formatDate(s.application_deadline)}
                  </p>
                  <Link
                    to={`/scholarships/${s.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                  >
                    View & Track <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
