import axios from 'axios'

const api = axios.create({ baseURL: '/incidents' })
const rootApi = axios.create({ baseURL: '/' })

export interface Incident {
  id: string
  name: string
  status: string
  created_at: string
  claim_id: string | null
  events?: TimelineEvent[]
}

export interface TimelineEvent {
  id: string
  incident_id: string
  timestamp: string
  timestamp_raw: string
  event_type: string
  description: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  source_file: string
  source_type: string
  confidence: number
  incident_name?: string
}

export interface Claim {
  id: string
  claim_number: string
  policyholder: string
  policy_number: string
  date_of_loss: string
  description: string
  created_at: string
  status: 'open' | 'under_review' | 'closed'
  incidents: Incident[]
}

// ── Incidents ──────────────────────────────────────────────────────────────────

export const createIncident = (name: string, claim_id?: string | null) =>
  api.post<Incident>('', { name, claim_id: claim_id ?? null }).then(r => r.data)

export const listIncidents = () =>
  api.get<Incident[]>('').then(r => r.data)

export const getIncident = (id: string) =>
  api.get<Incident>(`/${id}`).then(r => r.data)

export const deleteIncident = (id: string) =>
  api.delete(`/${id}`).then(r => r.data)

export const uploadFiles = (id: string, files: File[]) => {
  const form = new FormData()
  files.forEach(f => form.append('files', f))
  return api.post(`/${id}/upload`, form).then(r => r.data)
}

export const deleteEvent = (incidentId: string, eventId: string) =>
  api.delete(`/${incidentId}/events/${eventId}`).then(r => r.data)

export const exportIncident = (id: string, format: 'json' | 'pdf') => {
  window.open(`/incidents/${id}/export?format=${format}`, '_blank')
}

// ── Claims ─────────────────────────────────────────────────────────────────────

export interface ClaimCreatePayload {
  claim_number: string
  policyholder: string
  policy_number?: string
  date_of_loss?: string
  description?: string
}

export const createClaim = (data: ClaimCreatePayload) =>
  rootApi.post<Claim>('/claims', data).then(r => r.data)

export const listClaims = () =>
  rootApi.get<Claim[]>('/claims').then(r => r.data)

export const getClaim = (id: string) =>
  rootApi.get<Claim>(`/claims/${id}`).then(r => r.data)

export const updateClaim = (id: string, data: { status?: string; description?: string }) =>
  rootApi.patch<Claim>(`/claims/${id}`, data).then(r => r.data)

export const deleteClaim = (id: string) =>
  rootApi.delete(`/claims/${id}`).then(r => r.data)

export const assignIncidentToClaim = (claimId: string, incidentId: string) =>
  rootApi.post(`/claims/${claimId}/incidents/${incidentId}`).then(r => r.data)

export const unassignIncidentFromClaim = (claimId: string, incidentId: string) =>
  rootApi.delete(`/claims/${claimId}/incidents/${incidentId}`).then(r => r.data)

export const exportClaim = (claimId: string, format: 'json' | 'pdf') => {
  window.open(`/claims/${claimId}/export?format=${format}`, '_blank')
}

// ── Search ─────────────────────────────────────────────────────────────────────

export const globalSearch = (query: string, limit = 50): Promise<TimelineEvent[]> =>
  rootApi.get('/search', { params: { q: query, limit } }).then(r => r.data)
