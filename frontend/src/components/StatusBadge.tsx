const STATUS_STYLES: Record<string, string> = {
  Eligible: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Applied: 'bg-blue-50 text-blue-700 border-blue-200',
  'Under Review': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Planning to Apply': 'bg-amber-50 text-amber-700 border-amber-200',
  'Needs more information': 'bg-amber-50 text-amber-700 border-amber-200',
  Interested: 'bg-slate-100 text-slate-700 border-slate-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  'Not eligible': 'bg-rose-50 text-rose-700 border-rose-200',
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Official Reference': 'bg-teal-50 text-teal-800 border-teal-200',
  'DEMO DATA': 'bg-amber-50 text-amber-800 border-amber-200',
  Government: 'bg-blue-50 text-blue-800 border-blue-200',
  Private: 'bg-violet-50 text-violet-800 border-violet-200',
  Corporate: 'bg-indigo-50 text-indigo-800 border-indigo-200',
}

export function StatusBadge({ label, className = '' }: { label: string; className?: string }) {
  const style = STATUS_STYLES[label] || 'bg-slate-100 text-slate-700 border-slate-200'
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style} ${className}`}
    >
      {label}
    </span>
  )
}
