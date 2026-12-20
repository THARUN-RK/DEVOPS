import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { api } from '../lib/api'
import {
  APPLICATION_STATUSES,
  type ApplicationItem,
  type ApplicationStatus,
  type ScholarshipListResponse,
} from '../lib/types'
import { extractErrorMessage, formatDate, formatINR } from '../lib/format'
import { useToast } from '../components/ToastContext'
import { StatusBadge } from '../components/StatusBadge'

export function ApplicationsPage() {
  const { showToast } = useToast()
  const [apps, setApps] = useState<ApplicationItem[]>([])
  const [catalog, setCatalog] = useState<{ id: number; title: string; organization: string }[]>([])
  const [filter, setFilter] = useState<string>('All')
  const [loading, setLoading] = useState(true)

  const [showAdd, setShowAdd] = useState(false)
  const [newScholarshipId, setNewScholarshipId] = useState('')
  const [newStatus, setNewStatus] = useState<ApplicationStatus>('Planning to Apply')
  const [newDate, setNewDate] = useState('')
  const [newNotes, setNewNotes] = useState('')
  const [adding, setAdding] = useState(false)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [editDraft, setEditDraft] = useState<{
    status: ApplicationStatus
    application_date: string
    notes: string
  }>({ status: 'Interested', application_date: '', notes: '' })
  const [savingId, setSavingId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [appsRes, catRes] = await Promise.all([
        api.get<ApplicationItem[]>('/api/applications'),
        api.get<ScholarshipListResponse>('/api/scholarships', { params: { page_size: 100 } }),
      ])
      setApps(appsRes.data)
      setCatalog(catRes.data.items.map((s) => ({ id: s.id, title: s.title, organization: s.organization })))
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not load applications.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void load()
  }, [load])

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!newScholarshipId) return
    setAdding(true)
    try {
      await api.post('/api/applications', {
        scholarship_id: Number(newScholarshipId),
        status: newStatus,
        application_date: newDate || null,
        notes: newNotes.trim() || null,
      })
      showToast('Application added to tracker!', 'success')
      setShowAdd(false)
      setNewScholarshipId('')
      setNewStatus('Planning to Apply')
      setNewDate('')
      setNewNotes('')
      await load()
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not add application.'), 'error')
    } finally {
      setAdding(false)
    }
  }

  const startEdit = (item: ApplicationItem) => {
    setEditingId(item.id)
    setEditDraft({
      status: item.status,
      application_date: item.application_date || '',
      notes: item.notes || '',
    })
  }

  const saveEdit = async (id: number) => {
    setSavingId(id)
    try {
      const { data } = await api.put<ApplicationItem>(`/api/applications/${id}`, {
        status: editDraft.status,
        application_date: editDraft.application_date || null,
        notes: editDraft.notes.trim() || null,
      })
      setApps((prev) => prev.map((a) => (a.id === id ? data : a)))
      setEditingId(null)
      showToast('Application updated.', 'success')
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSavingId(null)
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Remove this scholarship from your application tracker?')) return
    setSavingId(id)
    try {
      await api.delete(`/api/applications/${id}`)
      setApps((prev) => prev.filter((a) => a.id !== id))
      showToast('Application removed.', 'success')
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSavingId(null)
    }
  }

  const trackedIds = new Set(apps.map((a) => a.scholarship.id))
  const availableToAdd = catalog.filter((s) => !trackedIds.has(s.id))
  const filtered = filter === 'All' ? apps : apps.filter((a) => a.status === filter)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold tracking-widest text-blue-600 uppercase">
            Application Tracker
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            Track your scholarship progress
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Update statuses, submission dates, and notes — stored securely in PostgreSQL.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
        >
          {showAdd ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showAdd ? 'Close Form' : 'Track Scholarship'}
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="mt-6 grid gap-4 rounded-3xl border border-blue-200 bg-white p-6 shadow-sm sm:grid-cols-2 animate-fade-in"
        >
          <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
            Scholarship *
            <select
              required
              value={newScholarshipId}
              onChange={(e) => setNewScholarshipId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="">Select a scholarship to track...</option>
              {availableToAdd.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} — {s.organization}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Status
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ApplicationStatus)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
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
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
            Notes
            <textarea
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Documents needed, portal reference ID, reminders..."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </label>
          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={adding || !newScholarshipId}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {adding && <Loader2 className="h-4 w-4 animate-spin" />}
              Add to Tracker
            </button>
          </div>
        </form>
      )}

      {/* Status filter pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        {['All', ...APPLICATION_STATUSES].map((st) => {
          const count = st === 'All' ? apps.length : apps.filter((a) => a.status === st).length
          return (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === st
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st} ({count})
            </button>
          )
        })}
      </div>

      {loading ? (
        <div className="mt-12 flex items-center justify-center text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" /> Loading applications...
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="text-lg font-bold text-slate-900">No applications in this view</p>
          <p className="mt-1 text-sm text-slate-500">
            Click “Track Scholarship” above or open any scholarship detail page to start tracking.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((item) => {
            const isEditing = editingId === item.id
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={item.status} />
                      <span className="text-xs font-semibold text-blue-600">
                        {formatINR(item.scholarship.amount)}
                      </span>
                      <span className="text-xs text-slate-400">
                        Deadline: {formatDate(item.scholarship.application_deadline)}
                      </span>
                    </div>
                    <Link
                      to={`/scholarships/${item.scholarship.id}`}
                      className="mt-2 block text-lg font-bold text-slate-900 hover:text-blue-600"
                    >
                      {item.scholarship.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {item.scholarship.organization}
                      {item.application_date && ` · Applied ${formatDate(item.application_date)}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={item.scholarship.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Portal <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete application"
                      className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-slate-600">
                      Status
                      <select
                        value={editDraft.status}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            status: e.target.value as ApplicationStatus,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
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
                        value={editDraft.application_date}
                        onChange={(e) =>
                          setEditDraft((d) => ({ ...d, application_date: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                      Notes
                      <textarea
                        rows={2}
                        value={editDraft.notes}
                        onChange={(e) => setEditDraft((d) => ({ ...d, notes: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                      />
                    </label>
                    <div className="flex justify-end gap-2 sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => saveEdit(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {savingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  item.notes && (
                    <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      <span className="font-bold text-slate-700">Notes:</span> {item.notes}
                    </p>
                  )
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
