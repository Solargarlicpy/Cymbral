import { useState, useRef, useEffect } from 'react'
import { createIncident, type Claim } from '../api/client'

interface Props {
  claims: Claim[]
  preselectedClaimId?: string | null
  onCreated: (incidentId: string) => void
  onClose: () => void
}

const STATUS_DOT: Record<string, string> = {
  open: 'bg-blue-400',
  under_review: 'bg-amber-400',
  closed: 'bg-emerald-500',
}

const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  under_review: 'Under Review',
  closed: 'Closed',
}

const STATUS_TEXT: Record<string, string> = {
  open: 'text-blue-400',
  under_review: 'text-amber-400',
  closed: 'text-emerald-400',
}

export default function NewIncidentModal({ claims, preselectedClaimId, onCreated, onClose }: Props) {
  // Sort newest → oldest by default
  const sortedClaims = [...claims].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  const [name, setName] = useState('')
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(preselectedClaimId ?? null)
  const [search, setSearch] = useState('')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const dropdownRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selectedClaim = sortedClaims.find(c => c.id === selectedClaimId) ?? null

  const filtered = sortedClaims.filter(c =>
    !search ||
    c.claim_number.toLowerCase().includes(search.toLowerCase()) ||
    c.policyholder.toLowerCase().includes(search.toLowerCase()) ||
    c.policy_number.toLowerCase().includes(search.toLowerCase())
  )

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
        setSearch('')
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Focus search input when dropdown opens
  useEffect(() => {
    if (dropdownOpen) setTimeout(() => searchRef.current?.focus(), 50)
  }, [dropdownOpen])

  const selectClaim = (id: string) => {
    setSelectedClaimId(id)
    setDropdownOpen(false)
    setSearch('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Incident name is required.'); return }
    if (!selectedClaimId) { setError('Please select a claim.'); return }
    setLoading(true)
    setError('')
    try {
      const inc = await createIncident(name.trim(), selectedClaimId)
      onCreated(inc.id)
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? 'Failed to create incident.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">New Incident</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {selectedClaim
                ? <>Under <span className="text-blue-400 font-medium">{selectedClaim.claim_number}</span> — {selectedClaim.policyholder}</>
                : 'Choose a claim to file this incident under'}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-lg leading-none">✕</button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">

          {/* Claim dropdown */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Associate with Claim <span className="text-red-400">*</span>
            </label>

            {claims.length === 0 ? (
              <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-xs text-slate-500">
                No claims exist yet — create a claim first.
              </div>
            ) : (
              <div ref={dropdownRef} className="relative">
                {/* Trigger */}
                <button
                  type="button"
                  onClick={() => setDropdownOpen(o => !o)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-colors
                    ${dropdownOpen
                      ? 'border-blue-500 bg-slate-800'
                      : selectedClaim
                        ? 'border-slate-600 bg-slate-800 hover:border-slate-500'
                        : 'border-slate-600 bg-slate-800 hover:border-slate-500'}`}
                >
                  {selectedClaim ? (
                    <>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[selectedClaim.status] ?? 'bg-slate-500'}`} />
                      <div className="flex-1 min-w-0">
                        <span className="text-sm text-slate-100 font-medium">{selectedClaim.claim_number}</span>
                        <span className="text-xs text-slate-500 ml-2">{selectedClaim.policyholder}</span>
                      </div>
                    </>
                  ) : (
                    <span className="text-sm text-slate-500 flex-1">Select a claim…</span>
                  )}
                  <svg
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Dropdown panel */}
                {dropdownOpen && (
                  <div className="absolute z-10 w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl shadow-2xl overflow-hidden">
                    {/* Search */}
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-700">
                      <svg className="w-3.5 h-3.5 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      <input
                        ref={searchRef}
                        type="text"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search claims…"
                        className="flex-1 bg-transparent text-xs text-slate-200 placeholder-slate-600 focus:outline-none"
                      />
                      {search && (
                        <button type="button" onClick={() => setSearch('')} className="text-slate-600 hover:text-slate-400 text-xs">✕</button>
                      )}
                    </div>

                    {/* Options */}
                    <div className="max-h-48 overflow-y-auto">
                      {filtered.length === 0 ? (
                        <p className="text-xs text-slate-600 text-center py-4">No claims match "{search}"</p>
                      ) : (
                        filtered.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => selectClaim(c.id)}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors
                              ${selectedClaimId === c.id ? 'bg-blue-950/50' : 'hover:bg-slate-800'}`}
                          >
                            <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[c.status] ?? 'bg-slate-500'}`} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-slate-200 truncate">{c.claim_number}</span>
                                <span className={`text-xs ${STATUS_TEXT[c.status] ?? 'text-slate-500'}`}>
                                  {STATUS_LABEL[c.status] ?? c.status}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 truncate">{c.policyholder}</p>
                            </div>
                            {selectedClaimId === c.id && (
                              <svg className="w-4 h-4 text-blue-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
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
            )}
          </div>

          {/* Incident name */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Incident Name <span className="text-red-400">*</span>
            </label>
            <input
              autoFocus
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Ransomware Deployment, Phishing Campaign"
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500"
            />
            <p className="text-xs text-slate-600 mt-1">Upload artifact files after creating the incident.</p>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-sm text-slate-400 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !selectedClaimId || claims.length === 0}
              className="flex-1 px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              {loading ? 'Creating…' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
