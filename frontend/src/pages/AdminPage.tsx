import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { api } from '../lib/api'
import type {
  AdminApplication,
  AdminDashboard,
  AdminUser,
  Scholarship,
  UserRole,
} from '../lib/types'
import { extractErrorMessage, formatDate, formatINR } from '../lib/format'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { StatusBadge } from '../components/StatusBadge'

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#64748b']

interface ScholarshipFormState {
  title: string
  organization: string
  provider_type: 'Government' | 'Private' | 'Corporate'
  official_source: string
  description: string
  amount: string
  education_level: string
  eligible_courses: string
  eligible_states: string
  eligible_categories: string
  eligible_gender: 'All' | 'Female' | 'Male' | 'Other'
  maximum_income: string
  minimum_percentage: string
  eligibility_details: string
  required_documents: string
  application_deadline: string
  official_url: string
  verification_status: string
  is_published: boolean
  featured: boolean
}

const EMPTY_FORM: ScholarshipFormState = {
  title: '',
  organization: '',
  provider_type: 'Government',
  official_source: 'National Scholarship Portal',
  description: '',
  amount: '50000',
  education_level: 'Undergraduate',
  eligible_courses: '',
  eligible_states: '',
  eligible_categories: '',
  eligible_gender: 'All',
  maximum_income: '',
  minimum_percentage: '',
  eligibility_details: '',
  required_documents: 'Marksheets, income certificate, college ID',
  application_deadline: '',
  official_url: 'https://scholarships.gov.in/',
  verification_status: 'Verified',
  is_published: true,
  featured: false,
}

