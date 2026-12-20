import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  BookmarkCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  Landmark,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { API_URL, api, IS_API_CONFIGURED } from '../lib/api'
import type { Scholarship, ScholarshipStats, SourcesStatusResponse } from '../lib/types'
import { formatDate, formatINR, getDeadlineMeta } from '../lib/format'
import { ScholarshipCard } from '../components/ScholarshipCard'

const OFFICIAL_PORTALS = [
  { name: 'National Scholarship Portal', provider_type: 'Government', url: 'https://scholarships.gov.in/All-Scholarships' },
  { name: 'Karnataka SSP', provider_type: 'Government', url: 'https://ssp.karnataka.gov.in/' },
  { name: 'AICTE Schemes', provider_type: 'Government', url: 'https://www.aicte.gov.in/' },
  { name: 'Buddy4Study', provider_type: 'Private / Corporate', url: 'https://www.buddy4study.com/scholarships' },
  { name: 'Vidyasaarathi', provider_type: 'Private / Corporate', url: 'https://www.vidyasaarathi.co.in/' },
]

const FAQS = [
  {
    q: 'Does ScholarConnect automatically submit applications to providers?',
    a: 'No. ScholarConnect helps you discover opportunities, verify rule-based eligibility, save bookmarks, and track your application status. Final submissions always happen on the official scholarship provider portal.',
  },
  {
    q: 'How does the eligibility checker work?',
    a: 'The FastAPI backend evaluates your education level, course, state, annual family income, and academic percentage against the criteria stored in PostgreSQL and shows which rules matched, failed, or need more info.',
  },
  {
    q: 'Is my student profile and application data private?',
    a: 'Yes. Passwords are hashed with bcrypt, API routes require signed JWT tokens, and every saved scholarship or application record is scoped strictly to your authenticated user ID.',
  },
  {
    q: 'Are the seeded scholarships official live records?',
    a: 'Demo records are explicitly marked DEMO DATA for showcasing the platform. Admins can create, edit, verify, publish, or remove scholarships from the Admin Dashboard.',
  },
]

