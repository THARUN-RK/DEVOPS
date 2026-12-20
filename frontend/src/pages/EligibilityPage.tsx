import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Save,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { api } from '../lib/api'
import type { EligibilityResponse, StudentProfile } from '../lib/types'
import { extractErrorMessage, formatINR } from '../lib/format'
import {
  CATEGORY_OPTIONS,
  EDUCATION_LEVELS,
  GENDER_OPTIONS,
  getCoursesForLevel,
  getStudyYearsForLevel,
  LOCATION_SELECT_OPTIONS,
  type SelectOption,
} from '../lib/studentOptions'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { SearchableSelect } from '../components/SearchableSelect'
import { StatusBadge } from '../components/StatusBadge'

type FieldErrors = Partial<
  Record<'educationLevel' | 'course' | 'studyYear' | 'state' | 'category', string>
>

export function EligibilityPage() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [educationLevel, setEducationLevel] = useState('')
  const [course, setCourse] = useState('')
  const [studyYear, setStudyYear] = useState('')
  const [state, setState] = useState('')
  const [category, setCategory] = useState('')
  const [gender, setGender] = useState('')
  const [annualIncome, setAnnualIncome] = useState('')
  const [academicPercentage, setAcademicPercentage] = useState('')

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [loading, setLoading] = useState(false)
  const [prefilling, setPrefilling] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [result, setResult] = useState<EligibilityResponse | null>(null)
  const [error, setError] = useState('')

  const educationOptions: SelectOption[] = useMemo(
    () => EDUCATION_LEVELS.map((lvl) => ({ label: lvl, value: lvl })),
    [],
  )

  const courseOptions: SelectOption[] = useMemo(() => {
    const base = getCoursesForLevel(educationLevel).map((c) => ({ label: c, value: c }))
    if (course && !base.some((o) => o.value === course)) {
      return [{ label: course, value: course }, ...base]
    }
    return base
  }, [educationLevel, course])

  const studyYearOptions: SelectOption[] = useMemo(() => {
    const base = getStudyYearsForLevel(educationLevel).map((y) => ({
      label: y.label,
      value: String(y.value),
    }))
    if (studyYear && !base.some((o) => o.value === studyYear)) {
      return [{ label: `Year ${studyYear}`, value: studyYear }, ...base]
    }
    return base
  }, [educationLevel, studyYear])

  const categoryOptions: SelectOption[] = useMemo(
    () => CATEGORY_OPTIONS.map((c) => ({ label: c, value: c })),
    [],
  )

  const genderOptions: SelectOption[] = useMemo(
    () => GENDER_OPTIONS.map((g) => ({ label: g, value: g })),
    [],
  )

  const handleEducationLevelChange = (nextLevel: string) => {
    setEducationLevel(nextLevel)
    // Reset dependent Course and Study Year whenever Education Level changes
    setCourse('')
    setStudyYear('')
    setFieldErrors((prev) => ({
      ...prev,
      educationLevel: undefined,
      course: undefined,
      studyYear: undefined,
    }))
  }

  const validateForm = (): boolean => {
    const next: FieldErrors = {}
    if (!educationLevel) next.educationLevel = 'Please select your education level.'
    if (!course) next.course = 'Please select your course or stream.'
    if (!studyYear) next.studyYear = 'Please select your current study year.'
    if (!state) next.state = 'Please select your State or Union Territory.'
    if (!category) next.category = 'Please select your category.'
    setFieldErrors(next)
    return Object.keys(next).length === 0
  }

  const loadFromProfile = async () => {
    setPrefilling(true)
    try {
      const { data } = await api.get<StudentProfile>('/api/student/profile')
      setEducationLevel(data.education_level || '')
      setCourse(data.course || '')
      setStudyYear(data.study_year != null ? String(data.study_year) : '')
      setState(data.state || '')
      setCategory(data.scholarship_category || '')
      setGender(data.gender || '')
      setAnnualIncome(data.annual_income != null ? String(data.annual_income) : '')
      setAcademicPercentage(
        data.academic_percentage != null ? String(data.academic_percentage) : '',
      )
      setFieldErrors({})
      showToast('Loaded your saved student profile.', 'success')
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not load profile.'), 'error')
    } finally {
      setPrefilling(false)
    }
  }

  const saveToProfile = async () => {
    if (!validateForm()) {
      showToast('Please fill all required student details before saving.', 'error')
      return
    }
    setSavingProfile(true)
    try {
      await api.put<StudentProfile>('/api/student/profile', {
        education_level: educationLevel,
        course,
        study_year: Number(studyYear),
        state,
        scholarship_category: category,
        gender: gender || null,
        annual_income: annualIncome ? Number(annualIncome) : null,
        academic_percentage: academicPercentage ? Number(academicPercentage) : null,
      })
      showToast('Student details saved to your profile in PostgreSQL!', 'success')
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not save details to profile.'), 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validateForm()) {
      setError('Please complete all required fields highlighted above.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const payload = {
        education_level: educationLevel,
        course,
        study_year: Number(studyYear),
        state,
        category,
        gender: gender || null,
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
          Rule-Based Eligibility Checker
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Compare your profile against published criteria
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-50 sm:text-base">
          Select your education level to dynamically load matching courses and study years. Gender
          is optional and checked only when a scholarship publishes gender criteria.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="h-fit space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">Student Details</h2>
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

          <div className="space-y-4">
            <SearchableSelect
              label="Education Level"
              required
              value={educationLevel}
              onChange={handleEducationLevelChange}
              options={educationOptions}
              placeholder="Select Education Level"
              error={fieldErrors.educationLevel}
            />

            <SearchableSelect
              label="Course / Stream"
              required
              disabled={!educationLevel}
              searchable={courseOptions.length > 5}
              searchPlaceholder="Search courses..."
              value={course}
              onChange={(val) => {
                setCourse(val)
                setStudyYear('')
                setFieldErrors((prev) => ({ ...prev, course: undefined, studyYear: undefined }))
              }}
              options={courseOptions}
              placeholder={
                educationLevel ? `Select ${educationLevel} Course` : 'Select Education Level first'
              }
              error={fieldErrors.course}
            />

            <SearchableSelect
              label="Current Study Year"
              required
              disabled={!educationLevel || !course}
              value={studyYear}
              onChange={(val) => {
                setStudyYear(val)
                setFieldErrors((prev) => ({ ...prev, studyYear: undefined }))
              }}
              options={studyYearOptions}
              placeholder={
                !educationLevel
                  ? 'Select Education Level first'
                  : !course
                    ? 'Select Course / Stream first'
                    : 'Select Current Study Year'
              }
              error={fieldErrors.studyYear}
            />

            <SearchableSelect
              label="State / UT"
              required
              searchable
              searchPlaceholder="Type to search 28 states & 8 UTs..."
              value={state}
              onChange={(val) => {
                setState(val)
                setFieldErrors((prev) => ({ ...prev, state: undefined }))
              }}
              options={LOCATION_SELECT_OPTIONS}
              placeholder="Select State / Union Territory"
              error={fieldErrors.state}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <SearchableSelect
                label="Category"
                required
                value={category}
                onChange={(val) => {
                  setCategory(val)
                  setFieldErrors((prev) => ({ ...prev, category: undefined }))
                }}
                options={categoryOptions}
                placeholder="Select Category"
                error={fieldErrors.category}
              />

              <SearchableSelect
                label="Gender"
                optionalHint="optional"
                allowClear
                value={gender}
                onChange={setGender}
                options={genderOptions}
                placeholder="Select Gender"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Annual Family Income (INR)
                <input
                  type="number"
                  min={0}
                  value={annualIncome}
                  onChange={(e) => setAnnualIncome(e.target.value)}
                  placeholder="e.g. 400000"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 hover:border-slate-300 hover:bg-white focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Academic Percentage (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={academicPercentage}
                  onChange={(e) => setAcademicPercentage(e.target.value)}
                  placeholder="e.g. 82.5"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 hover:border-slate-300 hover:bg-white focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                />
              </label>
            </div>
          </div>

          <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            Gender is evaluated <strong>only</strong> for scholarships whose published eligibility
            explicitly specifies a gender criterion.
          </p>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {loading ? 'Checking Eligibility...' : 'Check Eligibility'}
            </button>

            {user && (
              <button
                type="button"
                onClick={saveToProfile}
                disabled={savingProfile}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {savingProfile ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Details to My Profile
              </button>
            )}
          </div>
        </form>

        <div className="lg:col-span-7">
          {!result ? (
            <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Sparkles className="h-10 w-10 text-blue-500" />
              <h3 className="mt-4 text-lg font-bold text-slate-900">Ready when you are</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Complete your student details and click Check Eligibility to get a rule-by-rule
                breakdown for every published scholarship.
              </p>
            </div>
          ) : (
            <div className="animate-fade-in space-y-5">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <StatusBadge label={result.result} className="text-sm" />
                <p className="mt-2 text-sm font-medium text-slate-700">{result.reason}</p>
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
                    <p className="text-xs font-semibold text-amber-800">Needs More Info</p>
                  </div>
                  <div className="rounded-2xl bg-rose-50 p-3.5 text-center">
                    <p className="text-2xl font-extrabold text-rose-700">
                      {result.summary.not_eligible}
                    </p>
                    <p className="text-xs font-semibold text-rose-800">Not Eligible</p>
                  </div>
                </div>
                <p className="mt-4 text-xs font-medium text-slate-500">{result.disclaimer}</p>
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
                        <StatusBadge label={m.scholarship.provider_type || 'Government'} />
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
                        {m.scholarship.organization} · {m.scholarship.official_source}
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
