import { exportIncident } from '../api/client'

interface Props {
  incidentId: string
}

export default function ExportButton({ incidentId }: Props) {
  return (
    <div className="flex gap-2">
      <button
        onClick={() => exportIncident(incidentId, 'json')}
        className="px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-700 hover:bg-slate-600 border border-slate-600 text-slate-200 transition-colors"
      >
        Export JSON
      </button>
      <button
        onClick={() => exportIncident(incidentId, 'pdf')}
        className="px-3 py-1.5 rounded-lg text-sm font-medium bg-blue-700 hover:bg-blue-600 border border-blue-600 text-white transition-colors"
      >
        Export PDF
      </button>
    </div>
  )
}