export function HomePage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [featured, setFeatured] = useState<Scholarship[]>([])
  const [deadlines, setDeadlines] = useState<Scholarship[]>([])
  const [stats, setStats] = useState<ScholarshipStats | null>(null)
  const [sources, setSources] = useState<SourcesStatusResponse | null>(null)
  const [apiOnline, setApiOnline] = useState<boolean | null>(IS_API_CONFIGURED ? null : false)
  const [loading, setLoading] = useState(IS_API_CONFIGURED)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!IS_API_CONFIGURED) {
      return
    }
    let active = true
    Promise.allSettled([
      api.get<Scholarship[]>('/api/scholarships/featured'),
      api.get<Scholarship[]>('/api/scholarships/deadlines', { params: { days: 180, limit: 4 } }),
      api.get<ScholarshipStats>('/api/scholarships/stats'),
      api.get<SourcesStatusResponse>('/api/sources/status'),
    ]).then(([featRes, deadRes, statsRes, srcRes]) => {
      if (!active) return
      let ok = false
      if (featRes.status === 'fulfilled') {
        setFeatured(featRes.value.data)
        ok = true
      }
      if (deadRes.status === 'fulfilled') {
        setDeadlines(deadRes.value.data)
        ok = true
      }
      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value.data)
        ok = true
      }
      if (srcRes.status === 'fulfilled') {
        setSources(srcRes.value.data)
        ok = true
      }
      setApiOnline(ok)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [retryCount])

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/scholarships?q=${encodeURIComponent(trimmed)}` : '/scholarships')
  }

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-blue-100/70 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white">
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/15 px-3.5 py-1.5 text-xs font-semibold text-blue-200">
              <Sparkles className="h-3.5 w-3.5" />
              ScholarConnect – One Platform for Every Scholarship Opportunity
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl lg:leading-[1.08]">
              Discover the right <span className="text-blue-400">scholarships</span> without the guesswork.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              ScholarConnect brings search, rule-based eligibility checks, upcoming deadline alerts,
              and end-to-end application tracking together in one student-first portal.
            </p>

            <form
              onSubmit={handleSearch}
              className="mt-8 flex max-w-xl flex-col gap-2.5 rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-300" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by title, course, state, or organization..."
                  className="w-full rounded-xl bg-white py-3 pr-4 pl-10 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-500"
              >
                Search <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/eligibility"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-blue-50"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Check My Eligibility
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Create Free Account
              </Link>
            </div>
          </div>

          <div className="hidden lg:col-span-5 lg:block">
            <div className="relative rounded-3xl border border-white/15 bg-white/10 p-6 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg">
                  <Award className="h-6 w-6" />
                </span>
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200">
                  Eligibility Matched
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold text-white">
                {featured[0]?.title || 'Engineering Excellence Innovation Award'}
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                {featured[0]?.organization || 'TechBridge Foundation DEMO'}
              </p>
              <div className="mt-5 rounded-2xl bg-white/10 p-4">
                <p className="text-xs font-semibold tracking-wide text-blue-200 uppercase">
                  Maximum Award
                </p>
                <p className="mt-1 text-3xl font-extrabold text-white">
                  {formatINR(featured[0]?.amount ?? 75000)}
                </p>
              </div>
              <div className="mt-5">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Application Progress</span>
                  <span className="font-semibold text-white">3 / 4 Ready</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-blue-400 to-emerald-400" />
                </div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5">
                  <BookmarkCheck className="h-4 w-4 text-blue-300" />
                  <span>Save & Compare</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5">
                  <CalendarClock className="h-4 w-4 text-amber-300" />
                  <span>Deadline Alerts</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Strip (live from PostgreSQL) */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-slate-100 px-4 sm:px-6 md:grid-cols-4 md:divide-x md:divide-y-0 lg:px-8">
          <div className="py-6 text-center">
            <p className="text-2xl font-extrabold text-slate-900">{stats ? stats.total : '—'}</p>
            <p className="mt-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Published Scholarships
            </p>
          </div>
          <div className="py-6 text-center">
            <p className="text-2xl font-extrabold text-blue-600">{stats ? stats.government : '—'}</p>
            <p className="mt-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Government Schemes
            </p>
          </div>
          <div className="py-6 text-center">
            <p className="text-2xl font-extrabold text-violet-600">
              {stats ? stats.private + stats.corporate : '—'}
            </p>
            <p className="mt-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Private & Corporate
            </p>
          </div>
          <div className="py-6 text-center">
            <p
              className={`text-2xl font-extrabold ${
                apiOnline === true
                  ? 'text-emerald-600'
                  : apiOnline === false
                    ? 'text-amber-600'
                    : 'text-slate-400'
              }`}
            >
              {stats ? `${stats.upcoming_deadlines} Open` : apiOnline === false ? 'Offline' : 'Checking'}
            </p>
            <p className="mt-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Upcoming Deadlines
            </p>
          </div>
        </div>
      </section>

      {/* Government & Private Categories */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-2">
          <Link
            to="/scholarships?provider_type=Government"
            className="group flex items-start justify-between gap-4 rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
          >
            <div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
                <Landmark className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-xl font-extrabold text-slate-900 group-hover:text-blue-700">
                Government Scholarships
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                National and state schemes referenced from NSP, Karnataka SSP, and AICTE.
              </p>
              <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-blue-700">
                Browse {stats ? stats.government : ''} schemes <ArrowRight className="h-4 w-4" />
              </p>
            </div>
          </Link>
          <Link
            to="/scholarships?provider_type=Private"
            className="group flex items-start justify-between gap-4 rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-6 shadow-sm transition hover:border-violet-400 hover:shadow-md"
          >
            <div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-sm">
                <Building2 className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-xl font-extrabold text-slate-900 group-hover:text-violet-700">
                Private & Corporate Scholarships
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Foundation and CSR grants referenced from Buddy4Study and Vidyasaarathi.
              </p>
              <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-violet-700">
                Browse {stats ? stats.private + stats.corporate : ''} grants{' '}
                <ArrowRight className="h-4 w-4" />
              </p>
            </div>
          </Link>
        </div>

        {/* Official Reference Portals (live status from /api/sources/status) */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold tracking-wider text-slate-600 uppercase">
              External Scholarship Portals & Integration Status
            </p>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              No unauthorized scraping · Official links & verified imports
            </span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(sources?.portals || OFFICIAL_PORTALS.map((p) => ({ ...p, record_count: 0, verified_count: 0, api_status: '' }))).map((portal) => (
              <a
                key={portal.name}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/50"
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900">{portal.name}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </div>
                <p className="mt-2 text-[11px] font-semibold text-blue-700">
                  {sources ? `${portal.record_count} listing(s)` : portal.provider_type}
                </p>
              </a>
            ))}
          </div>
        </div>
      </section>

      {apiOnline === false && (
        <div className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900 sm:flex-row sm:items-center">
            <div>
              {!IS_API_CONFIGURED ? (
                <>
                  <p className="font-bold">Backend API URL is not configured for production</p>
                  <p className="mt-1 text-amber-800">
                    Set the GitHub repository variable{' '}
                    <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                      VITE_API_URL
                    </code>{' '}
                    (under <strong>Settings → Secrets and variables → Actions → Variables</strong>)
                    to your live Render backend URL, then re-run{' '}
                    <strong>Deploy Frontend to GitHub Pages</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold">Unable to reach backend API ({API_URL})</p>
                  <p className="mt-1 text-amber-800">
                    ScholarConnect uses live PostgreSQL data via FastAPI (no fake responses). If
                    your backend is hosted on Render free tier, it may be waking up from sleep
                    (30–60 seconds).
                  </p>
                </>
              )}
            </div>
            {IS_API_CONFIGURED && (
              <button
                type="button"
                onClick={() => {
                  setLoading(true)
                  setApiOnline(null)
                  setRetryCount((c) => c + 1)
                }}
                className="shrink-0 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
              >
                Retry Connection
              </button>
            )}
          </div>
        </div>
      )}

      {/* Featured Scholarships */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold tracking-widest text-blue-600 uppercase">
              Featured Opportunities
            </p>
            <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
              Top scholarships to explore
            </h2>
          </div>
          <Link
            to="/scholarships"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700"
          >
            View all scholarships <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-5" />
            ))}
          </div>
        ) : featured.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((s) => (
              <ScholarshipCard key={s.id} scholarship={s} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No featured scholarships available right now. Connect the backend API to load records.
          </div>
        )}
      </section>

      {/* Upcoming Deadlines */}
      {deadlines.length > 0 && (
        <section className="border-y border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-bold tracking-widest text-amber-600 uppercase">
                  Deadline Watch
                </p>
                <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
                  Closing soon
                </h2>
              </div>
              <Link
                to="/deadlines"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700"
              >
                See full deadline calendar <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {deadlines.map((s) => {
                const meta = getDeadlineMeta(s.application_deadline)
                return (
                  <Link
                    key={s.id}
                    to={`/scholarships/${s.id}`}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-blue-200 hover:bg-blue-50/40"
                  >
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-slate-900">{s.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {s.organization} · {formatINR(s.amount)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                          meta.tone === 'urgent'
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-amber-200 bg-amber-50 text-amber-700'
                        }`}
                      >
                        {meta.label}
                      </span>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDate(s.application_deadline)}
                      </p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold tracking-widest text-blue-600 uppercase">
            How It Works
          </p>
          <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
            From discovery to submission in 4 steps
          </h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Search,
              title: '1. Search & Filter',
              desc: 'Filter live scholarships by state, education level, course, award amount, and deadline.',
            },
            {
              icon: TrendingUp,
              title: '2. Check Eligibility',
              desc: 'Match your academic score, family income, and profile against stored criteria instantly.',
            },
            {
              icon: ClipboardList,
              title: '3. Save & Track',
              desc: 'Bookmark top picks and track every stage from Interested through Approved.',
            },
            {
              icon: ShieldCheck,
              title: '4. Apply Officially',
              desc: 'Review required documents and submit directly through the official provider portal.',
            },
          ].map((step) => {
            const Icon = step.icon
            return (
              <div
                key={step.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-bold tracking-widest text-blue-600 uppercase">FAQ</p>
          <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
            Frequently asked questions
          </h2>
        </div>
        <div className="mt-8 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-slate-900"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                    {item.a}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-blue-600 px-8 py-12 text-center text-white shadow-lg sm:flex-row sm:text-left">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Ready to find your next scholarship?
            </h2>
            <p className="mt-2 max-w-xl text-sm text-blue-100 sm:text-base">
              Build your student profile once to unlock personalized matches, deadline tracking, and
              a unified application workspace.
            </p>
          </div>
          <Link
            to="/register"
            className="shrink-0 rounded-xl bg-white px-6 py-3 text-sm font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            Create Student Account
          </Link>
        </div>
      </section>
    </div>
  )
}
