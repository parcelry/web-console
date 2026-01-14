import { useState, type FormEvent } from 'react'
import { ApiError, errorMessage } from '../../api/client'
import { createUser, listUsers, updateUser } from '../../api/core'
import type { User } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { ROLE_LABELS, type Role } from '../../auth/jwt'
import { CustomerSelect, useCustomers } from '../../components/CustomerSelect'
import { Field } from '../../components/Field'
import { Modal } from '../../components/Modal'
import { PageHeader } from '../../components/PageHeader'
import { Pagination } from '../../components/Pagination'
import { EmptyState, ErrorState, Loading } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { useToast } from '../../components/Toast'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../utils/format'

const PAGE_SIZE = 50
const MIN_PASSWORD_LENGTH = 10

export default function Users() {
  const { user: me, isStaff } = useAuth()
  const toast = useToast()
  const [customerId, setCustomerId] = useState('')
  const [offset, setOffset] = useState(0)
  const [creating, setCreating] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const { customers } = useCustomers(isStaff)

  const users = useAsync(
    (signal) => listUsers({ customer_id: isStaff ? customerId || undefined : undefined, limit: PAGE_SIZE, offset }, signal),
    [customerId, offset, isStaff],
  )

  const customerName = (id: string | null) => {
    if (!id) return 'Parcelry'
    return customers.find((c) => c.id === id)?.name || id.slice(0, 8)
  }

  const patch = async (user: User, changes: Parameters<typeof updateUser>[1], done: string) => {
    setBusyId(user.id)
    try {
      await updateUser(user.id, changes)
      toast.success(done)
      users.reload()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update the user.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Users"
        subtitle={isStaff ? 'Console users of all customers' : 'People who can sign in to your account'}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            Add user
          </button>
        }
      />

      {isStaff && (
        <div className="toolbar">
          <CustomerSelect
            value={customerId}
            onChange={(value) => {
              setCustomerId(value)
              setOffset(0)
            }}
            allLabel="All customers"
            aria-label="Filter by customer"
          />
        </div>
      )}

      <div className="card card-flush">
        {users.loading && !users.data ? (
          <Loading label="Loading users…" />
        ) : users.error ? (
          <ErrorState title="Could not load users" error={users.error} onRetry={users.reload} />
        ) : users.data && users.data.items.length > 0 ? (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>E-mail</th>
                  {isStaff && <th>Customer</th>}
                  <th>Role</th>
                  <th>Status</th>
                  <th>Added</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.data.items.map((u) => {
                  const isSelf = u.id === me?.id
                  const active = u.active !== false
                  return (
                    <tr key={u.id}>
                      <td>
                        {u.email} {isSelf && <span className="muted">(you)</span>}
                      </td>
                      {isStaff && <td>{customerName(u.customer_id)}</td>}
                      <td>
                        {u.role === 'staff' || isSelf ? (
                          ROLE_LABELS[u.role] || u.role
                        ) : (
                          <select
                            aria-label={`Role of ${u.email}`}
                            value={u.role}
                            disabled={busyId === u.id}
                            onChange={(e) => patch(u, { role: e.target.value as Role }, `Role of ${u.email} updated`)}
                          >
                            <option value="merchant_admin">{ROLE_LABELS.merchant_admin}</option>
                            <option value="merchant_user">{ROLE_LABELS.merchant_user}</option>
                          </select>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={active ? 'active' : 'disabled'} />
                      </td>
                      <td>{formatDate(u.created_at)}</td>
                      <td className="actions">
                        {!isSelf && (
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            disabled={busyId === u.id}
                            onClick={() =>
                              patch(u, { active: !active }, active ? `${u.email} disabled` : `${u.email} enabled`)
                            }
                          >
                            {active ? 'Disable' : 'Enable'}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Pagination total={users.data.total} limit={PAGE_SIZE} offset={offset} onChange={setOffset} />
          </>
        ) : (
          <EmptyState title="No users" />
        )}
      </div>

      {creating && (
        <CreateUserDialog
          isStaff={isStaff}
          ownCustomerId={me?.customerId || null}
          defaultCustomerId={customerId}
          onClose={() => setCreating(false)}
          onCreated={(created) => {
            setCreating(false)
            toast.success(`User ${created.email} added`)
            users.reload()
          }}
        />
      )}
    </>
  )
}

interface CreateProps {
  isStaff: boolean
  ownCustomerId: string | null
  defaultCustomerId: string
  onClose: () => void
  onCreated: (user: User) => void
}

function CreateUserDialog({ isStaff, ownCustomerId, defaultCustomerId, onClose, onCreated }: CreateProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('merchant_user')
  const [customerId, setCustomerId] = useState(defaultCustomerId)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid e-mail address.')
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`The password needs at least ${MIN_PASSWORD_LENGTH} characters.`)
    if (isStaff && role !== 'staff' && !customerId) return setError('Select a customer.')

    setBusy(true)
    setError(null)
    try {
      const created = await createUser({
        email: email.trim(),
        password,
        role,
        customer_id: role === 'staff' ? null : isStaff ? customerId : ownCustomerId,
      })
      onCreated(created)
    } catch (err) {
      setBusy(false)
      setError(
        err instanceof ApiError && err.status === 409
          ? 'A user with this e-mail address already exists.'
          : errorMessage(err, 'Could not add the user.'),
      )
    }
  }

  return (
    <Modal
      title="Add user"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="user-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Adding…' : 'Add user'}
          </button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <Field label="E-mail" required>
          <input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Initial password" required hint={`At least ${MIN_PASSWORD_LENGTH} characters. Share it with the user securely.`}>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Role" required>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="merchant_user">{ROLE_LABELS.merchant_user}</option>
            <option value="merchant_admin">{ROLE_LABELS.merchant_admin}</option>
            {isStaff && <option value="staff">{ROLE_LABELS.staff}</option>}
          </select>
        </Field>
        {isStaff && role !== 'staff' && (
          <Field label="Customer" required>
            <CustomerSelect value={customerId} onChange={setCustomerId} />
          </Field>
        )}
      </form>
    </Modal>
  )
}
