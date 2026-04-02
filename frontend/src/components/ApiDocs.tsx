const BASE = 'http://localhost:8000'

interface Endpoint {
  method: 'GET' | 'POST' | 'DELETE'
  path: string
  description: string
  example?: string
}

const ENDPOINTS: Endpoint[] = [
  { method: 'POST', path: '/incidents', description: 'Create a new incident case', example: `curl -X POST ${BASE}/incidents \\
  -H "Content-Type: application/json" \\
  -d '{"name": "Ransomware Attack Mar 2024"}'` },
  { method: 'GET', path: '/incidents', description: 'List all incidents' },
  { method: 'GET', path: '/incidents/{id}', description: 'Get incident with all events sorted chronologically' },
  { method: 'DELETE', path: '/incidents/{id}', description: 'Delete an incident and all its events' },
  { method: 'POST', path: '/incidents/{id}/upload', description: 'Upload artifact files (.eml, .pdf, .docx, .csv, .json, .txt)', example: `curl -X POST ${BASE}/incidents/{id}/upload \\
  -F "files=@alert_log.csv" \\
  -F "files=@ir_report.pdf"` },
  { method: 'GET', path: '/incidents/{id}/events', description: 'Get events with filters', example: `${BASE}/incidents/{id}/events?severity=critical&severity=high&search=ransomware` },
  { method: 'DELETE', path: '/incidents/{id}/events/{eventId}', description: 'Remove a specific event from the timeline' },
  { method: 'GET', path: '/search', description: 'Search events across ALL incidents', example: `${BASE}/search?q=lateral+movement&limit=20` },
  { method: 'GET', path: '/incidents/{id}/export', description: 'Export timeline as JSON or PDF', example: `${BASE}/incidents/{id}/export?format=pdf` },
]

const METHOD_COLORS: Record<string, string> = {
  GET: 'bg-blue-600 text-blue-100',
  POST: 'bg-green-700 text-green-100',
  DELETE: 'bg-red-700 text-red-100',
}

function CodeBlock({ children }: { children: string }) {
  const copy = () => navigator.clipboard.writeText(children)
  return (
    <div className="relative group mt-2">
      <pre className="bg-slate-950 border border-slate-700 rounded-lg p-3 text-xs font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap">
        {children}
      </pre>
      <button
        onClick={copy}
        className="absolute top-2 right-2 px-2 py-0.5 text-xs bg-slate-700 hover:bg-slate-600 rounded opacity-0 group-hover:opacity-100 transition-opacity"
      >
        Copy
      </button>
    </div>
  )
}

export default function ApiDocs() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white mb-1">API Reference</h2>
        <p className="text-slate-400 text-sm">
          Base URL: <code className="bg-slate-800 px-2 py-0.5 rounded text-blue-400 font-mono text-xs">{BASE}</code>
          <span className="mx-2 text-slate-600">·</span>
          Interactive docs: <a href={`${BASE}/docs`} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline text-xs">{BASE}/docs</a>
        </p>
      </div>

      {/* Auth */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <h3 className="font-semibold text-white mb-2">Authentication</h3>
        <p className="text-slate-400 text-sm mb-3">
          By default, the API requires no authentication. To enable API key protection, set <code className="bg-slate-900 px-1.5 py-0.5 rounded text-yellow-300 text-xs">API_KEY</code> in <code className="bg-slate-900 px-1.5 py-0.5 rounded text-xs text-slate-300">backend/.env</code>, then pass the key in every request:
        </p>
        <CodeBlock>{`curl -H "X-API-Key: your-secret-key" ${BASE}/incidents`}</CodeBlock>
      </div>

      {/* Supported file types */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <h3 className="font-semibold text-white mb-3">Supported Document Types</h3>
        <div className="grid grid-cols-3 gap-2">
          {[
            ['.eml', 'Email (RFC-2822)'],
            ['.pdf', 'PDF reports'],
            ['.docx', 'Word documents'],
            ['.csv', 'SOC alert logs'],
            ['.json', 'Structured logs'],
            ['.txt / .log', 'Plain text'],
          ].map(([ext, desc]) => (
            <div key={ext} className="bg-slate-900 rounded-lg p-3 border border-slate-700">
              <p className="font-mono text-xs text-blue-400">{ext}</p>
              <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Endpoints */}
      <div className="space-y-3">
        <h3 className="font-semibold text-white">Endpoints</h3>
        {ENDPOINTS.map((ep, i) => (
          <div key={i} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <span className={`px-2 py-0.5 rounded text-xs font-bold ${METHOD_COLORS[ep.method]}`}>
                {ep.method}
              </span>
              <code className="text-sm font-mono text-slate-200">{ep.path}</code>
            </div>
            <p className="text-slate-400 text-sm mt-1.5">{ep.description}</p>
            {ep.example && <CodeBlock>{ep.example}</CodeBlock>}
          </div>
        ))}
      </div>

      {/* Event schema */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <h3 className="font-semibold text-white mb-3">TimelineEvent Schema</h3>
        <CodeBlock>{`{
  "id": "uuid",
  "incident_id": "uuid",
  "timestamp": "2024-03-10T02:47:11+00:00",  // UTC ISO 8601
  "timestamp_raw": "2024-03-10 02:47 UTC",    // original string
  "event_type": "initial_access",             // see type list below
  "description": "...",
  "severity": "critical",                     // low | medium | high | critical
  "source_file": "alerts.csv",
  "source_type": "log",                       // email | pdf | docx | log | text
  "confidence": 0.95                          // 0.0–1.0
}`}</CodeBlock>
        <p className="text-xs text-slate-500 mt-3">
          Event types: <span className="font-mono text-slate-400">login · alert · malware · exfiltration · email · lateral_movement · persistence · discovery · initial_access · containment · remediation · other</span>
        </p>
      </div>
    </div>
  )
}
