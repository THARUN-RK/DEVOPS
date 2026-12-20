import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { filterSelectOptions, type SelectOption } from '../lib/studentOptions'

interface SearchableSelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder: string
  required?: boolean
  disabled?: boolean
  searchable?: boolean
  searchPlaceholder?: string
  error?: string
  helperText?: string
  optionalHint?: string
  allowClear?: boolean
}

export function SearchableSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
  required = false,
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Search...',
  error,
  helperText,
  optionalHint,
  allowClear = false,
}: SearchableSelectProps) {
  const id = useId()
  const listboxId = `${id}-listbox`
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const activeOptionRef = useRef<HTMLButtonElement>(null)

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const filtered = useMemo(() => filterSelectOptions(options, query), [options, query])

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value],
  )

  // Group filtered options while preserving keyboard flat index
  const grouped = useMemo(() => {
    const groups: { name: string | null; items: { opt: SelectOption; flatIndex: number }[] }[] = []
    filtered.forEach((opt, idx) => {
      const groupName = opt.group || null
      const last = groups[groups.length - 1]
      if (!last || last.name !== groupName) {
        groups.push({ name: groupName, items: [{ opt, flatIndex: idx }] })
      } else {
        last.items.push({ opt, flatIndex: idx })
      }
    })
    return groups
  }, [filtered])

  // Close when clicking outside
  useEffect(() => {
    if (!open) return
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  // Focus search input when opening searchable dropdown
  useEffect(() => {
    if (open && searchable) {
      const timer = window.setTimeout(() => searchInputRef.current?.focus(), 10)
      return () => window.clearTimeout(timer)
    }
  }, [open, searchable])

  // Scroll active keyboard option into view
  useEffect(() => {
    if (open) {
      activeOptionRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex, open])

  const openMenu = () => {
    if (disabled) return
    const selectedIdx = options.findIndex((o) => o.value === value)
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0)
    setQuery('')
    setOpen(true)
  }

  const selectOption = (opt: SelectOption) => {
    onChange(opt.value)
    setOpen(false)
    setQuery('')
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (disabled) return
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        openMenu()
      }
      return
    }

    if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      setQuery('')
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length,
      )
      return
    }
    if (e.key === 'Home') {
      e.preventDefault()
      setActiveIndex(0)
      return
    }
    if (e.key === 'End') {
      e.preventDefault()
      setActiveIndex(Math.max(0, filtered.length - 1))
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const target = filtered[activeIndex]
      if (target) {
        selectOption(target)
      }
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <label
        htmlFor={id}
        className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
      >
        <span>{label}</span>
        {required && <span className="text-rose-500">*</span>}
        {optionalHint && <span className="font-normal text-slate-400">({optionalHint})</span>}
      </label>

      <div className="relative">
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={listboxId}
          aria-invalid={Boolean(error)}
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openMenu())}
          onKeyDown={handleKeyDown}
          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition focus:outline-none ${
            disabled
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              : error
                ? 'border-rose-400 bg-rose-50/40 text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                : open
                  ? 'border-blue-500 bg-white text-slate-900 ring-2 ring-blue-500/20'
                  : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-300 hover:bg-white focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20'
          }`}
        >
          <span className={`truncate ${selectedOption ? 'font-medium text-slate-900' : 'text-slate-400'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            {allowClear && selectedOption && !disabled && (
              <span
                role="button"
                tabIndex={-1}
                aria-label={`Clear ${label}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onChange('')
                }}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                open ? 'rotate-180 text-blue-600' : ''
              }`}
            />
          </span>
        </button>

        {open && !disabled && (
          <div
            className="animate-fade-in absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
            onKeyDown={handleKeyDown}
          >
            {searchable && (
              <div className="border-b border-slate-100 bg-slate-50/70 p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setActiveIndex(0)
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('')
                        setActiveIndex(0)
                        searchInputRef.current?.focus()
                      }}
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              id={listboxId}
              role="listbox"
              aria-label={label}
              className="max-h-60 overflow-y-auto overscroll-contain py-1"
            >
              {grouped.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">
                  No matches found for &ldquo;{query}&rdquo;
                </p>
              ) : (
                grouped.map((group) => (
                  <div key={group.name || '__default'}>
                    {group.name && (
                      <div className="sticky top-0 bg-slate-50 px-3.5 py-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                        {group.name}
                      </div>
                    )}
                    {group.items.map(({ opt, flatIndex }) => {
                      const isSelected = opt.value === value
                      const isActive = flatIndex === activeIndex
                      return (
                        <button
                          key={`${group.name || ''}-${opt.value}`}
                          ref={isActive ? activeOptionRef : undefined}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => selectOption(opt)}
                          className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-sm transition ${
                            isSelected
                              ? 'bg-blue-50 font-semibold text-blue-700'
                              : isActive
                                ? 'bg-slate-100 text-slate-900'
                                : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {isSelected && <Check className="h-4 w-4 shrink-0 text-blue-600" />}
                        </button>
                      )
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {error ? (
        <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>
      ) : helperText ? (
        <p className="mt-1 text-[11px] text-slate-500">{helperText}</p>
      ) : null}
    </div>
  )
}
