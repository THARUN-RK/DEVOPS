import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Check,
  ClipboardPlus,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  ShieldAlert,
} from 'lucide-react'
import { api } from '../lib/api'
import {
  APPLICATION_STATUSES,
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
  const { user, savedIds, toggleSave } = useAuth()
  const { showToast } = useToast()

  const [s, setS] = useState<Scholarship | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingBookmark, setSavingBookmark] = useState(false)

  const [appStatus, setAppStatus] = useState<ApplicationStatus>('Planning to Apply')
  const [appDate, setAppDate] = useState('')
  const [appNotes, setAppNotes] = useState('')
  const [submittingApp, setSubmittingApp] = useState(false)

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
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Scholarship not found.'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const handleToggleSave = async () => {
    if (!s) return
    if (!user) {
      showToast('Sign in to bookmark scholarships.', 'info')
      navigate('/login')
      return
    }
    setSavingBookmark(true)
    try {
      const outcome = await toggleSave(s.id)
      showToast(outcome === 'saved' ? 'Scholarship saved.' : 'Removed from saved.', 'success')
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSavingBookmark(false)
    }
  }

  const handleTrackSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!s) return
    if (!user) {
      showToast('Sign in to track your application.', 'info')
      navigate('/login')
      return
    }
    setSubmittingApp(true)
    try {
      if (s.application) {
        await api.put(`/api/applications/${s.application.id}`, {
          status: appStatus,
          application_date: appDate || null,
          notes: appNotes || null,
        })
        showToast('Application tracking updated.', 'success')
      } else {
        await api.post('/api/applications', {
          scholarship_id: s.id,
          status: appStatus,
          application_date: appDate || null,
          notes: appNotes || null,
        })
        showToast('Added to your application tracker!', 'success')
      }
      await load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSubmittingApp(false)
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

  const isSaved = savedIds.has(s.id)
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
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  isSaved
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isSaved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                {isSaved ? 'Saved in Shortlist' : 'Save Scholarship'}
              </button>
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
                {s.application ? 'Update Application Tracker' : 'Track This Application'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Keep your progress and submission notes saved in PostgreSQL.
            </p>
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
              <button
                type="submit"
                disabled={submittingApp}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {submittingApp && <Loader2 className="h-4 w-4 animate-spin" />}
                {s.application ? 'Save Changes' : 'Start Tracking'}
              </button>
              {s.application && (
                <Link
                  to="/applications"
                  className="block text-center text-xs font-semibold text-blue-600 hover:underline"
                >
                  Open full Application Tracker →
                </Link>
              )}
            </div>
          </form>
        </aside>
      </div>
    </div>
  )
}
