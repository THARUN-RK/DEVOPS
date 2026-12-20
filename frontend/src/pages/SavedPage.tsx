import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookmarkX, ClipboardPlus, ExternalLink, Loader2 } from 'lucide-react'
import { api } from '../lib/api'
import type { Scholarship } from '../lib/types'
import { extractErrorMessage, formatDate, formatINR, getDeadlineMeta } from '../lib/format'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { StatusBadge } from '../components/StatusBadge'

export function SavedPage() {
  const { toggleSave } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [items, setItems] = useState<Scholarship[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get<Scholarship[]>('/api/saved')
      setItems(data)
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not load saved scholarships.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void load()
  }, [load])

  const handleRemove = async (id: number) => {
    setBusyId(id)
    try {
      await toggleSave(id)
      setItems((prev) => prev.filter((item) => item.id !== id))
      showToast('Removed from saved scholarships.', 'success')
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const handleTrack = async (s: Scholarship) => {
    setBusyId(s.id)
    try {
      await api.post('/api/applications', {
        scholarship_id: s.id,
        status: 'Interested',
      })
      showToast('Added to Application Tracker!', 'success')
      navigate('/applications')
    } catch (err) {
      const msg = extractErrorMessage(err)
      if (msg.toLowerCase().includes('already tracking')) {
        showToast('Already in your tracker — opening tracker.', 'info')
        navigate('/applications')
      } else {
        showToast(msg, 'error')
      }
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold tracking-widest text-blue-600 uppercase">
            Your Shortlist
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            Saved Scholarships
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {items.length} bookmarked opportunity(ies) ready to review or track.
          </p>
        </div>
        <Link
          to="/scholarships"
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
        >
          Browse More
        </Link>
      </div>

      {loading ? (
        <div className="mt-12 flex items-center justify-center text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" /> Loading saved items...
        </div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="text-lg font-bold text-slate-900">No saved scholarships yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Bookmark scholarships while exploring to compare deadlines and requirements here.
          </p>
          <Link
            to="/scholarships"
            className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white"
          >
            Explore Scholarships
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {items.map((s) => {
            const meta = getDeadlineMeta(s.application_deadline)
            return (
              <div
                key={s.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge label={s.verification_status} />
                    <span className="text-xs font-semibold text-slate-500">
                      Due {formatDate(s.application_deadline)} ({meta.label})
                    </span>
                  </div>
                  <Link
                    to={`/scholarships/${s.id}`}
                    className="mt-3 block text-lg font-bold text-slate-900 hover:text-blue-600"
                  >
                    {s.title}
                  </Link>
                  <p className="text-xs text-slate-500">{s.organization}</p>
                  <p className="mt-3 text-xl font-extrabold text-blue-600">{formatINR(s.amount)}</p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={busyId === s.id}
                    onClick={() => handleTrack(s)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <ClipboardPlus className="h-3.5 w-3.5" /> Start Tracking
                  </button>
                  <a
                    href={s.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Portal <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    disabled={busyId === s.id}
                    onClick={() => handleRemove(s.id)}
                    aria-label="Remove saved scholarship"
                    className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <BookmarkX className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
