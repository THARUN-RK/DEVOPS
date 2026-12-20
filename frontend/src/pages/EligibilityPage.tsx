import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { api } from '../lib/api'
import type { EligibilityResponse, StudentProfile } from '../lib/types'
import { extractErrorMessage, formatINR } from '../lib/format'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { StatusBadge } from '../components/StatusBadge'

export function EligibilityPage() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [educationLevel, setEducationLevel] = useState('')
  const [course, setCourse] = useState('')
  const [studyYear, setStudyYear] = useState('')
  const [state, setState] = useState('')
  const [annualIncome, setAnnualIncome] = useState('')
  const [academicPercentage, setAcademicPercentage] = useState('')

  const [loading, setLoading] = useState(false)
  const [prefilling, setPrefilling] = useState(false)
  const [result, setResult] = useState<EligibilityResponse | null>(null)
  const [error, setError] = useState('')

  const loadFromProfile = async () => {
    setPrefilling(true)
    try {
      const { data } = await api.get<StudentProfile>('/api/student/profile')
      setEducationLevel(data.education_level || '')
      setCourse(data.course || '')
      setStudyYear(data.study_year != null ? String(data.study_year) : '')
      setState(data.state || '')
      setAnnualIncome(data.annual_income != null ? String(data.annual_income) : '')
      setAcademicPercentage(
        data.academic_percentage != null ? String(data.academic_percentage) : '',
      )
      showToast('Loaded your saved student profile.', 'success')
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not load profile.'), 'error')
    } finally {
      setPrefilling(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const payload = {
        education_level: educationLevel || null,
        course: course.trim() || null,
        study_year: studyYear ? Number(studyYear) : null,
        state: state.trim() || null,
        annual_income: annualIncome ? Number(annualIncome) : null,
        academic_percentage: academicPercentage ? Number(academicPercentage) : null,
      }
      const { data } = await api.post<EligibilityResponse>('/api/eligibility/check', payload)
      setResult(data)
    } catch (err) {
      setError(extractErrorMessage(err, 'Eligibility check failed.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-700 p-8 text-white shadow-sm">
        <p className="text-xs font-bold tracking-widest text-emerald-100 uppercase">
          Eligibility Checker
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Match your profile against live scholarships
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-50 sm:text-base">
          Evaluates education level, course, state domicile, annual family income, and academic
          percentage using real FastAPI rules against PostgreSQL.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="h-fit space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">Your Details</h2>
            {user && (
              <button
                type="button"
                onClick={loadFromProfile}
                disabled={prefilling}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
              >
                {prefilling ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5" />
                )}
                Fill from Profile
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
              Education Level
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                <option value="">Any / Select</option>
                <option value="High School">High School</option>
                <option value="Diploma">Diploma</option>
                <option value="Undergraduate">Undergraduate</option>
                <option value="Engineering">Engineering</option>
                <option value="Postgraduate">Postgraduate</option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-slate-600">
              Course / Stream
              <input
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="e.g. B.Tech, M.Sc"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-600">
              Study Year
              <input
                type="number"
                min={1}
                max={10}
                value={studyYear}
                onChange={(e) => setStudyYear(e.target.value)}
                placeholder="1 - 10"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
              State / UT
              <input
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g. Karnataka, Maharashtra, Delhi"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-600">
              Annual Family Income (INR)
              <input
                type="number"
                min={0}
                value={annualIncome}
                onChange={(e) => setAnnualIncome(e.target.value)}
                placeholder="e.g. 400000"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-600">
              Academic Percentage (%)
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={academicPercentage}
                onChange={(e) => setAcademicPercentage(e.target.value)}
                placeholder="e.g. 82.5"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Checking Eligibility...' : 'Check Eligibility'}
          </button>
        </form>

        {/* Results */}
        <div className="lg:col-span-7">
          {!result ? (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Sparkles className="h-10 w-10 text-blue-500" />
              <h3 className="mt-4 text-lg font-bold text-slate-900">Ready when you are</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Enter your details and click Check Eligibility to get a rule-by-rule breakdown for
                every published scholarship.
              </p>
            </div>
          ) : (
            <div className="space-y-5 animate-fade-in">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <StatusBadge label={result.result} className="text-sm" />
                    <p className="mt-2 text-sm font-medium text-slate-700">{result.reason}</p>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-emerald-50 p-3.5 text-center">
                    <p className="text-2xl font-extrabold text-emerald-700">
                      {result.summary.eligible}
                    </p>
                    <p className="text-xs font-semibold text-emerald-800">Eligible</p>
                  </div>
                  <div className="rounded-2xl bg-amber-50 p-3.5 text-center">
                    <p className="text-2xl font-extrabold text-amber-700">
                      {result.summary.needs_info}
                    </p>
                    <p className="text-xs font-semibold text-amber-800">Needs Info</p>
                  </div>
                  <div className="rounded-2xl bg-rose-50 p-3.5 text-center">
                    <p className="text-2xl font-extrabold text-rose-700">
                      {result.summary.not_eligible}
                    </p>
                    <p className="text-xs font-semibold text-rose-800">Not Eligible</p>
                  </div>
                </div>
                <p className="mt-4 text-xs text-slate-500">{result.disclaimer}</p>
              </div>

              {result.matches.map((m) => (
                <div
                  key={m.scholarship.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge label={m.result} />
                        <span className="text-xs font-semibold text-blue-600">
                          {formatINR(m.scholarship.amount)}
                        </span>
                      </div>
                      <Link
                        to={`/scholarships/${m.scholarship.id}`}
                        className="mt-2 block text-lg font-bold text-slate-900 hover:text-blue-600"
                      >
                        {m.scholarship.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {m.scholarship.organization} · {m.scholarship.education_level}
                      </p>
                    </div>
                    <Link
                      to={`/scholarships/${m.scholarship.id}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      View <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs">
                    {m.matched_criteria.map((c) => (
                      <div key={c} className="flex items-start gap-2 text-emerald-700">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{c}</span>
                      </div>
                    ))}
                    {m.pending_criteria.map((c) => (
                      <div key={c} className="flex items-start gap-2 text-amber-700">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{c}</span>
                      </div>
                    ))}
                    {m.unmet_criteria.map((c) => (
                      <div key={c} className="flex items-start gap-2 text-rose-700">
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
