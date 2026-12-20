import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { api } from '../lib/api'
import type { FilterOptions, ScholarshipListResponse } from '../lib/types'
import { extractErrorMessage } from '../lib/format'
import { ScholarshipCard } from '../components/ScholarshipCard'

export function ScholarshipsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [q, setQ] = useState(searchParams.get('q') || '')
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') || '')
  const [educationLevel, setEducationLevel] = useState(searchParams.get('education_level') || '')
  const [course, setCourse] = useState(searchParams.get('course') || '')
  const [minAmount, setMinAmount] = useState(searchParams.get('min_amount') || '')
  const [upcomingOnly, setUpcomingOnly] = useState(searchParams.get('upcoming_only') === 'true')
  const [sort, setSort] = useState(searchParams.get('sort') || 'deadline')
  const [page, setPage] = useState(Number(searchParams.get('page') || 1))

  const [options, setOptions] = useState<FilterOptions>({
    education_levels: [],
    states: [],
    courses: [],
  })
  const [data, setData] = useState<ScholarshipListResponse>({
    items: [],
    total: 0,
    page: 1,
    page_size: 9,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get<FilterOptions>('/api/scholarships/filters')
      .then((res) => setOptions(res.data))
      .catch(() => {})
  }, [])

  const fetchList = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params: Record<string, string | number | boolean> = {
        sort,
        page,
        page_size: 9,
      }
      if (q.trim()) params.q = q.trim()
      if (stateFilter) params.state = stateFilter
      if (educationLevel) params.education_level = educationLevel
      if (course) params.course = course
      if (minAmount) params.min_amount = Number(minAmount)
      if (upcomingOnly) params.upcoming_only = true

      const res = await api.get<ScholarshipListResponse>('/api/scholarships', { params })
      setData(res.data)
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load scholarships.'))
    } finally {
      setLoading(false)
    }
  }, [q, stateFilter, educationLevel, course, minAmount, upcomingOnly, sort, page])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchList()
    }, 200)
    return () => window.clearTimeout(timer)
  }, [fetchList])

  useEffect(() => {
    const next = new URLSearchParams()
    if (q.trim()) next.set('q', q.trim())
    if (stateFilter) next.set('state', stateFilter)
    if (educationLevel) next.set('education_level', educationLevel)
    if (course) next.set('course', course)
    if (minAmount) next.set('min_amount', minAmount)
    if (upcomingOnly) next.set('upcoming_only', 'true')
    if (sort !== 'deadline') next.set('sort', sort)
    if (page > 1) next.set('page', String(page))
    setSearchParams(next, { replace: true })
  }, [q, stateFilter, educationLevel, course, minAmount, upcomingOnly, sort, page, setSearchParams])

  const resetFilters = () => {
    setQ('')
    setStateFilter('')
    setEducationLevel('')
    setCourse('')
    setMinAmount('')
    setUpcomingOnly(false)
    setSort('deadline')
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.page_size))
  const hasActiveFilters = Boolean(
    q || stateFilter || educationLevel || course || minAmount || upcomingOnly,
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-gradient-to-r from-blue-600 to-indigo-700 p-8 text-white shadow-sm">
        <p className="text-xs font-bold tracking-widest text-blue-200 uppercase">
          Scholarship Discovery
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Find scholarships that fit your goals
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-blue-100 sm:text-base">
          Search across live database records by keyword, state, education level, course, award
          amount, and deadline.
        </p>
      </div>

      {/* Filter Panel */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            Search & Filters
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
            </button>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder="Search scholarship title, provider, or keyword..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
            />
          </div>

          <select
            value={educationLevel}
            onChange={(e) => {
              setEducationLevel(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="">All education levels</option>
            {(options.education_levels.length > 0
              ? options.education_levels
              : ['High School', 'Diploma', 'Undergraduate', 'Engineering', 'Postgraduate']
            ).map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>

          <select
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="">All states (incl. All India)</option>
            {options.states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={course}
            onChange={(e) => {
              setCourse(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="">All courses</option>
            {options.courses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={0}
            step={5000}
            value={minAmount}
            onChange={(e) => {
              setMinAmount(e.target.value)
              setPage(1)
            }}
            placeholder="Min award (INR)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          />

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="deadline">Sort: Nearest deadline</option>
            <option value="amount">Sort: Highest award</option>
            <option value="amount_asc">Sort: Lowest award</option>
            <option value="newest">Sort: Recently added</option>
          </select>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={upcomingOnly}
              onChange={(e) => {
                setUpcomingOnly(e.target.checked)
                setPage(1)
              }}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Upcoming deadlines only
          </label>
        </div>
      </section>

      {/* Results Header */}
      <div className="mt-6 flex items-center justify-between text-sm text-slate-600">
        <p>
          Showing <span className="font-bold text-slate-900">{data.items.length}</span> of{' '}
          <span className="font-bold text-slate-900">{data.total}</span> scholarship(s)
        </p>
        <p className="text-xs text-slate-400">
          Page {data.page} of {totalPages}
        </p>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : data.items.length > 0 ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((item) => (
            <ScholarshipCard key={item.id} scholarship={item} />
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="text-lg font-bold text-slate-900">No scholarships matched your filters</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing a filter or broadening your search keyword.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              Clear All Filters
            </button>
          )}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>
          <span className="px-3 text-sm font-semibold text-slate-700">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}
