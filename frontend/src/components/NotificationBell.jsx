import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, PackagePlus, Truck, CalendarCheck, CheckCheck, CalendarClock, CalendarX } from 'lucide-react'
import api from '../api/client'
import { timeAgo } from '../lib/format'

const ICONS = { items_added: PackagePlus, en_route: Truck, trip_assigned: CalendarCheck, trip_updated: CalendarClock, trip_unassigned: CalendarX }
const POLL_MS = 30000

/**
 * In-app notifications (written by the database). Polls every 30 seconds and
 * whenever the tab becomes visible again.
 */
export default function NotificationBell({ tone = 'dark', align = 'left' }) {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  const load = useCallback(async () => {
    try {
      const res = await api.get('/notifications')
      setItems(res.data?.data || [])
    } catch {
      /* keep the last list */
    }
  }, [])

  useEffect(() => {
    load()
    const timer = setInterval(load, POLL_MS)
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [load])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const unread = items.filter((n) => !n.read_at)

  const openItem = async (n) => {
    setOpen(false)
    if (!n.read_at) {
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)))
      api.post('/notifications', { ids: [n.id] }).catch(() => {})
    }
    if (n.movement_request_id) navigate(`/requests/${n.movement_request_id}`)
  }

  const markAll = async () => {
    setItems((list) => list.map((x) => ({ ...x, read_at: x.read_at || new Date().toISOString() })))
    await api.post('/notifications', { ids: null }).catch(() => {})
  }

  const btn = tone === 'dark'
    ? 'text-blue-100 hover:bg-white/10 hover:text-white'
    : 'text-slate-600 hover:bg-slate-100'

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); if (!open) load() }}
        className={`relative rounded-lg p-2 ${btn}`}
        aria-label={unread.length ? `Notifications, ${unread.length} unread` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unread.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white ring-2 ring-navy-950">
            {unread.length > 9 ? '9+' : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute top-11 z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xl ${align === 'right' ? 'right-0' : 'left-0'}`}
          role="dialog"
          aria-label="Notifications"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-navy-900">Notifications</p>
            {unread.length > 0 && (
              <button type="button" onClick={markAll} className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800">
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</p>
          ) : (
            <ul className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">
              {items.map((n) => {
                const Icon = ICONS[n.kind] || Bell
                return (
                  <li key={n.id}>
                    <button type="button" onClick={() => openItem(n)} className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50 ${n.read_at ? '' : 'bg-blue-50/60'}`}>
                      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${n.read_at ? 'bg-slate-100 text-slate-500' : 'bg-blue-600 text-white'}`}>
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-navy-900">{n.title}</span>
                        {n.body && <span className="mt-0.5 block text-[13px] leading-snug text-slate-600">{n.body}</span>}
                        <span className="mt-1 block text-xs text-slate-400">{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
