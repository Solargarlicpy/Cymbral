import type { TimelineEvent } from '../api/client'
import { format } from 'date-fns'

interface Props {
  events: TimelineEvent[]
}

const SEVERITY_CONFIG = [
  { key: 'critical', label: 'Critical', bg: 'bg-red-500/20', text: 'text-red-400', bar: 'bg-red-500' },
  { key: 'high',     label: 'High',     bg: 'bg-orange-500/20', text: 'text-orange-400', bar: 'bg-orange-500' },
  { key: 'medium',   label: 'Medium',   bg: 'bg-yellow-500/20', text: 'text-yellow-400', bar: 'bg-yellow-400' },
  { key: 'low',      label: 'Low',      bg: 'bg-green-500/20', text: 'text-green-400', bar: 'bg-green-500' },
]

export default function StatsBar({ events }: Props) {
  if (!events.length) return null

  const counts = events.reduce((acc, e) => {
    acc[e.severity] = (acc[e.severity] ?? 0) + 1
    return acc
  }, {} as Record<string, number>)

  const sorted = [...events].sort((a, b) => a.timestamp.localeCompare(b.timestamp))
  const first = sorted[0]
  const last = sorted[sorted.length - 1]

  const sourceMap = events.reduce((acc, e) => {
    acc[e.source_type] = (acc[e.source_type] ?? 0) + 1
    return acc
  }, {} as Record<string, number>)

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
      {/* Severity breakdown */}
      <div className="col-span-2 bg-slate-800 border border-slate-700 rounded-xl p-4">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Severity Breakdown</p>
        <div className="space-y-2">
          {SEVERITY_CONFIG.map(({ key, label, text, bar }) => {
            const count = counts[key] ?? 0
            const pct = events.length ? Math.round((count / events.length) * 100) : 0
            return (
              <div key={key} className="flex items-center gap-2">
                <span className={`text-xs w-14 ${text}`}>{label}</span>
                <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div className={`h-full ${bar} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs text-slate-400 w-8 text-right">{count}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Time span */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Time Span</p>
        <div className="space-y-2">
          <div>
            <p className="text-xs text-slate-500">First event</p>
            <p className="text-xs font-mono text-blue-400">{format(new Date(first.timestamp), 'MMM d HH:mm')}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Last event</p>
            <p className="text-xs font-mono text-blue-400">{format(new Date(last.timestamp), 'MMM d HH:mm')}</p>
          </div>
        </div>
      </div>

      {/* Sources */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Sources</p>
        <div className="space-y-1">
          {Object.entries(sourceMap).map(([src, count]) => (
            <div key={src} className="flex justify-between items-center">
              <span className="text-xs text-slate-400 capitalize">{src}</span>
              <span className="text-xs font-semibold text-slate-300 bg-slate-700 px-1.5 py-0.5 rounded">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
