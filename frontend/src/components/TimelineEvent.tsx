import { format } from 'date-fns'
import type { TimelineEvent as TEvent } from '../api/client'

interface Props {
  event: TEvent
  onDelete: (id: string) => void
  searchTerm?: string
}

const SEVERITY_STYLES: Record<string, string> = {
  critical: 'bg-red-600 text-white',
  high: 'bg-orange-500 text-white',
  medium: 'bg-yellow-500 text-black',
  low: 'bg-green-600 text-white',
}

const SEVERITY_DOT: Record<string, string> = {
  critical: 'bg-red-500',
  high: 'bg-orange-500',
  medium: 'bg-yellow-400',
  low: 'bg-green-500',
}

const SEVERITY_BORDER: Record<string, string> = {
  critical: 'border-red-800',
  high: 'border-orange-800',
  medium: 'border-yellow-800',
  low: 'border-slate-700',
}

const TYPE_ICONS: Record<string, string> = {
  login: '🔑',
  alert: '🚨',
  malware: '🦠',
  exfiltration: '📤',
  email: '📧',
  lateral_movement: '↔️',
  persistence: '⚓',
  discovery: '🔍',
  initial_access: '🚪',
  containment: '🛡️',
  remediation: '🔧',
  other: '📌',
}

function highlight(text: string, term: string): React.ReactNode {
  if (!term) return text
  const idx = text.toLowerCase().indexOf(term.toLowerCase())
  if (idx === -1) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-yellow-400/30 text-yellow-200 rounded px-0.5">
        {text.slice(idx, idx + term.length)}
      </mark>
      {text.slice(idx + term.length)}
    </>
  )
}

export default function TimelineEventCard({ event, onDelete, searchTerm = '' }: Props) {
  const ts = new Date(event.timestamp)

  return (
    <div className="flex gap-4 group mb-4">
      {/* Timeline spine */}
      <div className="flex flex-col items-center pt-1">
        <div className={`w-3 h-3 rounded-full shrink-0 ring-2 ring-slate-900 ${SEVERITY_DOT[event.severity] ?? 'bg-slate-400'}`} />
        <div className="w-px flex-1 bg-slate-800 mt-1" />
      </div>

      {/* Card */}
      <div className={`flex-1 bg-slate-800/80 border rounded-xl p-4 hover:bg-slate-800 transition-colors ${SEVERITY_BORDER[event.severity] ?? 'border-slate-700'}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-base leading-none">{TYPE_ICONS[event.event_type] ?? '📌'}</span>
            <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wide ${SEVERITY_STYLES[event.severity] ?? 'bg-slate-600 text-white'}`}>
              {event.severity}
            </span>
            <span className="text-xs font-medium text-slate-300 bg-slate-700 px-2 py-0.5 rounded">
              {event.event_type.replace(/_/g, ' ')}
            </span>
            <span className="text-xs text-slate-500 border border-slate-700 px-2 py-0.5 rounded font-mono">
              {highlight(event.source_file, searchTerm)}
            </span>
          </div>
          <button
            onClick={() => onDelete(event.id)}
            className="text-slate-700 hover:text-red-400 text-sm opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ml-2"
            title="Remove event"
            aria-label="Remove event"
          >
            ✕
          </button>
        </div>

        <p className="text-slate-200 mt-2.5 text-sm leading-relaxed">
          {highlight(event.description, searchTerm)}
        </p>

        <div className="flex items-center gap-3 mt-3 pt-3 border-t border-slate-700/50">
          <time className="text-xs text-blue-400 font-mono">
            {format(ts, 'yyyy-MM-dd HH:mm:ss')} UTC
          </time>
          {event.timestamp_raw !== event.timestamp && (
            <>
              <span className="text-slate-700">·</span>
              <span className="text-xs text-slate-600 italic" title="Original timestamp string">
                "{event.timestamp_raw}"
              </span>
            </>
          )}
          <span className="ml-auto flex items-center gap-1">
            <span className="text-xs text-slate-600">confidence</span>
            <span className={`text-xs font-semibold ${event.confidence >= 0.8 ? 'text-green-400' : event.confidence >= 0.6 ? 'text-yellow-400' : 'text-slate-500'}`}>
              {Math.round(event.confidence * 100)}%
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}
