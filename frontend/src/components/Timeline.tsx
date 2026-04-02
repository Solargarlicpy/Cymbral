import { format } from 'date-fns'
import { useState } from 'react'
import { deleteEvent, type TimelineEvent } from '../api/client'
import TimelineEventCard from './TimelineEvent'
import FilterBar, { type Filters } from './FilterBar'
import StatsBar from './StatsBar'

interface Props {
  events: TimelineEvent[]
  incidentId: string
  onRefresh: () => void
}

export default function Timeline({ events, incidentId, onRefresh }: Props) {
  const [filters, setFilters] = useState<Filters>({ severity: [], source_type: [], search: '' })

  const filtered = events.filter(e => {
    if (filters.severity.length && !filters.severity.includes(e.severity)) return false
    if (filters.source_type.length && !filters.source_type.includes(e.source_type)) return false
    if (filters.search) {
      const term = filters.search.toLowerCase()
      const match =
        e.description.toLowerCase().includes(term) ||
        e.event_type.toLowerCase().includes(term) ||
        e.source_file.toLowerCase().includes(term) ||
        e.timestamp_raw.toLowerCase().includes(term)
      if (!match) return false
    }
    return true
  })

  const handleDelete = async (eventId: string) => {
    await deleteEvent(incidentId, eventId)
    onRefresh()
  }

  // Group by day
  const byDay: Record<string, TimelineEvent[]> = {}
  for (const e of filtered) {
    const day = format(new Date(e.timestamp), 'yyyy-MM-dd')
    if (!byDay[day]) byDay[day] = []
    byDay[day].push(e)
  }

  if (events.length === 0) {
    return (
      <div className="text-center py-20 text-slate-500">
        <div className="text-5xl mb-4">🕐</div>
        <p className="text-lg font-medium text-slate-400">No events yet</p>
        <p className="text-sm mt-1">Upload incident artifacts using the sidebar to build the timeline.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <StatsBar events={events} />

      <FilterBar
        filters={filters}
        onChange={setFilters}
        totalEvents={events.length}
        filteredCount={filtered.length}
      />

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-600">
          <p>No events match your filters.</p>
          <button
            onClick={() => setFilters({ severity: [], source_type: [], search: '' })}
            className="text-blue-400 text-sm mt-2 hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        Object.entries(byDay).map(([day, dayEvents]) => (
          <div key={day}>
            <div className="flex items-center gap-3 mb-3">
              <div className="text-xs font-semibold text-slate-400 bg-slate-800/80 px-3 py-1 rounded-full border border-slate-700">
                {format(new Date(day), 'EEEE, MMMM d, yyyy')}
              </div>
              <div className="flex-1 h-px bg-slate-800" />
              <span className="text-xs text-slate-600">{dayEvents.length} event{dayEvents.length !== 1 ? 's' : ''}</span>
            </div>

            {dayEvents.map(event => (
              <TimelineEventCard
                key={event.id}
                event={event}
                onDelete={handleDelete}
                searchTerm={filters.search}
              />
            ))}
          </div>
        ))
      )}
    </div>
  )
}