export function AdminPage() {
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()

  const [tab, setTab] = useState<'overview' | 'scholarships' | 'users' | 'applications'>(
    'overview',
  )
  const [stats, setStats] = useState<AdminDashboard | null>(null)
  const [scholarships, setScholarships] = useState<Scholarship[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [applications, setApplications] = useState<AdminApplication[]>([])
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<ScholarshipFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [updateExisting, setUpdateExisting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [cleaningExpired, setCleaningExpired] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [dashRes, schRes, usrRes, appRes] = await Promise.all([
        api.get<AdminDashboard>('/api/admin/dashboard'),
        api.get<Scholarship[]>('/api/admin/scholarships'),
        api.get<AdminUser[]>('/api/admin/users'),
        api.get<AdminApplication[]>('/api/admin/applications'),
      ])
      setStats(dashRes.data)
      setScholarships(schRes.data)
      setUsers(usrRes.data)
      setApplications(appRes.data)
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load admin console.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const openCreate = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  const openEdit = (s: Scholarship) => {
    setEditingId(s.id)
    setForm({
      title: s.title,
      organization: s.organization,
      provider_type: s.provider_type || 'Government',
      official_source: s.official_source || 'Official Portal',
      description: s.description,
      amount: String(s.amount),
      education_level: s.education_level,
      eligible_courses: s.eligible_courses || '',
      eligible_states: s.eligible_states || '',
      eligible_categories: s.eligible_categories || '',
      eligible_gender: s.eligible_gender || 'All',
      maximum_income: s.maximum_income != null ? String(s.maximum_income) : '',
      minimum_percentage: s.minimum_percentage != null ? String(s.minimum_percentage) : '',
      eligibility_details: s.eligibility_details,
      required_documents: s.required_documents,
      application_deadline: s.application_deadline || '',
      official_url: s.official_url,
      verification_status: s.verification_status,
      is_published: s.is_published,
      featured: s.featured,
    })
    setModalOpen(true)
  }

  const handleSaveScholarship = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        title: form.title.trim(),
        organization: form.organization.trim(),
        provider_type: form.provider_type,
        official_source: form.official_source.trim() || 'Official Portal',
        description: form.description.trim(),
        amount: Number(form.amount),
        education_level: form.education_level,
        eligible_courses: form.eligible_courses.trim(),
        eligible_states: form.eligible_states.trim(),
        eligible_categories: form.eligible_categories.trim(),
        eligible_gender: form.eligible_gender,
        maximum_income: form.maximum_income ? Number(form.maximum_income) : null,
        minimum_percentage: form.minimum_percentage ? Number(form.minimum_percentage) : null,
        eligibility_details: form.eligibility_details.trim(),
        required_documents: form.required_documents.trim(),
        application_deadline: form.application_deadline || null,
        official_url: form.official_url.trim(),
        verification_status: form.verification_status,
        last_verified_at: new Date().toISOString().slice(0, 10),
        is_published: form.is_published,
        featured: form.featured,
      }
      if (editingId) {
        await api.put(`/api/admin/scholarships/${editingId}`, payload)
        showToast('Scholarship updated!', 'success')
      } else {
        await api.post('/api/admin/scholarships', payload)
        showToast('Scholarship created!', 'success')
      }
      setModalOpen(false)
      await loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save scholarship.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteScholarship = async (s: Scholarship) => {
    if (!window.confirm(`Delete "${s.title}" permanently?`)) return
    try {
      await api.delete(`/api/admin/scholarships/${s.id}`)
      showToast('Scholarship deleted.', 'success')
      await loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleVerifyScholarship = async (s: Scholarship) => {
    try {
      await api.post(`/api/admin/scholarships/${s.id}/verify`)
      showToast(`Verified "${s.title}" (${new Date().toISOString().slice(0, 10)}).`, 'success')
      await loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleRemoveExpired = async () => {
    if (!window.confirm('Remove all scholarships whose deadline has already passed?')) return
    setCleaningExpired(true)
    try {
      const { data } = await api.delete<{ deleted: number }>('/api/admin/scholarships/expired')
      showToast(`Removed ${data.deleted} expired scholarship(s).`, 'success')
      await loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setCleaningExpired(false)
    }
  }

  const handleBulkImport = async (e: FormEvent) => {
    e.preventDefault()
    let parsed: unknown
    try {
      parsed = JSON.parse(importText)
    } catch {
      showToast('Invalid JSON format. Provide a JSON array of scholarship objects.', 'error')
      return
    }
    const records = Array.isArray(parsed) ? parsed : [parsed]
    setImporting(true)
    try {
      const { data } = await api.post<{ imported: number; updated: number; skipped: number }>(
        '/api/admin/scholarships/import',
        { records, update_existing: updateExisting },
      )
      showToast(
        `Import complete: ${data.imported} added, ${data.updated} updated, ${data.skipped} skipped.`,
        'success',
      )
      setImportOpen(false)
      setImportText('')
      await loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err, 'Bulk import failed validation.'), 'error')
    } finally {
      setImporting(false)
    }
  }

  const handleRoleToggle = async (target: AdminUser) => {
    const nextRole: UserRole = target.role === 'admin' ? 'student' : 'admin'
    try {
      await api.put(`/api/admin/users/${target.id}/role`, { role: nextRole })
      showToast(`${target.full_name} is now ${nextRole}.`, 'success')
      await loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-600">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" /> Loading Admin Console...
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Admin Console
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Platform Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage scholarships, monitor student applications, and control user roles.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRemoveExpired}
            disabled={cleaningExpired}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {cleaningExpired ? 'Cleaning...' : `Remove Expired (${stats?.expired ?? 0})`}
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
          >
            <Upload className="h-3.5 w-3.5" /> Bulk Import JSON
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Scholarship
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'overview', label: 'Overview', icon: ShieldCheck },
          { id: 'scholarships', label: `Scholarships (${scholarships.length})`, icon: BookOpen },
          { id: 'users', label: `Users (${users.length})`, icon: Users },
          { id: 'applications', label: `Applications (${applications.length})`, icon: ClipboardList },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && stats && (
        <div className="mt-6 space-y-6 animate-fade-in">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: 'Total Users', value: stats.users, sub: `${stats.students} students · ${stats.admins} admins` },
              {
                label: 'Scholarships',
                value: stats.scholarships,
                sub: `${stats.government} Gov · ${stats.private} Private · ${stats.corporate} Corp`,
              },
              { label: 'Applications', value: stats.applications, sub: `${stats.saved_total} bookmarks total` },
              { label: 'Closing in 30d', value: stats.expiring_30_days, sub: 'Published deadlines soon' },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                  {card.label}
                </p>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">{card.value}</p>
                <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Applications by Status</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.applications_by_status}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563eb" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Scholarships by Education Level</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.scholarships_by_level}
                      dataKey="count"
                      nameKey="level"
                      outerRadius={90}
                      label
                    >
                      {stats.scholarships_by_level.map((entry, idx) => (
                        <Cell key={entry.level} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scholarships Tab */}
      {tab === 'scholarships' && (
        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Scholarship</th>
                  <th className="px-4 py-3.5">Level</th>
                  <th className="px-4 py-3.5">Award</th>
                  <th className="px-4 py-3.5">Deadline</th>
                  <th className="px-4 py-3.5">Visibility</th>
                  <th className="px-4 py-3.5">Activity</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scholarships.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge label={s.provider_type || 'Government'} />
                        <p className="font-bold text-slate-900">{s.title}</p>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {s.organization} · {s.official_source}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                      {s.education_level}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-blue-600">{formatINR(s.amount)}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatDate(s.application_deadline)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-1">
                        <span
                          className={`w-fit rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            s.is_published
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {s.is_published ? 'Published' : 'Draft'}
                        </span>
                        {s.featured && (
                          <span className="w-fit rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                            Featured
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {s.saved_count ?? 0} saved · {s.application_count ?? 0} apps
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleVerifyScholarship(s)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100"
                          title="Mark verified today"
                          aria-label="Verify scholarship"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                          aria-label="Edit scholarship"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteScholarship(s)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                          aria-label="Delete scholarship"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Users Tab */}
      {tab === 'users' && (
        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-4 py-3.5">Profile</th>
                  <th className="px-4 py-3.5">Activity</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900">{u.full_name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {[u.college, u.course, u.state].filter(Boolean).join(' · ') || 'Not filled yet'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {u.saved_count} saved · {u.application_count} apps
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                          u.role === 'admin'
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {u.id === currentUser?.id ? (
                        <span className="text-xs text-slate-400">You</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRoleToggle(u)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Make {u.role === 'admin' ? 'Student' : 'Admin'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Applications Tab */}
      {tab === 'applications' && (
        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-4 py-3.5">Scholarship</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900">{a.student_name}</p>
                      <p className="text-xs text-slate-500">{a.student_email}</p>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">
                      {a.scholarship_title}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge label={a.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {formatDate(a.updated_at)}
                    </td>
                  </tr>
                ))}
                {applications.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-400">
                      No student applications tracked yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Scholarship Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-xl font-bold text-slate-900">
                {editingId ? 'Edit Scholarship' : 'Create Scholarship'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveScholarship} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                Title *
                <input
                  required
                  minLength={3}
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Organization *
                <input
                  required
                  minLength={2}
                  value={form.organization}
                  onChange={(e) => setForm((f) => ({ ...f, organization: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Provider Type *
                <select
                  value={form.provider_type}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      provider_type: e.target.value as 'Government' | 'Private' | 'Corporate',
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="Government">Government</option>
                  <option value="Private">Private</option>
                  <option value="Corporate">Corporate</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Official Source *
                <input
                  required
                  value={form.official_source}
                  onChange={(e) => setForm((f) => ({ ...f, official_source: e.target.value }))}
                  placeholder="NSP, Karnataka SSP, AICTE, Buddy4Study, Vidyasaarathi"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Eligible Categories (blank = All)
                <input
                  value={form.eligible_categories}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, eligible_categories: e.target.value }))
                  }
                  placeholder="General, OBC, SC, ST, EWS, Minority"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Published Gender Criteria
                <select
                  value={form.eligible_gender}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      eligible_gender: e.target.value as 'All' | 'Female' | 'Male' | 'Other',
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="All">All genders</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Award Amount (INR) *
                <input
                  required
                  type="number"
                  min={0}
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Education Level *
                <select
                  value={form.education_level}
                  onChange={(e) => setForm((f) => ({ ...f, education_level: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option>High School</option>
                  <option>Diploma</option>
                  <option>Undergraduate</option>
                  <option>Engineering</option>
                  <option>Postgraduate</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Application Deadline
                <input
                  type="date"
                  value={form.application_deadline}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, application_deadline: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Eligible Courses (comma-separated)
                <input
                  value={form.eligible_courses}
                  onChange={(e) => setForm((f) => ({ ...f, eligible_courses: e.target.value }))}
                  placeholder="B.Tech, B.E, M.Sc"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Eligible States (blank = All India)
                <input
                  value={form.eligible_states}
                  onChange={(e) => setForm((f) => ({ ...f, eligible_states: e.target.value }))}
                  placeholder="Karnataka, Tamil Nadu"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Max Annual Income (INR)
                <input
                  type="number"
                  min={0}
                  value={form.maximum_income}
                  onChange={(e) => setForm((f) => ({ ...f, maximum_income: e.target.value }))}
                  placeholder="Leave blank if no cap"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Min Academic %
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.minimum_percentage}
                  onChange={(e) => setForm((f) => ({ ...f, minimum_percentage: e.target.value }))}
                  placeholder="0 - 100"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                Description *
                <textarea
                  required
                  minLength={10}
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                Eligibility Details *
                <textarea
                  required
                  rows={2}
                  value={form.eligibility_details}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, eligibility_details: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                Required Documents (comma-separated) *
                <input
                  required
                  value={form.required_documents}
                  onChange={(e) => setForm((f) => ({ ...f, required_documents: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Official Application URL *
                <input
                  required
                  type="url"
                  value={form.official_url}
                  onChange={(e) => setForm((f) => ({ ...f, official_url: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Verification Badge
                <select
                  value={form.verification_status}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, verification_status: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="Verified">Verified</option>
                  <option value="Official Reference">Official Reference</option>
                  <option value="DEMO DATA">DEMO DATA</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.checked }))}
                  className="h-4 w-4 rounded text-blue-600"
                />
                Published (visible to students)
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                  className="h-4 w-4 rounded text-blue-600"
                />
                Featured on Landing Page
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingId ? 'Save Changes' : 'Create Scholarship'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-xl font-bold text-slate-900">Import Verified Scholarships (JSON)</h2>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close import modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleBulkImport} className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>Paste a JSON array of verified scholarship objects from official sources.</span>
                <button
                  type="button"
                  onClick={() =>
                    setImportText(
                      JSON.stringify(
                        [
                          {
                            title: 'Sample Verified Scheme',
                            organization: 'Official Provider Name',
                            provider_type: 'Government',
                            official_source: 'National Scholarship Portal',
                            description: 'Replace with verified published scheme summary.',
                            amount: 50000,
                            education_level: 'Undergraduate',
                            eligible_courses: 'All',
                            eligible_states: '',
                            eligible_categories: '',
                            eligible_gender: 'All',
                            maximum_income: 500000,
                            minimum_percentage: 60,
                            eligibility_details: 'Replace with official published criteria.',
                            required_documents: 'Marksheets, income proof, Aadhaar',
                            application_deadline: null,
                            official_url: 'https://scholarships.gov.in/All-Scholarships',
                            verification_status: 'Official Reference',
                            is_published: true,
                            featured: false,
                          },
                        ],
                        null,
                        2,
                      ),
                    )
                  }
                  className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-100"
                >
                  Load Template
                </button>
              </div>
              <textarea
                required
                rows={12}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='[{"title": "...", "organization": "...", ...}]'
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={updateExisting}
                  onChange={(e) => setUpdateExisting(e.target.checked)}
                  className="h-4 w-4 rounded text-blue-600"
                />
                Update existing records matching (title + official_source)
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {importing ? 'Importing...' : 'Import to PostgreSQL'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
