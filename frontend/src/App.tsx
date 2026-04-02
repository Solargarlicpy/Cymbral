import { useState, useRef, useEffect } from 'react'
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query'
import { useIncident, useClaims } from './hooks/useIncident'
import UploadZone from './components/UploadZone'
import Timeline from './components/Timeline'
import ExportButton from './components/ExportButton'
import ApiDocs from './components/ApiDocs'
import NewClaimModal from './components/NewClaimModal'
import NewIncidentModal from './components/NewIncidentModal'
import ClaimDetailsPanel from './components/ClaimDetailsPanel'
import {
  deleteIncident, deleteClaim, exportClaim, updateClaim, listClaims,
  globalSearch, type TimelineEvent, type Claim, type Incident,
} from './api/client'
import { format } from 'date-fns'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Main />
    </QueryClientProvider>
  )
}

type Tab = 'timeline' | 'api'

// ── Status badge colours ───────────────────────────────────────────────────────
const STATUS_DOT: Record<string, string> = {
  complete: 'bg-green-500',
  processing: 'bg-blue-400 animate-pulse',
  error: 'bg-red-500',
  open: 'bg-blue-500',
  under_review: 'bg-amber-400',
  closed: 'bg-emerald-500',
}

const CLAIM_STATUS_STYLES: Record<string, {
  border: string, bg: string, dot: string, text: string, label: string, selectText: string
}> = {
  open:         { border: 'border-l-blue-500',   bg: 'bg-blue-950/30',   dot: 'bg-blue-400',    text: 'text-blue-300',   label: 'Open',         selectText: 'text-blue-400'   },
  under_review: { border: 'border-l-amber-500',  bg: 'bg-amber-950/30',  dot: 'bg-amber-400',   text: 'text-amber-300',  label: 'Under Review', selectText: 'text-amber-400'  },
  closed:       { border: 'border-l-emerald-600',bg: 'bg-emerald-950/20',dot: 'bg-emerald-500', text: 'text-emerald-400',label: 'Closed',        selectText: 'text-emerald-400'},
}

// ── Global Search Overlay ──────────────────────────────────────────────────────
const SEARCH_SCOPE_DOT: Record<string, string> = {
  open: 'bg-blue-400', under_review: 'bg-amber-400', closed: 'bg-emerald-500',
}

