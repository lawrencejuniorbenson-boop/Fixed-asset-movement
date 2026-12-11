import { useEffect, useState } from 'react'
import { KeyRound, Copy } from 'lucide-react'
import api from '../api/client'

/**
 * The requester's 6-digit movement code. The driver enters it when collecting
 * the items, which starts the trip and alerts everyone. Only the requester
 * (and admins) can see it; the database enforces that.
 */
export default function MovementCodeCard({ request }) {
  const [code, setCode] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    api.get(`/requests/${request.id}/code`)
      .then((res) => { if (!cancelled) setCode(res.data?.data || null) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [request.id])

  if (!code) return null
  const pickedUp = ['in_transport', 'transport_completed', 'closed'].includes(request.status)
  if (pickedUp || ['rejected', 'withdrawn'].includes(request.status)) return null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard unavailable */ }
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl bg-gradient-to-br from-navy-950 to-navy-800 p-5 text-white shadow-card sm:flex-row sm:items-center sm:justify-between print:hidden" aria-labelledby="code-title">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="code-title" className="text-base font-semibold">Movement code</h2>
          <p className="mt-0.5 max-w-md text-sm text-blue-100/80">
            Give this code to the driver only when they collect the items. Entering it starts the trip and alerts the transport officer.
            Keep it private until then.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 self-start sm:self-auto">
        <span className="rounded-lg bg-white px-4 py-2 font-mono text-2xl font-bold tracking-[0.35em] text-navy-900" aria-label={`Movement code ${code.split('').join(' ')}`}>
          {code}
        </span>
        <button type="button" onClick={copy} className="rounded-lg p-2 text-blue-100 hover:bg-white/10" aria-label="Copy code">
          <Copy className="h-4 w-4" aria-hidden="true" />
        </button>
        {copied && <span className="text-xs text-blue-100">Copied</span>}
      </div>
    </section>
  )
}
