import { useState } from 'react'
import { createClaim, type ClaimCreatePayload } from '../api/client'

interface Props {
  onCreated: (claimId: string) => void
  onClose: () => void
}

export default function NewClaimModal({ onCreated, onClose }: Props) {
  const [form, setForm] = useState<ClaimCreatePayload>({
    claim_number: '',
    policyholder: '',
    policy_number: '',
    date_of_loss: '',
    description: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const set = (k: keyof ClaimCreatePayload) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.claim_number.trim() || !form.policyholder.trim()) {
      setError('Claim number and policyholder are required.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const claim = await createClaim(form)
      onCreated(claim.id)
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? 'Failed to create claim.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">New Insurance Claim</h2>
            <p className="text-xs text-slate-500 mt-0.5">Group incidents under one claim case</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-lg leading-none">✕</button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Claim Number <span className="text-red-400">*</span></label>
              <input
                type="text"
                value={form.claim_number}
                onChange={set('claim_number')}
                placeholder="CLM-2026-0042"
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Policy Number</label>
              <input
                type="text"
                value={form.policy_number}
                onChange={set('policy_number')}
                placeholder="POL-000123"
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Policyholder / Organization <span className="text-red-400">*</span></label>
            <input
              type="text"
              value={form.policyholder}
              onChange={set('policyholder')}
              placeholder="Acme Corp"
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Date of Loss</label>
            <input
              type="date"
              value={form.date_of_loss}
              onChange={set('date_of_loss')}
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Description / Notes</label>
            <textarea
              value={form.description}
              onChange={set('description') as any}
              placeholder="Brief summary of the claim…"
              rows={2}
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-sm text-slate-400 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg transition-colors"
            >
              {loading ? 'Creating…' : 'Create Claim'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
