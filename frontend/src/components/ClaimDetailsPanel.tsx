import { useState } from 'react'
import { updateClaim, type Claim } from '../api/client'

interface Props {
  claim: Claim
  onUpdated: () => void
}

interface Fields {
  claim_number: string
  policyholder: string
  policy_number: string
  date_of_loss: string
  description: string
}

const STATUS_STYLES: Record<string, string> = {
  open:         'text-blue-400 bg-blue-950/40 border-blue-700/50',
  under_review: 'text-amber-400 bg-amber-950/40 border-amber-700/50',
  closed:       'text-emerald-400 bg-emerald-950/40 border-emerald-700/50',
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  under_review: 'Under Review',
  closed: 'Closed',
}

export default function ClaimDetailsPanel({ claim, onUpdated }: Props) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fields, setFields] = useState<Fields>({
    claim_number: claim.claim_number,
    policyholder: claim.policyholder,
    policy_number: claim.policy_number,
    date_of_loss: claim.date_of_loss,
    description: claim.description,
  })

  const set = (k: keyof Fields) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => setFields(prev => ({ ...prev, [k]: e.target.value }))

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateClaim(claim.id, fields)
      onUpdated()
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setFields({
      claim_number: claim.claim_number,
      policyholder: claim.policyholder,
      policy_number: claim.policy_number,
      date_of_loss: claim.date_of_loss,
      description: claim.description,
    })
    setEditing(false)
  }

  const inputCls = 'w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-blue-500'
  const valueCls = 'text-xs text-slate-200 truncate'
  const labelCls = 'text-xs text-slate-600 mb-0.5'

  return (
    <div className="mx-3 mb-2 rounded-lg border border-slate-700/60 bg-slate-900/60 overflow-hidden">
      {/* Panel header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700/60">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Policy Details</span>
        <div className="flex items-center gap-2">
          {!editing ? (
            <button
              onClick={() => setEditing(true)}
              className="text-xs text-slate-500 hover:text-blue-400 flex items-center gap-1 transition-colors"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button onClick={handleCancel} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="text-xs text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-2 py-0.5 rounded transition-colors"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Fields */}
      <div className="px-3 py-2.5 space-y-2.5">
        {/* Status (read-only here — changed via dropdown in header) */}
        <div className="flex items-center justify-between">
          <span className={labelCls}>Status</span>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${STATUS_STYLES[claim.status] ?? ''}`}>
            {STATUS_LABELS[claim.status] ?? claim.status}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className={labelCls}>Claim #</p>
            {editing
              ? <input value={fields.claim_number} onChange={set('claim_number')} className={inputCls} />
              : <p className={valueCls}>{claim.claim_number || '—'}</p>}
          </div>
          <div>
            <p className={labelCls}>Policy #</p>
            {editing
              ? <input value={fields.policy_number} onChange={set('policy_number')} placeholder="POL-XXXXX" className={inputCls} />
              : <p className={valueCls}>{claim.policy_number || <span className="text-slate-600 italic">not set</span>}</p>}
          </div>
        </div>

        <div>
          <p className={labelCls}>Policyholder</p>
          {editing
            ? <input value={fields.policyholder} onChange={set('policyholder')} className={inputCls} />
            : <p className={valueCls}>{claim.policyholder || '—'}</p>}
        </div>

        <div>
          <p className={labelCls}>Date of Loss</p>
          {editing
            ? <input type="date" value={fields.date_of_loss} onChange={set('date_of_loss')} className={inputCls} />
            : <p className={valueCls}>{claim.date_of_loss || <span className="text-slate-600 italic">not set</span>}</p>}
        </div>

        <div>
          <p className={labelCls}>Description / Notes</p>
          {editing
            ? (
              <textarea
                value={fields.description}
                onChange={set('description')}
                rows={2}
                placeholder="Add notes…"
                className={`${inputCls} resize-none`}
              />
            )
            : <p className={`${valueCls} whitespace-pre-wrap`}>{claim.description || <span className="text-slate-600 italic">no notes</span>}</p>}
        </div>
      </div>
    </div>
  )
}