// Inline search bar + dropdown — no full-screen overlay
function GlobalSearchBar({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('')
  const [scopeClaimId, setScopeClaimId] = useState<string | null>(null)
  const [scopeOpen, setScopeOpen] = useState(false)
  const [scopeSearch, setScopeSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data: claims } = useQuery<Claim[]>({
    queryKey: ['claims'],
    queryFn: () => listClaims(),
    staleTime: 30_000,
  })
  const sortedClaims = [...(claims ?? [])].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )
  const filteredScopeOptions = sortedClaims.filter(c =>
    !scopeSearch ||
    c.claim_number.toLowerCase().includes(scopeSearch.toLowerCase()) ||
    c.policyholder.toLowerCase().includes(scopeSearch.toLowerCase())
  )
  const selectedClaim = sortedClaims.find(c => c.id === scopeClaimId) ?? null

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onClose])

  // Esc to close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  useEffect(() => { inputRef.current?.focus() }, [])

  const { data: allResults, isLoading } = useQuery<TimelineEvent[]>({
    queryKey: ['global-search', q],
    queryFn: () => globalSearch(q, 200),
    enabled: q.trim().length >= 2,
    staleTime: 10_000,
  })

  const claimIncidentIds = selectedClaim
    ? new Set(selectedClaim.incidents.map(i => i.id))
    : null

  const results = allResults
    ? claimIncidentIds
      ? allResults.filter(e => claimIncidentIds.has(e.incident_id))
      : allResults
    : undefined

  const SEVERITY_COLORS: Record<string, string> = {
    critical: 'text-red-400', high: 'text-orange-400', medium: 'text-yellow-400', low: 'text-green-400',
  }

  const showPanel = q.trim().length >= 2 || isLoading

  return (
    <div ref={containerRef} className="relative flex-1 max-w-xl">
      {/* Search input bar */}
      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-slate-800 transition-colors
        ${showPanel ? 'border-blue-500 rounded-b-none border-b-slate-700' : 'border-slate-600 hover:border-slate-500'}`}>
        <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          placeholder={selectedClaim ? `Search in ${selectedClaim.claim_number}…` : 'Search events…'}
          value={q}
          onChange={e => setQ(e.target.value)}
          className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none min-w-0"
        />
        {q && (
          <button onClick={() => setQ('')} className="text-slate-500 hover:text-slate-300 text-xs shrink-0">✕</button>
        )}
        <kbd className="px-1.5 py-0.5 rounded border border-slate-600 text-xs text-slate-600 font-mono shrink-0">Esc</kbd>
      </div>

      {/* Dropdown panel */}
      {showPanel && (
        <div className="absolute left-0 right-0 top-full z-50 bg-slate-900 border border-blue-500 border-t-slate-700 rounded-b-xl shadow-2xl overflow-hidden">

          {/* Scope row */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900">
            <span className="text-xs text-slate-600 shrink-0">Search in:</span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setScopeOpen(o => !o)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors
                  ${scopeOpen ? 'border-blue-500 bg-slate-800 text-slate-200'
                    : selectedClaim ? 'border-slate-600 bg-slate-800 text-slate-200 hover:border-slate-500'
                    : 'border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-500 hover:text-slate-300'}`}
              >
                {selectedClaim ? (
                  <>
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${SEARCH_SCOPE_DOT[selectedClaim.status] ?? 'bg-slate-500'}`} />
                    <span className="max-w-[120px] truncate">{selectedClaim.claim_number}</span>
                  </>
                ) : (
                  <span>All Claims</span>
                )}
                <svg className={`w-3 h-3 text-slate-500 transition-transform shrink-0 ${scopeOpen ? 'rotate-180' : ''}`}
                  fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Scope dropdown — positioned below, fixed width, with scroll */}
              {scopeOpen && (
                <div className="absolute z-[60] top-full left-0 mt-1 w-64 bg-slate-900 border border-slate-600 rounded-xl shadow-2xl overflow-hidden">
                  {/* Filter input */}
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-700 bg-slate-900">
                    <svg className="w-3 h-3 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      autoFocus
                      type="text"
                      value={scopeSearch}
                      onChange={e => setScopeSearch(e.target.value)}
                      placeholder="Filter claims…"
                      className="flex-1 bg-transparent text-xs text-slate-200 placeholder-slate-600 focus:outline-none"
                    />
                    {scopeSearch && (
                      <button type="button" onClick={() => setScopeSearch('')} className="text-slate-600 hover:text-slate-400 text-xs">✕</button>
                    )}
                  </div>

                  {/* Scrollable options */}
                  <div className="overflow-y-auto" style={{ maxHeight: '200px' }}>
                    {/* All Claims */}
                    <button
                      type="button"
                      onClick={() => { setScopeClaimId(null); setScopeOpen(false); setScopeSearch('') }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors
                        ${scopeClaimId === null ? 'bg-blue-950/40' : 'hover:bg-slate-800'}`}
                    >
                      <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                      <span className="text-xs font-semibold text-slate-200 flex-1">All Claims</span>
                      {scopeClaimId === null && (
                        <svg className="w-3.5 h-3.5 text-blue-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </button>

                    <div className="h-px bg-slate-800 mx-3" />

                    {filteredScopeOptions.length === 0 && scopeSearch ? (
                      <p className="text-xs text-slate-600 text-center py-3">No claims match</p>
                    ) : (
                      filteredScopeOptions.map(c => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => { setScopeClaimId(c.id); setScopeOpen(false); setScopeSearch('') }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors
                            ${scopeClaimId === c.id ? 'bg-blue-950/40' : 'hover:bg-slate-800'}`}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${SEARCH_SCOPE_DOT[c.status] ?? 'bg-slate-500'}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-slate-200 truncate">{c.claim_number}</p>
                            <p className="text-xs text-slate-500 truncate">{c.policyholder}</p>
                          </div>
                          {scopeClaimId === c.id && (
                            <svg className="w-3.5 h-3.5 text-blue-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </button>
                      ))
                    )}
                  </div>

                  <div className="px-3 py-1.5 border-t border-slate-800 text-xs text-slate-700">
                    {sortedClaims.length} claim{sortedClaims.length !== 1 ? 's' : ''} · newest first
                  </div>
                </div>
              )}
            </div>

            {selectedClaim && (
              <button
                onClick={() => setScopeClaimId(null)}
                className="text-xs text-slate-600 hover:text-slate-400 transition-colors"
              >
                Clear
              </button>
            )}

            {results !== undefined && (
              <span className="ml-auto text-xs text-slate-600">
                {results.length} result{results.length !== 1 ? 's' : ''}
                {selectedClaim && <span className="text-slate-700"> · {selectedClaim.claim_number}</span>}
              </span>
            )}
          </div>

          {/* Results */}
          <div className="overflow-y-auto" style={{ maxHeight: '340px' }}>
            {isLoading && <p className="text-center text-slate-500 py-8 text-sm animate-pulse">Searching…</p>}
            {results?.length === 0 && !isLoading && (
              <p className="text-center text-slate-600 py-8 text-sm">
                No events found for "{q}"{selectedClaim ? ` in ${selectedClaim.claim_number}` : ''}
              </p>
            )}
            {results?.map(e => (
              <div key={e.id} className="px-4 py-3 border-b border-slate-800 hover:bg-slate-800/60 transition-colors">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className={`text-xs font-bold uppercase ${SEVERITY_COLORS[e.severity]}`}>{e.severity}</span>
                  <span className="text-xs text-slate-400 bg-slate-700/80 px-1.5 py-0.5 rounded">{e.event_type.replace(/_/g, ' ')}</span>
                  {e.incident_name && <span className="text-xs text-slate-500 italic">in {e.incident_name}</span>}
                  <time className="text-xs text-blue-400 font-mono ml-auto">{format(new Date(e.timestamp), 'MMM d HH:mm')}</time>
                </div>
                <p className="text-xs text-slate-300 leading-snug">{e.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Claim row in sidebar ───────────────────────────────────────────────────────
function ClaimRow({
  claim, selectedId, onSelectIncident, onDeleted, onIncidentCreated, onRefresh,
}: {
  claim: Claim
  selectedId: string | null
  onSelectIncident: (id: string) => void
  onDeleted: () => void
  onIncidentCreated: (id: string) => void
  onRefresh: () => void
}) {
  const [open, setOpen] = useState(true)
  const [showDetails, setShowDetails] = useState(false)
  const [showNewIncident, setShowNewIncident] = useState(false)
  const qc = useQueryClient()

  const handleDeleteClaim = async () => {
    if (!confirm(`Delete claim "${claim.claim_number}"? Incidents will be unlinked but not deleted.`)) return
    await deleteClaim(claim.id)
    onDeleted()
  }

  const handleDeleteIncident = async (inc: Incident) => {
    if (!confirm(`Delete incident "${inc.name}"?`)) return
    await deleteIncident(inc.id)
    onRefresh()
  }

  const handleStatusChange = async (status: string) => {
    await updateClaim(claim.id, { status })
    qc.invalidateQueries({ queryKey: ['claims'] })
  }

  const hasProcessing = claim.incidents.some(i => i.status === 'processing')

  return (
    <>
      {showNewIncident && (
        <NewIncidentModal
          claims={[claim]}
          preselectedClaimId={claim.id}
          onCreated={id => { setShowNewIncident(false); onIncidentCreated(id); onRefresh() }}
          onClose={() => setShowNewIncident(false)}
        />
      )}

      {/* Claim header */}
      {(() => {
        const s = CLAIM_STATUS_STYLES[claim.status] ?? CLAIM_STATUS_STYLES.open
        return (
        <div className={`group border-b border-slate-800/60 border-l-2 transition-colors ${s.border}`}>
          <div
            className={`flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors ${open ? s.bg : 'hover:bg-slate-800/30'}`}
            onClick={() => setOpen(o => !o)}
          >
            <span className="text-slate-600 text-xs">{open ? '▼' : '▶'}</span>
            <span className={`w-2 h-2 rounded-full shrink-0 ${s.dot}`} />
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-bold truncate ${s.text}`}>{claim.claim_number}</p>
              <p className="text-xs text-slate-500 truncate">{claim.policyholder}</p>
            </div>
            {hasProcessing && <span className="text-xs text-blue-400 animate-pulse">●</span>}
            <button
              onClick={e => { e.stopPropagation(); setShowDetails(d => !d) }}
              className={`transition-colors opacity-0 group-hover:opacity-100 ${showDetails ? s.text : 'text-slate-600 hover:text-slate-300'}`}
              title="View / edit policy details"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
            <button
              onClick={e => { e.stopPropagation(); handleDeleteClaim() }}
              className="text-slate-700 hover:text-red-400 text-sm opacity-0 group-hover:opacity-100 transition-opacity"
              title="Delete claim"
            >🗑</button>
          </div>

          {open && (
            <div className={`pb-1 ${s.bg}`}>
              {showDetails && (
                <ClaimDetailsPanel
                  claim={claim}
                  onUpdated={() => qc.invalidateQueries({ queryKey: ['claims'] })}
                />
              )}
              {/* Claim meta */}
              <div className="mx-3 mb-1 px-2 py-1.5 bg-slate-900/60 rounded-lg border border-slate-700/50">
                <div className="flex items-center gap-2">
                  {/* Colour-coded status selector */}
                  <select
                    value={claim.status}
                    onChange={e => handleStatusChange(e.target.value)}
                    onClick={e => e.stopPropagation()}
                    className={`text-xs bg-transparent font-semibold focus:outline-none cursor-pointer ${s.text}`}
                  >
                    <option value="open"         className="bg-slate-900 text-blue-400">● Open</option>
                    <option value="under_review"  className="bg-slate-900 text-amber-400">● Under Review</option>
                    <option value="closed"        className="bg-slate-900 text-emerald-400">● Closed</option>
                  </select>
                  {claim.date_of_loss && (
                    <span className="text-xs text-slate-600 ml-auto">Loss: {claim.date_of_loss}</span>
                  )}
                </div>
                {/* Export claim buttons */}
                <div className="flex gap-1 mt-1.5">
                  <button
                    onClick={() => exportClaim(claim.id, 'pdf')}
                    className={`flex-1 text-xs px-2 py-1 rounded transition-colors border ${s.border} ${s.text} hover:bg-slate-800`}
                  >
                    Export PDF
                  </button>
                  <button
                    onClick={() => exportClaim(claim.id, 'json')}
                    className="flex-1 text-xs px-2 py-1 bg-slate-700/50 hover:bg-slate-700 text-slate-300 rounded transition-colors"
                  >
                    Export JSON
                  </button>
                </div>
              </div>

            {/* Incidents under this claim */}
            {claim.incidents.map(inc => (
              <div
                key={inc.id}
                className={`group/inc flex items-center gap-2 pl-6 pr-3 py-2 cursor-pointer transition-colors border-l-2
                  ${selectedId === inc.id
                    ? 'bg-slate-700/60 border-l-blue-500'
                    : 'border-l-transparent hover:bg-slate-800/40'}`}
                onClick={() => onSelectIncident(inc.id)}
              >
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[inc.status] ?? 'bg-slate-400'}`} />
                <span className="text-xs text-slate-300 truncate flex-1">{inc.name}</span>
                <button
                  onClick={e => { e.stopPropagation(); handleDeleteIncident(inc) }}
                  className="text-slate-700 hover:text-red-400 text-xs opacity-0 group-hover/inc:opacity-100 transition-opacity"
                  title="Delete incident"
                >✕</button>
              </div>
            ))}

            {claim.incidents.length === 0 && (
              <p className="pl-6 pr-3 py-1.5 text-xs text-slate-700">No incidents yet</p>
            )}

            {/* Add incident to claim */}
            <button
              onClick={() => setShowNewIncident(true)}
              className="w-full pl-6 pr-3 py-1.5 text-left text-xs text-slate-600 hover:text-blue-400 hover:bg-slate-800/30 transition-colors flex items-center gap-1"
            >
              <span className="text-base leading-none">+</span> Add Incident
            </button>
          </div>
          )}
        </div>
        )
      })()}
    </>
  )
}

// ── Main shell ─────────────────────────────────────────────────────────────────
function Main() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('timeline')
  const [searchActive, setSearchActive] = useState(false)
  const [showNewClaim, setShowNewClaim] = useState(false)
  const [showNewIncident, setShowNewIncident] = useState(false)

  const qc = useQueryClient()
  const { data: claims, refetch: refetchClaims } = useClaims()
  const { data: incident, refetch: refetchIncident } = useIncident(selectedId)

  const refresh = () => { refetchClaims(); qc.invalidateQueries({ queryKey: ['incidents'] }) }

  const handleIncidentCreated = (id: string) => { setSelectedId(id); refresh() }
  const handleUploaded = () => { refetchIncident(); refresh() }

  const isProcessing = incident?.status === 'processing'

  // Keyboard shortcut Cmd+K
  const shortcutRef = useRef(false)
  if (!shortcutRef.current) {
    shortcutRef.current = true
    window.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setSearchActive(true) }
    })
  }

  return (
    <div className="h-screen overflow-hidden bg-slate-950 text-slate-100 flex flex-col">
      {showNewClaim && (
        <NewClaimModal
          onCreated={_id => { setShowNewClaim(false); refresh() }}
          onClose={() => setShowNewClaim(false)}
        />
      )}
      {showNewIncident && (
        <NewIncidentModal
          claims={claims ?? []}
          onCreated={id => { setShowNewIncident(false); handleIncidentCreated(id) }}
          onClose={() => setShowNewIncident(false)}
        />
      )}

      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900 px-6 py-3 flex items-center gap-4 shrink-0">
        <div className="flex items-center gap-2.5 mr-4">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-sm font-bold">⏱</div>
          <div>
            <h1 className="text-sm font-bold text-white leading-none">Cymbral</h1>
            <p className="text-xs text-slate-500 leading-none mt-0.5">Cyber Insurance Claims Tool</p>
          </div>
        </div>

        <nav className="flex gap-1">
          {(['timeline', 'api'] as Tab[]).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize
                ${tab === t ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}>
              {t === 'api' ? 'API Docs' : 'Timeline'}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex-1 max-w-xl">
          {searchActive ? (
            <GlobalSearchBar onClose={() => setSearchActive(false)} />
          ) : (
            <button
              onClick={() => setSearchActive(true)}
              className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-400 hover:text-slate-200 text-xs transition-colors"
            >
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span>Search events…</span>
              <kbd className="ml-auto px-1.5 py-0.5 rounded border border-slate-600 text-xs text-slate-600 font-mono">⌘K</kbd>
            </button>
          )}
        </div>

        {selectedId && incident?.status === 'complete' && tab === 'timeline' && (
          <ExportButton incidentId={selectedId} />
        )}
      </header>

      {tab === 'api' ? (
        <main className="flex-1 overflow-y-auto p-8 bg-slate-950"><ApiDocs /></main>
      ) : (
        <div className="flex flex-1 min-h-0">
          {/* ── Sidebar ── */}
          <aside className="w-72 border-r border-slate-800 bg-slate-900 flex flex-col shrink-0">
            {/* Upload zone */}
            <div className="p-3 border-b border-slate-800">
              <UploadZone
                incidentId={selectedId}
                onIncidentCreated={handleIncidentCreated}
                onUploaded={handleUploaded}
              />
            </div>

            {/* Action buttons */}
            <div className="flex gap-2 px-3 py-2 border-b border-slate-800">
              <button
                onClick={() => setShowNewClaim(true)}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium bg-blue-700/30 hover:bg-blue-700/50 text-blue-300 border border-blue-700/40 rounded-lg transition-colors"
              >
                <span className="text-base leading-none">+</span> New Claim
              </button>
              <button
                onClick={() => setShowNewIncident(true)}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium bg-slate-700/50 hover:bg-slate-700 text-slate-300 border border-slate-600/50 rounded-lg transition-colors"
              >
                <span className="text-base leading-none">+</span> New Incident
              </button>
            </div>

            {/* Claims + Incidents list */}
            <div className="flex-1 overflow-y-auto">
              {/* Claims */}
              {(claims ?? []).length > 0 && (
                <div className="pt-1">
                  <div className="px-3 py-1.5 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Claims ({claims?.length})
                  </div>
                  {claims?.map(claim => (
                    <ClaimRow
                      key={claim.id}
                      claim={claim}
                      selectedId={selectedId}
                      onSelectIncident={id => setSelectedId(id)}
                      onDeleted={refresh}
                      onIncidentCreated={handleIncidentCreated}
                      onRefresh={refresh}
                    />
                  ))}
                </div>
              )}

              {/* Empty state */}
              {(claims ?? []).length === 0 && (
                <div className="px-4 py-8 text-center">
                  <p className="text-xs text-slate-700 mb-3">No claims yet.</p>
                  <button
                    onClick={() => setShowNewClaim(true)}
                    className="text-xs text-blue-500 hover:text-blue-400 underline"
                  >
                    Create your first claim
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* ── Main content ── */}
          <main className="flex-1 overflow-y-auto bg-slate-950">
            {!selectedId ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-8">
                <div className="text-6xl mb-5">🔎</div>
                <h2 className="text-xl font-semibold text-slate-300 mb-2">No incident selected</h2>
                <p className="text-slate-600 text-sm max-w-sm mb-8">
                  Create a claim, add incidents, then drag &amp; drop artifact files to build the timeline.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowNewClaim(true)}
                    className="px-5 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors"
                  >
                    + New Claim
                  </button>
                  <button
                    onClick={() => setShowNewIncident(true)}
                    disabled={(claims ?? []).length === 0}
                    title={(claims ?? []).length === 0 ? 'Create a claim first' : ''}
                    className="px-5 py-2.5 text-sm font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-300 border border-slate-700 rounded-xl transition-colors"
                  >
                    + New Incident
                  </button>
                </div>
                <div className="mt-10 grid grid-cols-3 gap-4 text-left max-w-lg w-full">
                  {[
                    { icon: '📧', label: 'Emails', desc: '.eml files' },
                    { icon: '📄', label: 'Reports', desc: '.pdf, .docx' },
                    { icon: '📊', label: 'SOC Logs', desc: '.csv, .json' },
                  ].map(({ icon, label, desc }) => (
                    <div key={label} className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-center">
                      <div className="text-2xl mb-1">{icon}</div>
                      <p className="text-sm font-medium text-slate-300">{label}</p>
                      <p className="text-xs text-slate-600">{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-6">
                {/* Incident header with claim badge */}
                <div className="mb-6">
                  {incident?.claim_id && (
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className="text-xs text-slate-600">Claim</span>
                      <span className="text-xs text-blue-400 font-mono bg-blue-900/20 border border-blue-800/40 px-2 py-0.5 rounded">
                        {claims?.find(c => c.id === incident.claim_id)?.claim_number ?? incident.claim_id.slice(0, 8)}
                      </span>
                      <span className="text-xs text-slate-600">·</span>
                      <span className="text-xs text-slate-500">
                        {claims?.find(c => c.id === incident.claim_id)?.policyholder}
                      </span>
                    </div>
                  )}
                  <h2 className="text-2xl font-bold text-white">{incident?.name}</h2>
                  <div className="flex items-center gap-3 mt-1">
                    <span className={`flex items-center gap-1.5 text-xs ${
                      isProcessing ? 'text-blue-400' :
                      incident?.status === 'complete' ? 'text-green-400' : 'text-red-400'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isProcessing ? 'bg-blue-400 animate-pulse' : incident?.status === 'complete' ? 'bg-green-400' : 'bg-red-400'}`} />
                      {isProcessing ? 'Processing files…' : incident?.status}
                    </span>
                    <span className="text-slate-700">·</span>
                    <span className="text-xs text-slate-500">{incident?.events?.length ?? 0} events</span>
                    {incident?.created_at && (
                      <>
                        <span className="text-slate-700">·</span>
                        <span className="text-xs text-slate-600">Created {format(new Date(incident.created_at), 'MMM d, yyyy')}</span>
                      </>
                    )}
                  </div>
                </div>

                <Timeline
                  events={incident?.events ?? []}
                  incidentId={selectedId}
                  onRefresh={() => refetchIncident()}
                />
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  )
}
