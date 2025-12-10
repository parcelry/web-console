import { useState, type FormEvent } from 'react'
import { errorMessage } from '../../api/client'
import { createWebhook, deleteWebhook, listWebhooks } from '../../api/notifications'
import { NOTIFICATION_EVENTS, type WebhookSubscription } from '../../api/types'
import { Field } from '../../components/Field'
import { ConfirmDialog, Modal } from '../../components/Modal'
import { EmptyState, ErrorState, Loading } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { useToast } from '../../components/Toast'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../utils/format'

interface Props {
  isStaff: boolean
  customerId: string
}

export function Webhooks({ isStaff, customerId }: Props) {
  const toast = useToast()
  const blocked = isStaff && !customerId
  const hooks = useAsync(
    async (signal) => (blocked ? [] : listWebhooks(isStaff ? customerId : undefined, signal)),
    [blocked, customerId],
  )
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<WebhookSubscription | null>(null)
  const [removing, setRemoving] = useState<WebhookSubscription | null>(null)
  const [busy, setBusy] = useState(false)

  if (blocked) {
    return (
      <div className="card">
        <EmptyState title="Select a customer" message="Webhook subscriptions are managed per customer." />
      </div>
    )
  }

  const remove = async () => {
    if (!removing) return
    setBusy(true)
    try {
      await deleteWebhook(removing.id)
      toast.success('Webhook deleted')
      hooks.reload()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not delete the webhook.'))
    } finally {
      setBusy(false)
      setRemoving(null)
    }
  }

  return (
    <>
      <div className="card card-flush">
        <div className="card-header">
          <h2>Webhook subscriptions</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
            Add webhook
          </button>
        </div>
        {hooks.loading && !hooks.data ? (
          <Loading />
        ) : hooks.error ? (
          <ErrorState title="Could not load webhooks" error={hooks.error} onRetry={hooks.reload} />
        ) : hooks.data && hooks.data.length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th>URL</th>
                <th>Events</th>
                <th>Status</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {hooks.data.map((hook) => (
                <tr key={hook.id}>
                  <td className="mono break">{hook.url}</td>
                  <td>
                    {hook.event_types.includes('*') ? (
                      'All events'
                    ) : (
                      <div className="chips">
                        {hook.event_types.map((type) => (
                          <span key={type} className="chip">
                            {type}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td>
                    <StatusBadge status={hook.active ? 'active' : 'inactive'} />
                  </td>
                  <td>{formatDate(hook.created_at)}</td>
                  <td className="actions">
                    <button type="button" className="btn btn-sm btn-ghost btn-danger-text" onClick={() => setRemoving(hook)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState
            title="No webhooks"
            message="Add an HTTPS endpoint to receive order and shipment events as signed POST requests."
          />
        )}
      </div>

      {creating && (
        <CreateWebhookDialog
          customerId={isStaff ? customerId : undefined}
          onClose={() => setCreating(false)}
          onCreated={(hook) => {
            setCreating(false)
            setCreated(hook)
            hooks.reload()
          }}
        />
      )}

      {created && (
        <Modal
          title="Webhook created"
          onClose={() => setCreated(null)}
          footer={
            <button type="button" className="btn btn-primary" onClick={() => setCreated(null)}>
              Done
            </button>
          }
        >
          <p>
            Use this signing secret to verify the <span className="mono">X-Parcelry-Signature</span> header. It is shown
            only once.
          </p>
          <pre className="code-block" aria-label="Signing secret">
            {created.secret || 'The secret was not returned by the server.'}
          </pre>
        </Modal>
      )}

      {removing && (
        <ConfirmDialog
          title="Delete webhook?"
          message={
            <>
              Events will no longer be sent to <span className="mono break">{removing.url}</span>.
            </>
          }
          confirmLabel="Delete webhook"
          danger
          busy={busy}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  )
}

interface CreateProps {
  customerId?: string
  onClose: () => void
  onCreated: (hook: WebhookSubscription) => void
}

function CreateWebhookDialog({ customerId, onClose, onCreated }: CreateProps) {
  const [url, setUrl] = useState('')
  const [all, setAll] = useState(true)
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const toggle = (type: string) =>
    setSelected((current) => (current.includes(type) ? current.filter((t) => t !== type) : [...current, type]))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    let parsed: URL | null = null
    try {
      parsed = new URL(url.trim())
    } catch {
      parsed = null
    }
    if (!parsed || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      setError('Enter a full URL starting with https://')
      return
    }
    if (!all && selected.length === 0) {
      setError('Select at least one event.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const hook = await createWebhook({ url: url.trim(), event_types: all ? ['*'] : selected, customer_id: customerId })
      onCreated(hook)
    } catch (err) {
      setBusy(false)
      setError(errorMessage(err, 'Could not create the webhook.'))
    }
  }

  return (
    <Modal
      title="Add webhook"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="webhook-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Creating…' : 'Create webhook'}
          </button>
        </>
      }
    >
      <form id="webhook-form" onSubmit={submit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <Field label="Endpoint URL" required>
          <input type="url" placeholder="https://example.com/hooks/parcelry" value={url} onChange={(e) => setUrl(e.target.value)} />
        </Field>
        <fieldset className="fieldset">
          <legend>Events</legend>
          <label className="check">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> All events
          </label>
          {!all &&
            NOTIFICATION_EVENTS.map((type) => (
              <label key={type} className="check">
                <input type="checkbox" checked={selected.includes(type)} onChange={() => toggle(type)} />{' '}
                <span className="mono">{type}</span>
              </label>
            ))}
        </fieldset>
      </form>
    </Modal>
  )
}
