import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Bookmark, Calendar, Check, CheckCircle2, MapPin } from 'lucide-react'
import type { Scholarship } from '../lib/types'
import { extractErrorMessage, formatDate, formatINR, getDeadlineMeta } from '../lib/format'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'
import { StatusBadge } from './StatusBadge'

export function ScholarshipCard({
  scholarship,
  hint,
  matchReasons,
  onSavedChange,
}: {
  scholarship: Scholarship
  hint?: string
  matchReasons?: string[]
  onSavedChange?: (id: number, saved: boolean) => void
}) {
  const { user, savedIds, toggleSave } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)

  const isSaved = savedIds.has(scholarship.id)
  const deadline = getDeadlineMeta(scholarship.application_deadline)
  const badgeTone =
    deadline.tone === 'urgent'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : deadline.tone === 'soon'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : deadline.tone === 'closed'
          ? 'bg-slate-200 text-slate-600 border-slate-300'
          : 'bg-slate-100 text-slate-600 border-slate-200'

  const handleSave = async () => {
    if (!user) {
      showToast('Please sign in to save scholarships.', 'info')
      navigate('/login', { state: { from: location.pathname + location.search } })
      return
    }
    setBusy(true)
    try {
      const outcome = await toggleSave(scholarship.id)
      onSavedChange?.(scholarship.id, outcome === 'saved')
      showToast(
        outcome === 'saved' ? 'Saved to your shortlist.' : 'Removed from saved scholarships.',
        'success',
      )
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not update saved scholarship.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={scholarship.provider_type || 'Government'} />
          <StatusBadge label={scholarship.verification_status} />
          {hint && <StatusBadge label={hint} />}
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={busy}
          title={isSaved ? 'Remove bookmark' : 'Save scholarship'}
          aria-label={isSaved ? 'Remove bookmark' : 'Save scholarship'}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
            isSaved
              ? 'border-blue-200 bg-blue-50 text-blue-600'
              : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600'
          } disabled:opacity-50`}
        >
          {isSaved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        </button>
      </div>

      <Link to={`/scholarships/${scholarship.id}`} className="mt-4 block">
        <h3 className="line-clamp-2 text-lg font-bold tracking-tight text-slate-900 transition group-hover:text-blue-600">
          {scholarship.title}
        </h3>
      </Link>
      <p className="mt-1 text-xs font-semibold text-slate-500">
        {scholarship.organization}
        {scholarship.official_source ? ` · ${scholarship.official_source}` : ''}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Award</p>
          <p className="text-lg font-extrabold text-blue-600">{formatINR(scholarship.amount)}</p>
        </div>
        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
          {scholarship.education_level}
        </span>
      </div>

      <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
        {scholarship.description}
      </p>

      {matchReasons && matchReasons.length > 0 && (
        <div className="mt-3 space-y-1 rounded-xl border border-emerald-100 bg-emerald-50/70 p-2.5">
          <p className="text-[10px] font-bold tracking-wide text-emerald-800 uppercase">
            Why recommended (rule-based)
          </p>
          {matchReasons.slice(0, 2).map((reason) => (
            <p key={reason} className="flex items-start gap-1.5 text-[11px] text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
              <span className="line-clamp-1">{reason}</span>
            </p>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" />
          {scholarship.eligible_states || 'All India'}
        </span>
        {scholarship.minimum_percentage != null && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
            Min {scholarship.minimum_percentage}%
          </span>
        )}
        {scholarship.eligible_gender && scholarship.eligible_gender !== 'All' && (
          <span className="rounded bg-violet-50 px-1.5 py-0.5 font-medium text-violet-700">
            {scholarship.eligible_gender}
          </span>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Calendar className="h-3.5 w-3.5 text-slate-400" />
          <span>{formatDate(scholarship.application_deadline)}</span>
          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeTone}`}>
            {deadline.label}
          </span>
        </div>
        <Link
          to={`/scholarships/${scholarship.id}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 transition hover:text-blue-700"
        >
          Details <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  )
}
