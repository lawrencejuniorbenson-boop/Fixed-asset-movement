import { useState } from 'react'
import { PackagePlus, Plus, Trash2, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { errorText } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

/**
 * Lets the requester add items until the assets are picked up (e.g. on the
 * movement date). After approval has started, added items are flagged and
 * the AMA pool, the Transport/IT officers and the driver are notified.
 */
export default function AddItemsPanel({ request, onDone }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState([{ name_of_asset: '', asset_code: '' }])
  const [busy, setBusy] = useState(false)
  const afterApproval = request.status !== 'pending_head'

  const set = (i, k, v) => setRows((r) => r.map((row, idx) => (idx === i ? { ...row, [k]: v } : row)))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.post(`/requests/${request.id}/items`, { items: rows })
      toast.success(afterApproval
        ? 'Items added. The AMA pool and the transport team have been notified.'
        : 'Items added.')
      setRows([{ name_of_asset: '', asset_code: '' }])
      setOpen(false)
      await onDone()
    } catch (err) {
      toast.error(errorText(err, 'Could not add the items.'))
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary print:hidden">
        <PackagePlus className="h-4 w-4" aria-hidden="true" /> Add items
      </button>
    )
  }

  return (
    <section className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm ring-4 ring-blue-50 print:hidden" aria-labelledby="add-items-title">
      <h2 id="add-items-title" className="section-title">Add items</h2>
      {afterApproval && (
        <p className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          These items were not part of the approved list. They will be marked “added after approval”, recorded in the audit trail,
          and the AMA pool, the transport officers and the driver will be notified.
        </p>
      )}
      <form onSubmit={submit} className="mt-4 space-y-3">
        <ol className="space-y-2">
          {rows.map((row, i) => (
            <li key={i} className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[1fr_12rem]">
                <input aria-label={`Asset name ${i + 1}`} className="input-field" value={row.name_of_asset} onChange={(e) => set(i, 'name_of_asset', e.target.value)} placeholder="Asset name" required={i === 0} />
                <input aria-label={`Asset code ${i + 1}`} className="input-field font-mono" value={row.asset_code} onChange={(e) => set(i, 'asset_code', e.target.value)} placeholder="Asset code" />
              </div>
              {rows.length > 1 && (
                <button type="button" onClick={() => setRows((r) => r.filter((_, idx) => idx !== i))} className="mt-1 rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove row ${i + 1}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ol>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button type="button" onClick={() => setRows((r) => [...r, { name_of_asset: '', asset_code: '' }])} className="btn-ghost btn-sm self-start">
            <Plus className="h-4 w-4" aria-hidden="true" /> Another item
          </button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Adding…' : 'Add items'}</button>
          </div>
        </div>
      </form>
    </section>
  )
}
