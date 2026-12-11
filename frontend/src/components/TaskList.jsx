import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronRight } from 'lucide-react'
import StatusBadge from './StatusBadge'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../lib/format'
import { isDriver } from '../lib/workflow'

export const taskPath = (t) => `/${t.fulfillment_type === 'it' ? 'it-logistics' : 'transport'}/${t.id}`

// What happens next on this move, from the viewer's point of view.
function nextStep(t, user) {
  switch (t.status) {
    case 'pending_assignment':
      return { text: isDriver(user) ? 'Not scheduled yet' : 'Schedule the move', tone: 'action' }
    case 'officer_assigned':
      if (isDriver(user)) return { text: 'Get the code from the requester at pickup', tone: 'action' }
      return { text: t.driver_id ? 'Waiting for the driver to enter the code' : 'Enter the movement code at pickup', tone: t.driver_id ? 'wait' : 'action' }
    case 'in_progress':
      return { text: isDriver(user) ? 'On route' : 'Confirm delivery when it arrives', tone: isDriver(user) ? 'wait' : 'action' }
    case 'completed':
      return { text: t.completed_at ? `Delivered ${formatDate(t.completed_at)}` : 'Delivered', tone: 'done' }
    default:
      return { text: '', tone: 'wait' }
  }
}

const STEP_CLS = {
  action: 'text-blue-700 font-medium',
  wait: 'text-slate-500',
  done: 'text-emerald-700'
}

function itemsLine(items = []) {
  if (!items.length) return { first: '—', more: '' }
  return { first: items[0].name_of_asset || 'Asset', more: items.length > 1 ? `+${items.length - 1} more` : '' }
}

/**
 * Transport / IT moves: a table on wide screens (one column per fact),
 * labelled cards on phones.
 */
export default function TaskList({ tasks, empty = 'No moves here.' }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  if (!tasks?.length) return <p className="px-5 py-10 text-center text-sm text-slate-500">{empty}</p>

  return (
    <>
      {/* Desktop / tablet */}
      <div className="hidden md:block">
        <table className="w-full table-fixed text-sm">
          <colgroup>
            <col className="w-[10rem]" />
            <col />
            <col className="w-[15%]" />
            <col className="w-[19%]" />
            <col className="w-[15rem]" />
          </colgroup>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th scope="col" className="px-5 py-2.5 font-medium">Reference</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Route</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Assets</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Driver &amp; vehicle</th>
              <th scope="col" className="px-3 py-2.5 pr-5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tasks.map((t) => {
              const href = taskPath(t)
              const it = itemsLine(t.items)
              const step = nextStep(t, user)
              return (
                <tr key={t.id} onClick={() => navigate(href)} className="cursor-pointer align-top transition-colors hover:bg-slate-50">
                  <td className="px-5 py-3.5">
                    <Link to={href} onClick={(e) => e.stopPropagation()} className="font-mono text-[13px] font-medium text-navy-900 hover:text-blue-700">
                      {t.request?.reference_no || `Move ${t.id}`}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">{t.scheduled_date ? formatDate(t.scheduled_date) : 'Date not set'}</p>
                    <span className="badge badge-gray mt-1">{t.fulfillment_type === 'it' ? 'IT' : 'Transport'}</span>
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="truncate text-slate-800" title={t.request?.present_location}>{t.request?.present_location || '—'}</p>
                    <p className="flex min-w-0 items-center gap-1 text-slate-800" title={t.request?.new_location}>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-label="to" />
                      <span className="truncate">{t.request?.new_location || '—'}</span>
                    </p>
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="truncate font-medium text-navy-900" title={it.first}>{it.first}</p>
                    <p className="text-xs text-slate-500">{(t.items || []).length} item{(t.items || []).length === 1 ? '' : 's'}{it.more ? ` · ${it.more}` : ''}</p>
                  </td>
                  <td className="px-3 py-3.5">
                    <p className={`truncate ${t.driver_name ? 'text-navy-900' : 'text-slate-400'}`}>{t.driver_name || 'No driver yet'}</p>
                    <p className="truncate text-xs text-slate-500">
                      {t.vehicle_details || t.vehicle_number
                        ? <>{t.vehicle_details}{t.vehicle_number && <span className="ml-1 font-mono text-slate-700">{t.vehicle_number}</span>}</>
                        : 'Vehicle not set'}
                    </p>
                  </td>
                  <td className="px-3 py-3.5 pr-5">
                    <StatusBadge status={t.status} className="max-w-full" />
                    {step.text && <p className={`mt-1 text-xs ${STEP_CLS[step.tone]}`}>{step.text}</p>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Phones */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {tasks.map((t) => {
          const it = itemsLine(t.items)
          const step = nextStep(t, user)
          return (
            <li key={t.id}>
              <Link to={taskPath(t)} className="block px-4 py-4 hover:bg-slate-50">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[13px] font-medium text-navy-900">{t.request?.reference_no || `Move ${t.id}`}</span>
                    <span className="badge badge-gray ml-2">{t.fulfillment_type === 'it' ? 'IT' : 'Transport'}</span>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
                <dl className="mt-3 grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1.5 text-[13px]">
                  <dt className="text-slate-500">From</dt><dd className="text-slate-800">{t.request?.present_location || '—'}</dd>
                  <dt className="text-slate-500">To</dt><dd className="text-slate-800">{t.request?.new_location || '—'}</dd>
                  <dt className="text-slate-500">Date</dt><dd className="text-slate-800">{t.scheduled_date ? formatDate(t.scheduled_date) : 'Not set'}</dd>
                  <dt className="text-slate-500">Assets</dt><dd className="text-slate-800">{it.first}{it.more && <span className="text-slate-500"> {it.more}</span>}</dd>
                  <dt className="text-slate-500">Driver</dt><dd className={t.driver_name ? 'text-slate-800' : 'text-slate-400'}>{t.driver_name || 'No driver yet'}</dd>
                  <dt className="text-slate-500">Vehicle</dt>
                  <dd className="text-slate-800">
                    {t.vehicle_details || t.vehicle_number
                      ? <>{t.vehicle_details}{t.vehicle_number && <span className="ml-1 font-mono">{t.vehicle_number}</span>}</>
                      : <span className="text-slate-400">Not set</span>}
                  </dd>
                </dl>
                {step.text && (
                  <p className={`mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[13px] ${STEP_CLS[step.tone]}`}>
                    {step.text}
                    <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </p>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
