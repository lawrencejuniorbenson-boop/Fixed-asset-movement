import { useState, useEffect } from 'react'
import { Plus, Search, X, ShieldAlert, Users as UsersIcon, Pencil, Trash2, Eye, EyeOff, KeyRound } from 'lucide-react'
import api from '../api/client'
import { useAuth, errorText } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import LoadingSkeleton from '../components/LoadingSkeleton'
import EmptyState from '../components/EmptyState'
import { ROLES, roleLabel, canManageUsers, canManageDrivers } from '../lib/workflow'
import { driverEmail, isDriverEmail, formatPhone, normalizePhone } from '../lib/phone'

const EMPTY = { name: '', email: '', phone: '', role: 'requesting_officer', department: '', staff_id: '', password: '' }

const LOGIN_MESSAGE = {
  active: (n) => `${n} can sign in now with the password you set.`,
  confirm_email: (n, e) => `Sign-in account created. Supabase emailed ${e} a confirmation link; after confirming, ${n} can sign in with the password you set.`,
  exists: (n, e) => `${e} already has a sign-in account. Ask ${n} to sign in, or reset the password in Supabase (Authentication → Users).`
}

function PasswordField({ value, onChange, required, label = 'Temporary password' }) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <label className="label" htmlFor="u-password">
        {label} {!required && <span className="font-normal text-slate-400">(optional)</span>}
      </label>
      <div className="relative">
        <input
          id="u-password"
          type={show ? 'text' : 'password'}
          className="input-field pr-10"
          value={value}
          onChange={onChange}
          minLength={8}
          required={required}
          autoComplete="new-password"
        />
        <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600" aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <p className="hint">At least 8 characters. Give it to the person; they sign in with their email and this password.</p>
    </div>
  )
}

