import { useQuery } from '@tanstack/react-query'
import { getIncident, listIncidents, listClaims, getClaim, type Incident, type Claim } from '../api/client'

export function useIncident(id: string | null) {
  return useQuery<Incident>({
    queryKey: ['incident', id],
    queryFn: () => getIncident(id!),
    enabled: !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'processing' ? 2000 : false
    },
  })
}

export function useIncidents() {
  return useQuery<Incident[]>({
    queryKey: ['incidents'],
    queryFn: listIncidents,
  })
}

export function useClaims() {
  return useQuery<Claim[]>({
    queryKey: ['claims'],
    queryFn: listClaims,
  })
}

export function useClaim(id: string | null) {
  return useQuery<Claim>({
    queryKey: ['claim', id],
    queryFn: () => getClaim(id!),
    enabled: !!id,
    refetchInterval: (query) => {
      const incidents = query.state.data?.incidents ?? []
      return incidents.some(i => i.status === 'processing') ? 2000 : false
    },
  })
}
