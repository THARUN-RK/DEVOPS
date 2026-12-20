import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { CheckCircle2, Eye, EyeOff, GraduationCap, Loader2, ShieldCheck } from 'lucide-react'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { extractErrorMessage } from '../lib/format'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard'

  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [college, setCollege] = useState('')
  const [course, setCourse] = useState('')
  const [educationLevel, setEducationLevel] = useState('Undergraduate')
  const [studyYear, setStudyYear] = useState('')
  const [state, setState] = useState('')

  const isLogin = mode === 'login'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      if (isLogin) {
        const user = await login(email.trim(), password)
        showToast(`Welcome back, ${user.full_name.split(' ')[0]}!`, 'success')
        navigate(user.role === 'admin' && redirectTo === '/dashboard' ? '/admin' : redirectTo, {
          replace: true,
        })
      } else {
        const user = await register({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          college: college.trim() || null,
          course: course.trim() || null,
          education_level: educationLevel || null,
          study_year: studyYear ? Number(studyYear) : null,
          state: state.trim() || null,
        })
        showToast(`Account created! Welcome, ${user.full_name.split(' ')[0]}.`, 'success')
        navigate(redirectTo, { replace: true })
      }
    } catch (err) {
      setError(extractErrorMessage(err, isLogin ? 'Sign in failed.' : 'Registration failed.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg lg:grid-cols-12">
        {/* Left info panel */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-slate-900 via-blue-950 to-blue-900 p-10 text-white lg:col-span-5 lg:flex">
          <div>
            <div className="flex items-center gap-2.5 text-lg font-extrabold">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                <GraduationCap className="h-5 w-5" />
              </span>
              Scholar<span className="text-blue-400">Connect</span>
            </div>
            <h2 className="mt-8 text-2xl font-extrabold leading-snug">
              {isLogin
                ? 'Pick up right where you left off.'
                : 'Start tracking every scholarship in one place.'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Create your student profile once to unlock personalized eligibility matching, saved
              shortlists, and real-time PostgreSQL application tracking.
            </p>
            <ul className="mt-8 space-y-3 text-sm text-blue-100">
              {[
                'Bcrypt-hashed passwords & JWT authentication',
                'Instant 5-factor rule-based eligibility checks',
                'Upcoming deadline reminders & status tracking',
                'Role-based Admin management console',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-blue-300" />
            <span>Your student data stays private to your account.</span>
          </div>
        </div>

        {/* Form panel */}
        <div className="p-6 sm:p-10 lg:col-span-7">
          <p className="text-xs font-bold tracking-widest text-blue-600 uppercase">
            {isLogin ? 'Welcome Back' : 'Student Registration'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {isLogin ? 'Sign in to ScholarConnect' : 'Create your free account'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {isLogin ? (
              <>
                New here?{' '}
                <Link
                  to="/register"
                  state={location.state}
                  className="font-bold text-blue-600 hover:underline"
                >
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already registered?{' '}
                <Link
                  to="/login"
                  state={location.state}
                  className="font-bold text-blue-600 hover:underline"
                >
                  Log in instead
                </Link>
              </>
            )}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {!isLogin && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                  Full Name *
                  <input
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Tharun RK"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </label>
              </div>
            )}

            <label className="block text-xs font-semibold text-slate-600">
              Email Address *
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-600">
              Password * {!isLogin && <span className="font-normal text-slate-400">(min 8 chars)</span>}
              <div className="relative mt-1">
                <input
                  required
                  minLength={isLogin ? 1 : 8}
                  maxLength={72}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {!isLogin && (
              <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <p className="text-xs font-bold text-slate-400 uppercase sm:col-span-2">
                  Optional academic details (helps match scholarships faster)
                </p>
                <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                  College / Institution
                  <input
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g. NIT Surathkal"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Education Level
                  <select
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    <option value="High School">High School</option>
                    <option value="Diploma">Diploma</option>
                    <option value="Undergraduate">Undergraduate</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Postgraduate">Postgraduate</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Course
                  <input
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    placeholder="e.g. B.Tech CSE"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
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
                    placeholder="e.g. 3"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  State
                  <input
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="e.g. Karnataka"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </label>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isLogin ? 'Log In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
