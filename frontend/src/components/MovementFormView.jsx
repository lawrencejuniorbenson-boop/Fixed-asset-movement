import React, { useState } from 'react'
import { formatDate } from '../lib/format'
import { Download } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { downloadMovementFormPdf } from '../utils/formPdf'

export default function MovementFormView({ request }) {
  const { user } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!request) return null

  const items = request.items || []
  // Keep 10 rows to mirror official physical document
  const rows = [...items]
  while (rows.length < 10) {
    rows.push({
      item_no: rows.length + 1,
      name_of_asset: '',
      asset_code: ''
    })
  }

  const download = async () => {
    setBusy(true)
    try {
      await downloadMovementFormPdf(request, user?.name)
    } catch (err) {
      console.error(err)
      toast.error('The PDF could not be created. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden print:border-none print:shadow-none print:rounded-none">
      {/* Utility Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <p className="text-sm font-semibold text-navy-900">Official movement form</p>
          <p className="text-xs text-slate-500">
            {request.status === 'closed'
              ? 'Completed. The PDF shows every approval.'
              : 'Not complete yet. The PDF states its current status and leaves pending approvals blank.'}
          </p>
        </div>
        <button type="button" onClick={download} disabled={busy} className="btn-primary btn-sm self-start sm:self-auto">
          <Download className="h-4 w-4" aria-hidden="true" />
          {busy ? 'Preparing PDF…' : 'Download official movement form (PDF)'}
        </button>
      </div>

      {/* The Printable Official Document Sheet */}
      <div className="p-8 sm:p-12 max-w-3xl mx-auto bg-white text-slate-900  print:p-0">
        {/* Document Header */}
        <div className="text-center pb-6 border-b-2 border-slate-900">
          <h1 className="text-lg font-bold tracking-widest uppercase text-slate-900">
            FIXED ASSET MOVEMENT FORM
          </h1>
          <p className="text-[11px] font-medium tracking-wider text-slate-500 mt-1 uppercase">
            Asset Management &amp; Archives Department
          </p>
        </div>

        {/* Metadata Fields */}
        <div className="mt-6 space-y-3.5 text-xs">
          <div className="flex items-baseline">
            <span className="font-semibold text-slate-800 w-64 uppercase tracking-wider text-[11px]">
              PRESENT LOCATION OF THE ASSET:
            </span>
            <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-medium text-slate-900">
              {request.present_location}
            </span>
          </div>

          <div className="flex items-baseline">
            <span className="font-semibold text-slate-800 w-64 uppercase tracking-wider text-[11px]">
              NEW LOCATION OF THE ASSET:
            </span>
            <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-medium text-slate-900">
              {request.new_location}
            </span>
          </div>

          <div className="flex items-baseline">
            <span className="font-semibold text-slate-800 w-64 uppercase tracking-wider text-[11px]">
              PURPOSE FOR THE MOVEMENT:
            </span>
            <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-medium text-slate-900">
              {request.purpose}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="flex items-baseline">
              <span className="font-semibold text-slate-800 w-52 uppercase tracking-wider text-[11px]">
                OFFICER DOING THE MOVEMENT:
              </span>
              <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-medium text-slate-900">
                {request.officer_doing_movement || request.requester_name}
              </span>
            </div>

            <div className="flex items-baseline">
              <span className="font-semibold text-slate-800 w-28 uppercase tracking-wider text-[11px]">
                SIGNATURE:
              </span>
              <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 italic text-slate-800">
                {request.signature_requester || '—'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="flex items-baseline">
              <span className="font-semibold text-slate-800 w-36 uppercase tracking-wider text-[11px]">
                AUTHORIZED BY:
              </span>
              <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-medium text-slate-900">
                {request.head_approver_name || (request.authorized_by ? `${request.authorized_by} (approval pending)` : '—')}
              </span>
            </div>

            <div className="flex items-baseline">
              <span className="font-semibold text-slate-800 w-20 uppercase tracking-wider text-[11px]">
                DATE:
              </span>
              <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-medium text-slate-900">
                {formatDate(request.movement_date)}
              </span>
            </div>
          </div>
        </div>

        {/* Schedule of Assets (Clean Grid from the Original Document) */}
        <div className="mt-8">
          <table className="w-full border-collapse border border-slate-800 text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-800">
                <th className="border border-slate-800 px-3 py-2 text-center w-12 font-bold uppercase text-slate-900">
                  No.
                </th>
                <th className="border border-slate-800 px-4 py-2 text-left font-bold uppercase text-slate-900">
                  NAME OF ASSET
                </th>
                <th className="border border-slate-800 px-4 py-2 text-left w-56 font-bold uppercase text-slate-900">
                  ASSET CODE
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx} className="h-8 border-b border-slate-800">
                  <td className="border border-slate-800 px-3 py-1.5 text-center font-semibold text-slate-700">
                    {row.item_no || idx + 1}
                  </td>
                  <td className="border border-slate-800 px-4 py-1.5 font-medium text-slate-900 uppercase">
                    {row.name_of_asset || ''}
                  </td>
                  <td className="border border-slate-800 px-4 py-1.5 font-mono text-slate-800">
                    {row.asset_code || ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Authorization Section: Approved by Asset Management & Archives Department Pool */}
        <div className="mt-8 pt-4 border-t-2 border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <span>Authorized by Asset &amp; Archives Department Pool</span>
                  <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-slate-200 uppercase ">
                    AMA Pool
                  </span>
                </p>
                <div className="mt-2.5 flex items-baseline gap-2">
                  <span className="text-xs font-medium text-slate-700 uppercase">Authorizing Officer:</span>
                  <span className="min-w-[220px] border-b border-dotted border-slate-400 font-semibold text-slate-900">
                    {request.ama_head_name || request.ama_officer_name || '.............................................'}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-xs font-medium text-slate-700 uppercase">Signature:</span>
                  <span className="min-w-[220px] border-b border-dotted border-slate-400 italic text-slate-800">
                    {request.ama_head_signature || request.ama_head_name || '.......................................'}
                  </span>
                </div>
              </div>

              {request.ama_officer_name && (
                <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                  <span className="text-blue-700 font-medium">Verified by (Asset &amp; Archives Pool): </span>
                  <span className="font-semibold text-slate-900">{request.ama_officer_name}</span>
                  {request.ama_officer_approved_at && (
                    <span className="text-slate-400 ml-1">on {formatDate(request.ama_officer_approved_at)}</span>
                  )}
                </div>
              )}
            </div>

            {/* Approval Status Stamp */}
            <div className="flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 bg-blue-50/50 min-w-[180px]">
              <span className="text-[10px] uppercase font-semibold text-blue-700 tracking-wider">
                Status
              </span>
              <span className="text-xs font-bold uppercase text-blue-950 mt-0.5 text-center">
                {request.status.replace(/_/g, ' ')}
              </span>
              {request.ama_head_approved_at && (
                <span className="text-[10px] text-blue-700 mt-0.5">
                  {formatDate(request.ama_head_approved_at)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Fulfillment Annex (Transport / IT): recorded values only */}
        {request.transport_task && (
          <div className="mt-8 space-y-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-900">
              {request.fulfillment_type === 'it' ? 'IT move' : 'Transport'}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                ['Officer', request.transport_task.assigned_officer_name],
                [request.fulfillment_type === 'it' ? 'Carrier / vehicle' : 'Vehicle details', request.transport_task.vehicle_details],
                ['Vehicle number', request.transport_task.vehicle_number],
                ['Driver / contractor', request.transport_task.driver_name || request.transport_task.vendor_name],
                ['Scheduled date', request.transport_task.scheduled_date ? formatDate(request.transport_task.scheduled_date) : null]
              ].map(([label, value]) => (
                <div key={label}>
                  <span className="block text-slate-500">{label}</span>
                  <span className="block font-semibold text-slate-900">{value || '—'}</span>
                </div>
              ))}
            </div>
            {request.transport_task.completed_at && (
              <p className="font-medium text-emerald-700">Delivered on {formatDate(request.transport_task.completed_at)}.</p>
            )}
            {request.ama_closed_at && (
              <p className="text-navy-900">Asset register updated and closed on {formatDate(request.ama_closed_at)}.</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

