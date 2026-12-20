import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardPlus,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { api } from '../lib/api'
import {
  APPLICATION_STATUSES,
  type ApplicationItem,
  type ApplicationStatus,
  type Scholarship,
} from '../lib/types'
import { extractErrorMessage, formatDate, formatINR, getDeadlineMeta } from '../lib/format'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { StatusBadge } from '../components/StatusBadge'

export function ScholarshipDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, savedIds, toggleSave, refreshSaved } = useAuth()
  const { showToast } = useToast()

  const [s, setS] = useState<Scholarship | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingBookmark, setSavingBookmark] = useState(false)
  const [saveFeedback, setSaveFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const [appStatus, setAppStatus] = useState<ApplicationStatus>('Planning to Apply')
  const [appDate, setAppDate] = useState('')
  const [appNotes, setAppNotes] = useState('')
  const [submittingApp, setSubmittingApp] = useState(false)
  const [deletingApp, setDeletingApp] = useState(false)
  const [appFeedback, setAppFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get<Scholarship>(`/api/scholarships/${id}`)
      setS(data)
      if (data.application) {
        setAppStatus(data.application.status)
        setAppDate(data.application.application_date || '')
        setAppNotes(data.application.notes || '')
      } else {
        setAppStatus('Planning to Apply')
        setAppDate('')
        setAppNotes('')
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Scholarship not found.'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load, user?.id])

  const redirectToLogin = () => {
    navigate('/login', { state: { from: location.pathname } })
  }

  const handleToggleSave = async () => {
    if (!s) return
    if (!user) {
      showToast('Please sign in to save scholarships.', 'info')
      redirectToLogin()
      return
    }
    const currentlySaved = Boolean(s.is_saved) || savedIds.has(s.id)
    setSavingBookmark(true)
    setSaveFeedback(null)
    try {
      const outcome = await toggleSave(s.id, currentlySaved)
      const nowSaved = outcome === 'saved'
      setS((prev) => (prev ? { ...prev, is_saved: nowSaved } : prev))
      const msg = nowSaved
        ? 'Scholarship saved to your account.'
        : 'Removed from your saved scholarships.'
      setSaveFeedback({ tone: 'success', text: msg })
      showToast(msg, 'success')
      await refreshSaved()
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not update saved scholarship.')
      setSaveFeedback({ tone: 'error', text: msg })
      showToast(msg, 'error')
    } finally {
      setSavingBookmark(false)
    }
  }

  const handleTrackSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!s) return
    if (!user) {
      showToast('Please sign in to track your application.', 'info')
      redirectToLogin()
      return
    }
    setSubmittingApp(true)
    setAppFeedback(null)
    try {
      if (s.application) {
        const { data } = await api.put<ApplicationItem>(`/api/applications/${s.application.id}`, {
          status: appStatus,
          application_date: appDate || null,
          notes: appNotes.trim() || null,
        })
        setS((prev) =>
          prev
            ? {
                ...prev,
                application: {
                  id: data.id,
                  status: data.status,
                  application_date: data.application_date,
                  notes: data.notes,
                },
              }
            : prev,
        )
        const msg = `Application updated to "${data.status}".`
        setAppFeedback({ tone: 'success', text: msg })
        showToast(msg, 'success')
      } else {
        const { data } = await api.post<ApplicationItem>('/api/applications', {
          scholarship_id: s.id,
          status: appStatus,
          application_date: appDate || null,
          notes: appNotes.trim() || null,
        })
        setS((prev) =>
          prev
            ? {
                ...prev,
                application: {
                  id: data.id,
                  status: data.status,
                  application_date: data.application_date,
                  notes: data.notes,
                },
              }
            : prev,
        )
        const msg = `Started tracking with status "${data.status}".`
        setAppFeedback({ tone: 'success', text: msg })
        showToast(msg, 'success')
      }
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not save application tracking.')
      setAppFeedback({ tone: 'error', text: msg })
      showToast(msg, 'error')
    } finally {
      setSubmittingApp(false)
    }
  }

  const handleDeleteApplication = async () => {
    if (!s?.application) return
    if (!window.confirm('Remove this tracking record from your account?')) return
    setDeletingApp(true)
    setAppFeedback(null)
    try {
      await api.delete(`/api/applications/${s.application.id}`)
      setS((prev) => (prev ? { ...prev, application: null } : prev))
      setAppStatus('Planning to Apply')
      setAppDate('')
      setAppNotes('')
      const msg = 'Tracking record deleted.'
      setAppFeedback({ tone: 'success', text: msg })
      showToast(msg, 'success')
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not delete tracking record.')
      setAppFeedback({ tone: 'error', text: msg })
      showToast(msg, 'error')
    } finally {
      setDeletingApp(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-600">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" /> Loading scholarship details...
      </div>
    )
  }

  if (error || !s) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">{error || 'Scholarship not found'}</h1>
        <Link
          to="/scholarships"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Scholarships
        </Link>
      </div>
    )
  }

  const isSaved = Boolean(s.is_saved) || savedIds.has(s.id)
  const deadlineMeta = getDeadlineMeta(s.application_deadline)
  const docItems = s.required_documents
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean)

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/scholarships"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Scholarships
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        {/* Main Content */}
        <article className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={s.provider_type || 'Government'} />
              <StatusBadge label={s.verification_status} />
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {s.education_level}
              </span>
              {s.eligible_gender && s.eligible_gender !== 'All' && (
                <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
                  {s.eligible_gender} applicants
                </span>
              )}
              {s.featured && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  Featured
                </span>
              )}
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {s.title}
            </h1>
            <p className="mt-2 text-base font-medium text-slate-600">
              {s.organization}
              {s.official_source ? ` · Source: ${s.official_source}` : ''}
            </p>
          </div>

          <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <GraduationCap className="mt-0.5 h-4 w-4 text-blue-600" />
              <div>
                <p className="text-xs font-semibold text-slate-500">Eligible Courses</p>
                <p className="text-sm font-bold text-slate-900">
                  {s.eligible_courses || 'All courses'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 text-blue-600" />
              <div>
                <p className="text-xs font-semibold text-slate-500">Eligible States</p>
                <p className="text-sm font-bold text-slate-900">
                  {s.eligible_states || 'All India'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-4 w-4 text-blue-600" />
              <div>
                <p className="text-xs font-semibold text-slate-500">Deadline</p>
                <p className="text-sm font-bold text-slate-900">
                  {formatDate(s.application_deadline)}
                </p>
              </div>
            </div>
          </div>

          <section>
            <h2 className="text-lg font-bold text-slate-900">Overview</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.description}</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">Eligibility Criteria</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.eligibility_details}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Maximum Annual Income
                </p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {s.maximum_income != null ? formatINR(s.maximum_income) : 'No income cap'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Minimum Academic Score
                </p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {s.minimum_percentage != null ? `${s.minimum_percentage}%` : 'No minimum listed'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Eligible Categories
                </p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {s.eligible_categories || 'All categories'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Published Gender Criteria
                </p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {s.eligible_gender && s.eligible_gender !== 'All' ? s.eligible_gender : 'All genders'}
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <FileText className="h-5 w-5 text-blue-600" /> Required Documents
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {docItems.map((doc) => (
                <li
                  key={doc}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700"
                >
                  <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="leading-relaxed">
              Always verify eligibility rules, award amounts, and deadlines on the official provider
              portal before submitting documents.
            </p>
          </div>
        </article>

        {/* Sidebar */}
        <aside className="space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold tracking-wide text-slate-400 uppercase">
              Scholarship Award
            </p>
            <p className="mt-1 text-3xl font-extrabold text-blue-600">{formatINR(s.amount)}</p>
            <div className="mt-4 space-y-2.5 border-y border-slate-100 py-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Deadline</span>
                <span className="font-semibold text-slate-900">
                  {formatDate(s.application_deadline)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-semibold text-slate-900">{deadlineMeta.label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Last Verified</span>
                <span className="font-semibold text-slate-900">
                  {formatDate(s.last_verified_at)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <a
                href={s.official_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
              >
                Apply Now (Official Portal) <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={handleToggleSave}
                disabled={savingBookmark}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                  isSaved
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {savingBookmark ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isSaved ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Bookmark className="h-4 w-4" />
                )}
                {savingBookmark ? 'Saving...' : isSaved ? 'Saved' : 'Save Scholarship'}
              </button>
              {isSaved && user && (
                <p className="text-center text-[11px] text-slate-500">
                  Saved in your account ({savedIds.size} total) · Click Saved to remove
                </p>
              )}
              {saveFeedback && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                    saveFeedback.tone === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {saveFeedback.text}
                </div>
              )}
              {!user && (
                <p className="text-center text-[11px] text-slate-500">
                  <button
                    type="button"
                    onClick={redirectToLogin}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    Sign in
                  </button>{' '}
                  to save this scholarship to your account.
                </p>
              )}
            </div>
          </div>

          {/* Track Application Form */}
          <form
            onSubmit={handleTrackSubmit}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <ClipboardPlus className="h-5 w-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">
                {s.application ? 'Your Application Record' : 'Track This Application'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Keep your progress, date, and submission notes saved in PostgreSQL.
            </p>

            {s.application && (
              <div className="mt-3 space-y-1.5 rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-bold text-blue-900">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Tracked in PostgreSQL
                  </span>
                  <StatusBadge label={s.application.status} />
                </div>
                {s.application.application_date && (
                  <p className="text-blue-900/80">
                    Date: <strong>{formatDate(s.application.application_date)}</strong>
                  </p>
                )}
                {s.application.notes && (
                  <p className="text-blue-900/80">Notes: {s.application.notes}</p>
                )}
              </div>
            )}

            <div className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-600">
                Status
                <select
                  value={appStatus}
                  onChange={(e) => setAppStatus(e.target.value as ApplicationStatus)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  {APPLICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Application Date
                <input
                  type="date"
                  value={appDate}
                  onChange={(e) => setAppDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Notes
                <textarea
                  rows={3}
                  value={appNotes}
                  onChange={(e) => setAppNotes(e.target.value)}
                  placeholder="Pending income certificate, portal ID, reminders..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </label>

              {appFeedback && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                    appFeedback.tone === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {appFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingApp}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {submittingApp && <Loader2 className="h-4 w-4 animate-spin" />}
                {s.application ? 'Update Tracking' : 'Start Tracking'}
              </button>

              {s.application && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Link
                    to="/applications"
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Open full Tracker →
                  </Link>
                  <button
                    type="button"
                    onClick={handleDeleteApplication}
                    disabled={deletingApp}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    {deletingApp ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                    Delete
                  </button>
                </div>
              )}

              {!user && (
                <p className="text-center text-[11px] text-slate-500">
                  Clicking Start Tracking will redirect you to sign in and return here afterward.
                </p>
              )}
            </div>
          </form>
        </aside>
      </div>
    </div>
  )
}