function UserDialog({ initial, onClose, onSaved, openMode, driversOnly }) {
  const toast = useToast()
  const editing = !!initial?.id
  const [form, setForm] = useState(initial?.id ? { ...EMPTY, ...initial } : driversOnly ? { ...EMPTY, role: 'driver', department: 'Transport' } : EMPTY)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const isDriverRole = form.role === 'driver'

  const submit = async (e) => {
    e.preventDefault()
    if (!editing && isDriverRole && normalizePhone(form.phone).length < 9) {
      toast.error('Enter the driver’s phone number. They will use it to sign in.')
      return
    }
    if (!editing && isDriverRole && !openMode && !form.password) {
      toast.error('Set a password so the driver can sign in.')
      return
    }
    setBusy(true)
    try {
      if (editing) {
        await api.post(`/users/${initial.id}`, { name: form.name, role: form.role, department: form.department, staff_id: form.staff_id })
        if (!openMode && !initial.has_login && form.password) {
          const res = await api.post(`/users/${initial.id}/login`, form)
          toast.success(LOGIN_MESSAGE[res.data?.data?.status]?.(form.name, form.email) || `${form.name} updated.`)
        } else if (!openMode && initial.has_login && form.password) {
          await api.post(`/users/${initial.id}/password`, { password: form.password })
          toast.success(`${form.name} updated and the password was reset.`)
        } else {
          toast.success(`${form.name} updated.`)
        }
      } else {
        const payload = isDriverRole
          ? { ...form, email: driverEmail(form.phone), phone: normalizePhone(form.phone), department: form.department || 'Transport' }
          : form
        const res = await api.post('/users', openMode ? { ...payload, password: '' } : payload)
        const login = res.data?.data?.login
        toast.success(openMode
          ? `${form.name} added. They can now be chosen under “Acting as”.`
          : isDriverRole && login
            ? `${form.name} added. They sign in with phone number ${formatPhone(form.phone)} and the password you set.`
            : login ? LOGIN_MESSAGE[login](form.name, form.email.trim().toLowerCase()) : `${form.name} added as a profile (no sign-in account).`)
      }
      await onSaved()
      onClose()
    } catch (err) {
      toast.error(errorText(err, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="user-dialog-title" className="section-title">{driversOnly ? (editing ? 'Edit driver' : 'Add driver') : editing ? 'Edit user' : 'Add user'}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="u-name">Full name</label>
            <input id="u-name" className="input-field" value={form.name} onChange={set('name')} required autoFocus />
          </div>
          {!driversOnly && (
            <div>
              <label className="label" htmlFor="u-role">Role</label>
              <select id="u-role" className="input-field" value={form.role} onChange={set('role')}>
                {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
          )}
          {isDriverRole ? (
            <div>
              <label className="label" htmlFor="u-phone">Phone number</label>
              <input id="u-phone" type="tel" inputMode="tel" className="input-field" value={editing ? formatPhone(initial.phone || (initial.email || '').split('@')[0]) : form.phone} onChange={set('phone')} required={!editing} disabled={editing} placeholder="e.g. 024 123 4567" autoComplete="off" />
              <p className="hint">{editing ? 'The phone number can’t be changed here.' : 'The driver signs in with this number.'}</p>
            </div>
          ) : (
            <div>
              <label className="label" htmlFor="u-email">Work email</label>
              <input id="u-email" type="email" className="input-field" value={form.email} onChange={set('email')} required disabled={editing} />
              {editing && <p className="hint">Email can't be changed here.</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="u-dept">Department</label>
              <input id="u-dept" className="input-field" value={form.department || ''} onChange={set('department')} />
            </div>
            <div>
              <label className="label" htmlFor="u-staff">Staff ID</label>
              <input id="u-staff" className="input-field" value={form.staff_id || ''} onChange={set('staff_id')} />
            </div>
          </div>
          {!openMode && !editing && (
            <PasswordField value={form.password} onChange={set('password')} required={isDriverRole} label={isDriverRole ? 'Password' : 'Temporary password'} />
          )}
          {!openMode && editing && (
            initial.has_login ? (
              <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                <p className="flex items-center gap-2 text-sm font-medium text-emerald-800">
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" /> Can sign in
                </p>
                <PasswordField value={form.password} onChange={set('password')} required={false} label="Reset password" />
              </div>
            ) : (
              <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-medium text-navy-900">No sign-in account yet</p>
                <PasswordField value={form.password} onChange={set('password')} required={false} label="Create one with this password" />
              </div>
            )
          )}
          {!openMode && (
            <p className="text-xs text-slate-500">
              Sign-in accounts appear in Supabase under Authentication → Users and work immediately.
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Saving…' : editing ? 'Save changes' : driversOnly ? 'Add driver' : 'Add user'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function UsersPage({ driversOnly = false }) {
  const { user, mode, reloadStaff } = useAuth()
  const toast = useToast()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState(null) // null | {} (add) | user (edit)
  const openMode = mode === 'open'
  const allowed = driversOnly ? canManageDrivers(user) : canManageUsers(user)

  const load = async () => {
    try {
      const res = await api.get('/users')
      const all = res.data?.data || []
      setUsers(driversOnly ? all.filter((u) => u.role === 'driver') : all)
    } catch (err) {
      toast.error(errorText(err, 'Could not load users.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (allowed) load(); else setLoading(false) }, [user?.id, driversOnly])

  if (!allowed) {
    return (
      <div className="card text-center">
        <ShieldAlert className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
        <p className="mt-2 text-sm text-slate-600">{driversOnly ? 'Only Transport staff and administrators can manage drivers.' : 'Only administrators can manage users.'}</p>
      </div>
    )
  }

  const afterChange = async () => {
    await load()
    if (openMode) await reloadStaff().catch(() => {})
  }

  const remove = async (u) => {
    if (!window.confirm(`Remove ${u.name}?\n\nTheir past requests and audit entries stay, but will no longer be linked to a staff profile. To keep the history linked, change their role instead.`)) return
    try {
      await api.delete(`/users/${u.id}`)
      toast.success(`${u.name} removed.`)
      await afterChange()
    } catch (err) {
      toast.error(errorText(err, 'Could not remove this user.'))
    }
  }

  const q = search.trim().toLowerCase()
  const filtered = users.filter((u) => !q || [u.name, u.email, u.phone, u.department, u.staff_id, roleLabel(u.role)].join(' ').toLowerCase().includes(q))

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">{driversOnly ? 'Drivers' : 'Users'}</h1>
          <p className="page-subtitle">
            {driversOnly
              ? `${users.length} driver${users.length === 1 ? '' : 's'}. Drivers sign in with their phone number, see only the trips assigned to them, and start a trip with the requester’s movement code.`
              : `${users.length} staff profile${users.length === 1 ? '' : 's'}. Roles decide what each person can approve.`}
          </p>
        </div>
        <button type="button" onClick={() => setDialog({})} className="btn-primary self-start">
          <Plus className="h-4 w-4" aria-hidden="true" /> {driversOnly ? 'Add driver' : 'Add user'}
        </button>
      </div>

      <div className="card-flat overflow-hidden">
        <div className="border-b border-slate-200 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={driversOnly ? 'Search by name, phone or staff ID…' : 'Search by name, email, role, department…'} className="input-field pl-9" aria-label="Search users" />
          </div>
        </div>
        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState icon={UsersIcon} title={driversOnly ? (q ? 'No drivers found' : 'No drivers yet') : 'No users found'} description={driversOnly && !q ? 'Add a driver so you can assign them to trips.' : undefined} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((u) => (
              <li key={u.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600" aria-hidden="true">
                  {u.name?.charAt(0) || '?'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {u.name}{String(u.id) === String(user?.id) && <span className="ml-1.5 text-xs font-normal text-slate-400">(you)</span>}
                  </p>
                  <p className="truncate text-xs text-slate-500">{!driversOnly && <span className="sm:hidden">{roleLabel(u.role)} · </span>}{[u.role === 'driver' || isDriverEmail(u.email) ? formatPhone(u.phone || u.email.split('@')[0]) : u.email, u.department, u.staff_id].filter(Boolean).join(' · ')}</p>
                </div>
                {!openMode && (
                  <span className={`badge hidden md:inline-flex ${u.has_login ? 'badge-green' : 'badge-gray'}`} title={u.has_login ? 'Has a sign-in account' : 'Profile only: cannot sign in yet'}>
                    {u.has_login ? 'Can sign in' : 'No sign-in'}
                  </span>
                )}
                {!driversOnly && <span className="badge badge-gray hidden sm:inline-flex">{roleLabel(u.role)}</span>}
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => setDialog(u)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={`Edit ${u.name}`}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  {String(u.id) !== String(user?.id) && (
                    <button type="button" onClick={() => remove(u)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${u.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {dialog && <UserDialog initial={dialog} openMode={openMode} driversOnly={driversOnly} onClose={() => setDialog(null)} onSaved={afterChange} />}
    </div>
  )
}
