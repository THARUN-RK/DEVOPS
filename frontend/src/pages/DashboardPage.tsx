import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowRight,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Save,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { api } from '../lib/api'
import type { StudentDashboard, StudentProfile } from '../lib/types'
import { extractErrorMessage, formatDate, formatINR, getDeadlineMeta } from '../lib/format'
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
import { ScholarshipCard } from '../components/ScholarshipCard'

const BAR_COLORS = ['#94a3b8', '#f59e0b', '#3b82f6', '#6366f1', '#10b981', '#f43f5e']

export function DashboardPage() {
  const { user, updateUserName } = useAuth()
  const { showToast } = useToast()

  const [tab, setTab] = useState<'overview' | 'profile'>('overview')
  const [dashboard, setDashboard] = useState<StudentDashboard | null>(null)
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)

  // Editable profile fields
  const [name, setName] = useState('')
  const [college, setCollege] = useState('')
  const [course, setCourse] = useState('')
  const [educationLevel, setEducationLevel] = useState('')
  const [studyYear, setStudyYear] = useState('')
  const [state, setState] = useState('')
  const [annualIncome, setAnnualIncome] = useState('')
  const [academicPercentage, setAcademicPercentage] = useState('')
  const [category, setCategory] = useState('')
  const [gender, setGender] = useState('')
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({})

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

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [dashRes, profRes] = await Promise.all([
        api.get<StudentDashboard>('/api/student/dashboard'),
        api.get<StudentProfile>('/api/student/profile'),
      ])
      setDashboard(dashRes.data)
      setProfile(profRes.data)
      setName(profRes.data.name || '')
      setCollege(profRes.data.college || '')
      setCourse(profRes.data.course || '')
      setEducationLevel(profRes.data.education_level || '')
      setStudyYear(profRes.data.study_year != null ? String(profRes.data.study_year) : '')
      setState(profRes.data.state || '')
      setAnnualIncome(
        profRes.data.annual_income != null ? String(profRes.data.annual_income) : '',
      )
      setAcademicPercentage(
        profRes.data.academic_percentage != null
          ? String(profRes.data.academic_percentage)
          : '',
      )
      setCategory(profRes.data.scholarship_category || '')
      setGender(profRes.data.gender || '')
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not load dashboard.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!educationLevel) errs.educationLevel = 'Please select your education level.'
    if (!course) errs.course = 'Please select your course or stream.'
    if (!studyYear) errs.studyYear = 'Please select your current study year.'
    if (!state) errs.state = 'Please select your State or Union Territory.'
    if (!category) errs.category = 'Please select your category.'
    setProfileErrors(errs)
    if (Object.keys(errs).length > 0) {
      showToast('Please complete all required profile fields.', 'error')
      return
    }
    setSavingProfile(true)
    try {
      const payload = {
        name: name.trim() || undefined,
        college: college.trim() || null,
        course: course.trim() || null,
        education_level: educationLevel || null,
        study_year: studyYear ? Number(studyYear) : null,
        state: state.trim() || null,
        annual_income: annualIncome ? Number(annualIncome) : null,
        academic_percentage: academicPercentage ? Number(academicPercentage) : null,
        scholarship_category: category.trim() || null,
        gender: gender || null,
      }
      const { data } = await api.put<StudentProfile>('/api/student/profile', payload)
      setProfile(data)
      updateUserName(data.name)
      showToast('Profile saved! Eligibility matches updated.', 'success')
      const dashRes = await api.get<StudentDashboard>('/api/student/dashboard')
      setDashboard(dashRes.data)
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update profile.'), 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-600">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" /> Loading your dashboard...
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold tracking-widest text-blue-600 uppercase">
            Student Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            Welcome back, {profile?.name?.split(' ')[0] || user?.full_name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {profile?.college || 'Add your college'} · {profile?.course || 'Add your course'} ·{' '}
            {profile?.state || 'Add your state'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'overview'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'profile'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <UserRound className="h-4 w-4" /> Edit Profile
          </button>
          <Link
            to="/eligibility"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Sparkles className="h-4 w-4" /> Eligibility Checker
          </Link>
        </div>
      </div>

      {/* Profile completion alert */}
      {dashboard && dashboard.profile_completion < 100 && tab === 'overview' && (
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="text-sm font-bold text-blue-950">
              Your profile is {dashboard.profile_completion}% complete
            </p>
            <p className="mt-0.5 text-xs text-blue-800">
              Add income, percentage, education level, and state to calculate accurate eligible
              matches automatically.
            </p>
            <div className="mt-3 h-2 max-w-md overflow-hidden rounded-full bg-blue-200">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${dashboard.profile_completion}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            Complete Profile
          </button>
        </div>
      )}

      {tab === 'overview' && dashboard && (
        <div className="mt-6 space-y-8 animate-fade-in">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[
              {
                label: 'Available',
                value: dashboard.total_available,
                icon: Sparkles,
                color: 'text-blue-600 bg-blue-50',
                to: '/scholarships',
              },
              {
                label: 'Eligible Matches',
                value: dashboard.eligible_scholarships,
                icon: CheckCircle2,
                color: 'text-emerald-600 bg-emerald-50',
                to: '/eligibility',
              },
              {
                label: 'Saved',
                value: dashboard.saved_scholarships,
                icon: Bookmark,
                color: 'text-indigo-600 bg-indigo-50',
                to: '/saved',
              },
              {
                label: 'In Progress',
                value: dashboard.applications_in_progress,
                icon: ClipboardList,
                color: 'text-amber-600 bg-amber-50',
                to: '/applications',
              },
              {
                label: 'Upcoming Deadlines',
                value: dashboard.upcoming_deadlines,
                icon: CalendarClock,
                color: 'text-rose-600 bg-rose-50',
                to: '/deadlines',
              },
            ].map((kpi) => {
              const Icon = kpi.icon
              return (
                <Link
                  key={kpi.label}
                  to={kpi.to}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow"
                >
                  <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${kpi.color}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-2xl font-extrabold text-slate-900">{kpi.value}</p>
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">{kpi.label}</p>
                </Link>
              )
            })}
          </div>

          {/* Chart + Deadlines */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Application Pipeline</h2>
                  <p className="text-xs text-slate-500">Live breakdown from PostgreSQL</p>
                </div>
                <Link to="/applications" className="text-xs font-bold text-blue-600 hover:underline">
                  Manage Tracker →
                </Link>
              </div>
              <div className="mt-5 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard.status_breakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="status"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                      {dashboard.status_breakdown.map((entry, idx) => (
                        <Cell key={entry.status} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Upcoming Deadlines</h2>
                  <p className="text-xs text-slate-500">Closest closing dates</p>
                </div>
                <Link to="/deadlines" className="text-xs font-bold text-blue-600 hover:underline">
                  See all →
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {dashboard.upcoming_deadlines_list.map((s) => {
                  const meta = getDeadlineMeta(s.application_deadline)
                  return (
                    <Link
                      key={s.id}
                      to={`/scholarships/${s.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 transition hover:border-blue-200 hover:bg-blue-50/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{s.title}</p>
                        <p className="text-xs text-slate-500">
                          {formatINR(s.amount)} · {formatDate(s.application_deadline)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                          meta.tone === 'urgent'
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-amber-200 bg-amber-50 text-amber-700'
                        }`}
                      >
                        {meta.label}
                      </span>
                    </Link>
                  )
                })}
                {dashboard.upcoming_deadlines_list.length === 0 && (
                  <p className="py-6 text-center text-sm text-slate-400">
                    No upcoming deadlines right now.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Recommended */}
          <section>
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Recommended for your profile
                </h2>
                <p className="text-sm text-slate-500">
                  Rule-based ranking comparing your qualifications against published criteria
                </p>
              </div>
              <Link
                to="/scholarships"
                className="inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:underline"
              >
                Explore all <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {dashboard.recommended.map((s) => (
                <ScholarshipCard
                  key={s.id}
                  scholarship={s}
                  hint={s.eligibility_hint}
                  matchReasons={s.match_reasons}
                />
              ))}
            </div>
          </section>

          {/* Recently Added */}
          {dashboard.recent && dashboard.recent.length > 0 && (
            <section>
              <div className="flex items-end justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    Recently added scholarships
                  </h2>
                  <p className="text-sm text-slate-500">Newest entries in the database</p>
                </div>
                <Link
                  to="/scholarships?sort=newest"
                  className="inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:underline"
                >
                  View newest <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {dashboard.recent.map((s) => (
                  <ScholarshipCard key={s.id} scholarship={s} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="mt-6 max-w-3xl space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 animate-fade-in"
        >
          <div>
            <h2 className="text-xl font-bold text-slate-900">Student Profile</h2>
            <p className="mt-1 text-sm text-slate-500">
              Changes persist in PostgreSQL and immediately recalculate your dashboard matches.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-600">
              Full Name
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Email (read-only)
              <input
                disabled
                value={profile?.email || ''}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
              College / Institution
              <input
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="Your college or school name"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>
            <SearchableSelect
              label="Education Level"
              required
              value={educationLevel}
              onChange={(val) => {
                setEducationLevel(val)
                setCourse('')
                setStudyYear('')
                setProfileErrors((prev) => ({
                  ...prev,
                  educationLevel: '',
                  course: '',
                  studyYear: '',
                }))
              }}
              options={educationOptions}
              placeholder="Select Education Level"
              error={profileErrors.educationLevel}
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
                setProfileErrors((prev) => ({ ...prev, course: '', studyYear: '' }))
              }}
              options={courseOptions}
              placeholder={
                educationLevel ? `Select ${educationLevel} Course` : 'Select Education Level first'
              }
              error={profileErrors.course}
            />
            <SearchableSelect
              label="Current Study Year"
              required
              disabled={!educationLevel || !course}
              value={studyYear}
              onChange={(val) => {
                setStudyYear(val)
                setProfileErrors((prev) => ({ ...prev, studyYear: '' }))
              }}
              options={studyYearOptions}
              placeholder={
                !educationLevel
                  ? 'Select Education Level first'
                  : !course
                    ? 'Select Course / Stream first'
                    : 'Select Current Study Year'
              }
              error={profileErrors.studyYear}
            />
            <SearchableSelect
              label="State / UT"
              required
              searchable
              searchPlaceholder="Type to search 28 states & 8 UTs..."
              value={state}
              onChange={(val) => {
                setState(val)
                setProfileErrors((prev) => ({ ...prev, state: '' }))
              }}
              options={LOCATION_SELECT_OPTIONS}
              placeholder="Select State / Union Territory"
              error={profileErrors.state}
            />
            <label className="block text-xs font-semibold text-slate-600">
              Annual Family Income (INR)
              <input
                type="number"
                min={0}
                value={annualIncome}
                onChange={(e) => setAnnualIncome(e.target.value)}
                placeholder="e.g. 400000"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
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
                placeholder="e.g. 84.5"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>
            <SearchableSelect
              label="Category"
              required
              value={category}
              onChange={(val) => {
                setCategory(val)
                setProfileErrors((prev) => ({ ...prev, category: '' }))
              }}
              options={categoryOptions}
              placeholder="Select Category"
              error={profileErrors.category}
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
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Profile
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
