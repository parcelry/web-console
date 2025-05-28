import React from 'react'
import { apiKeys as apiKeysApi, customers as customersApi, getErrorMessage } from '../services/api'
import withAuth from '../auth/withAuth'
import { ToastContext } from '../components/Toast'
import { PageHeader } from '../components/PageHeader'
import { Modal, ConfirmDialog } from '../components/Modal'
import { Loading, EmptyState, ErrorState } from '../components/States'
import { formatDate, fromNow } from '../utils/dates'

class ApiKeys extends React.Component {
  static contextType = ToastContext

  state = {
    loading: true,
    error: null,
    items: [],
    customers: [],
    creating: false,
    name: '',
    customerId: '',
    createError: null,
    saving: false,
    createdKey: null,
    revoking: null,
    revokeBusy: false,
  }

  componentDidMount() {
    this.mounted = true
    this.load()
    if (this.props.auth.isStaff) {
      customersApi
        .list({ limit: 200 })
        .then((res) => this.mounted && this.setState({ customers: res.items }))
        .catch(() => {})
    }
  }

  componentWillUnmount() {
    this.mounted = false
  }

  load = () => {
    this.setState({ loading: true })
    apiKeysApi
      .list()
      .then((res) => this.mounted && this.setState({ loading: false, error: null, items: res.items }))
      .catch((err) => {
        if (this.mounted) this.setState({ loading: false, error: getErrorMessage(err, 'Could not load API keys.') })
      })
  }

  create = (e) => {
    e.preventDefault()
    const { name, customerId } = this.state
    const isStaff = this.props.auth.isStaff
    if (!name.trim()) {
      this.setState({ createError: 'Give the key a name so you can recognise it later.' })
      return
    }
    if (isStaff && !customerId) {
      this.setState({ createError: 'Select the customer this key belongs to.' })
      return
    }
    const body = { name: name.trim() }
    if (isStaff) body.customer_id = customerId

    this.setState({ saving: true, createError: null })
    apiKeysApi
      .create(body)
      .then((created) => {
        // the plaintext key is only in this response
        const plaintext = created.key || created.api_key || created.token || created.secret
        this.setState({ saving: false, creating: false, name: '', createdKey: plaintext || '' })
        this.load()
      })
      .catch((err) => {
        this.setState({ saving: false, createError: getErrorMessage(err, 'Could not create the key.') })
      })
  }

  revoke = () => {
    const key = this.state.revoking
    this.setState({ revokeBusy: true })
    apiKeysApi
      .revoke(key.id)
      .then(() => {
        this.context.success('API key revoked')
        this.setState({ revoking: null, revokeBusy: false })
        this.load()
      })
      .catch((err) => {
        this.context.error(getErrorMessage(err, 'Could not revoke the key.'))
        this.setState({ revoking: null, revokeBusy: false })
      })
  }

  copyKey = () => {
    if (!navigator.clipboard) {
      this.context.error('Copy is not available in this browser')
      return
    }
    navigator.clipboard.writeText(this.state.createdKey).then(
      () => this.context.success('Key copied to clipboard'),
      () => this.context.error('Could not copy the key'),
    )
  }

  customerName(id) {
    if (!id) return '-'
    const found = this.state.customers.find((c) => c.id === id)
    return found ? found.name : id.slice(0, 8)
  }

  renderCreate() {
    const { name, customerId, customers, createError, saving } = this.state
    const close = () => this.setState({ creating: false, createError: null })
    return (
      <Modal
        title="Create API key"
        onClose={close}
        footer={
          <React.Fragment>
            <button type="button" className="btn" onClick={close} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="api-key-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create key'}
            </button>
          </React.Fragment>
        }
      >
        <form id="api-key-form" onSubmit={this.create} noValidate>
          {createError && (
            <div className="alert alert-error" role="alert">
              {createError}
            </div>
          )}
          <div className="field">
            <label htmlFor="api-key-name">Name</label>
            <input
              id="api-key-name"
              value={name}
              autoFocus
              placeholder="e.g. Webshop production"
              onChange={(e) => this.setState({ name: e.target.value })}
            />
          </div>
          {this.props.auth.isStaff && (
            <div className="field">
              <label htmlFor="api-key-customer">Customer</label>
              <select id="api-key-customer" value={customerId} onChange={(e) => this.setState({ customerId: e.target.value })}>
                <option value="">Select a customer…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <p className="muted small">A key can do everything a merchant admin of the customer can do.</p>
        </form>
      </Modal>
    )
  }

  render() {
    const { loading, error, items, creating, createdKey, revoking, revokeBusy } = this.state
    const isStaff = this.props.auth.isStaff
    return (
      <React.Fragment>
        <PageHeader
          title="API keys"
          subtitle="Keys for machine clients; send them in the X-Api-Key header"
          actions={
            <button type="button" className="btn btn-primary" onClick={() => this.setState({ creating: true })}>
              Create key
            </button>
          }
        />
        <div className="card card-flush">
          {loading && items.length === 0 ? (
            <Loading label="Loading API keys…" />
          ) : error ? (
            <ErrorState title="Could not load API keys" message={error} onRetry={this.load} />
          ) : items.length === 0 ? (
            <EmptyState title="No API keys" message="Create a key to send orders from your own systems." />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Key</th>
                  {isStaff && <th>Customer</th>}
                  <th>Created</th>
                  <th>Last used</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((k) => (
                  <tr key={k.id}>
                    <td>{k.name || <span className="muted">unnamed</span>}</td>
                    <td className="mono">{(k.prefix || k.key_prefix || 'pcl_') + '…'}</td>
                    {isStaff && <td>{this.customerName(k.customer_id)}</td>}
                    <td>{formatDate(k.created_at)}</td>
                    <td>{fromNow(k.last_used_at)}</td>
                    <td className="actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost btn-danger-text"
                        onClick={() => this.setState({ revoking: k })}
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {creating && this.renderCreate()}

        {createdKey !== null && (
          <Modal
            title="API key created"
            onClose={() => this.setState({ createdKey: null })}
            footer={
              <React.Fragment>
                {createdKey && (
                  <button type="button" className="btn" onClick={this.copyKey}>
                    Copy
                  </button>
                )}
                <button type="button" className="btn btn-primary" onClick={() => this.setState({ createdKey: null })}>
                  Done
                </button>
              </React.Fragment>
            }
          >
            <p>Copy the key now. It is stored hashed and cannot be shown again.</p>
            <pre className="code-block" aria-label="API key">
              {createdKey || 'The key was not returned by the server.'}
            </pre>
          </Modal>
        )}

        {revoking && (
          <ConfirmDialog
            title="Revoke API key?"
            message={'Clients using “' + (revoking.name || 'this key') + '” will stop working immediately.'}
            confirmLabel="Revoke key"
            danger
            busy={revokeBusy}
            onConfirm={this.revoke}
            onCancel={() => this.setState({ revoking: null })}
          />
        )}
      </React.Fragment>
    )
  }
}

export default withAuth(ApiKeys)
