import { useEffect, useRef } from 'react'

export interface Filters {
  severity: string[]
  source_type: string[]
  search: string
}

interface Props {
  filters: Filters
  onChange: (filters: Filters) => void
  totalEvents: number
  filteredCount: number
}

const SEVERITIES = ['critical', 'high', 'medium', 'low']
const SOURCES = ['email', 'pdf', 'docx', 'log', 'text']

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'bg-red-700 text-red-100',
  high: 'bg-orange-700 text-orange-100',
  medium: 'bg-yellow-700 text-yellow-100',
  low: 'bg-green-700 text-green-100',
}

function toggle(arr: string[], val: string): string[] {
  return arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]
}

const hasActiveFilters = (f: Filters) =>
  f.severity.length > 0 || f.source_type.length > 0 || f.search.length > 0

export default function FilterBar({ filters, onChange, totalEvents, filteredCount }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  // Keyboard shortcut: / to focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
      {/* Search row */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-700">
        <svg className="w-4 h-4 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          placeholder='Search events… (press / to focus)'
          value={filters.search}
          onChange={e => onChange({ ...filters, search: e.target.value })}
          className="flex-1 bg-transparent text-sm text-slate-200 placeholder-slate-500 focus:outline-none"
        />
        {filters.search && (
          <button
            onClick={() => onChange({ ...filters, search: '' })}
            className="text-slate-500 hover:text-slate-300 text-xs"
          >
            ✕
          </button>
        )}
        <span className="text-xs text-slate-500 shrink-0">
          {filteredCount} / {totalEvents}
        </span>
      </div>

      {/* Filter chips row */}
      <div className="flex flex-wrap gap-3 items-center px-4 py-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs text-slate-500 mr-1">Severity</span>
          {SEVERITIES.map(s => (
            <button
              key={s}
              onClick={() => onChange({ ...filters, severity: toggle(filters.severity, s) })}
              className={`px-2 py-0.5 rounded text-xs font-semibold transition-opacity
                ${SEVERITY_COLORS[s]}
                ${filters.severity.length === 0 || filters.severity.includes(s) ? 'opacity-100' : 'opacity-30'}`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="w-px h-4 bg-slate-700" />

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs text-slate-500 mr-1">Source</span>
          {SOURCES.map(s => (
            <button
              key={s}
              onClick={() => onChange({ ...filters, source_type: toggle(filters.source_type, s) })}
              className={`px-2 py-0.5 rounded text-xs font-medium border transition-opacity
                border-slate-600 text-slate-300
                ${filters.source_type.length === 0 || filters.source_type.includes(s) ? 'opacity-100' : 'opacity-30'}`}
            >
              {s}
            </button>
          ))}
        </div>

        {hasActiveFilters(filters) && (
          <button
            onClick={() => onChange({ severity: [], source_type: [], search: '' })}
            className="text-xs text-slate-500 hover:text-slate-200 ml-auto"
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  )
}
