import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { uploadFiles, createIncident } from '../api/client'

interface Props {
  incidentId: string | null
  onIncidentCreated: (id: string) => void
  onUploaded: () => void
}

const ACCEPTED = {
  'message/rfc822': ['.eml'],
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/json': ['.json'],
  'text/csv': ['.csv'],
  'text/plain': ['.txt', '.log'],
}

export default function UploadZone({ incidentId, onIncidentCreated, onUploaded }: Props) {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback(async (files: File[]) => {
    if (!files.length) return
    setError(null)
    setLoading(true)
    try {
      let id = incidentId
      if (!id) {
        const incidentName = name.trim() || `Incident ${new Date().toLocaleDateString()}`
        const incident = await createIncident(incidentName)
        id = incident.id
        onIncidentCreated(id)
      }
      await uploadFiles(id, files)
      onUploaded()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setLoading(false)
    }
  }, [incidentId, name, onIncidentCreated, onUploaded])

  const { getRootProps, getInputProps, isDragActive, acceptedFiles } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    multiple: true,
  })

  return (
    <div className="space-y-3">
      {!incidentId && (
        <input
          type="text"
          placeholder="Incident name (optional)"
          value={name}
          onChange={e => setName(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
        />
      )}

      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors
          ${isDragActive ? 'border-blue-400 bg-blue-900/20' : 'border-slate-600 hover:border-slate-400'}
          ${loading ? 'opacity-50 pointer-events-none' : ''}`}
      >
        <input {...getInputProps()} />
        <div className="text-4xl mb-3">📁</div>
        {isDragActive ? (
          <p className="text-blue-300">Drop files here...</p>
        ) : (
          <div>
            <p className="text-slate-300 font-medium">Drag &amp; drop incident artifacts</p>
            <p className="text-slate-500 text-sm mt-1">.eml · .pdf · .docx · .json · .csv · .txt</p>
          </div>
        )}
        {acceptedFiles.length > 0 && !loading && (
          <p className="text-green-400 text-sm mt-2">{acceptedFiles.length} file(s) selected</p>
        )}
        {loading && <p className="text-blue-300 mt-2 animate-pulse">Uploading &amp; processing...</p>}
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}
    </div>
  )
}
