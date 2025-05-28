import React from 'react'
import { customers as customersApi, carriers as carriersApi, getErrorMessage } from '../../services/api'
import { ToastContext } from '../../components/Toast'
import { PageHeader } from '../../components/PageHeader'
import { Modal } from '../../components/Modal'
import { Loading, EmptyState, ErrorState } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { resetCustomerCache } from '../../components/CustomerSelect'
import { formatDate } from '../../utils/dates'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

function carrierCode(carrier) {
  return typeof carrier === 'string' ? carrier : carrier.code || carrier.carrier || carrier.id || carrier.name
}

class Customers extends React.Component {
  static contextType = ToastContext

  state = {
    loading: true,
    error: null,
    items: [],
    carriers: [],
    form: null,
    formErrors: {},
    formError: null,
    saving: false,
  }

  componentDidMount() {
    this.mounted = true
    this.load()
    // Carrier list is only used for the "preferred carrier" dropdown; free text if it fails.
    carriersApi
      .list()
      .then((res) => this.mounted && this.setState({ carriers: res.items.map(carrierCode).filter(Boolean) }))
      .catch(() => {})
  }

  componentWillUnmount() {
    this.mounted = false
  }

  load = () => {
    this.setState({ loading: true })
    customersApi
      .list({ limit: 200 })
      .then((res) => this.mounted && this.setState({ loading: false, error: null, items: res.items }))
      .catch((err) => {
        if (this.mounted) this.setState({ loading: false, error: getErrorMessage(err, 'Could not load customers.') })
      })
  }

  openNew = () => {
    this.setState({
      form: {
        id: null,
        name: '',
        slug: '',
        slugTouched: false,
        contact_email: '',
        status: 'active',
        preferred_carrier: '',
        default_service_level: 'standard',
      },
      formErrors: {},
      formError: null,
    })
  }

  openEdit(customer) {
    const prefs = customer.shipping_prefs || {}
    this.setState({
      form: {
        id: customer.id,
        name: customer.name,
        slug: customer.slug,
        slugTouched: true,
        contact_email: customer.contact_email,
        status: customer.status,
        preferred_carrier: prefs.preferred_carrier || '',
        default_service_level: prefs.default_service_level || 'standard',
      },
      formErrors: {},
      formError: null,
    })
  }

  setField(field, value) {
    this.setState((prev) => {
      const form = { ...prev.form, [field]: value }
      if (field === 'name' && !prev.form.slugTouched) form.slug = slugify(value)
      if (field === 'slug') form.slugTouched = true
      return { form }
    })
  }

  save = (e) => {
    e.preventDefault()
    const { form } = this.state
    const errors = {}
    if (!form.name.trim()) errors.name = 'Name is required'
    if (!form.id && !SLUG_RE.test(form.slug)) errors.slug = 'Lowercase letters, digits and dashes'
    if (!EMAIL_RE.test(form.contact_email.trim())) errors.contact_email = 'Enter a valid e-mail address'
    if (Object.keys(errors).length) {
      this.setState({ formErrors: errors })
      return
    }

    const body = {
      name: form.name.trim(),
      contact_email: form.contact_email.trim(),
      shipping_prefs: {
        preferred_carrier: form.preferred_carrier || null,
        default_service_level: form.default_service_level,
      },
    }
    let call
    if (form.id) {
      body.status = form.status
      call = customersApi.update(form.id, body)
    } else {
      body.slug = form.slug
      call = customersApi.create(body)
    }

    this.setState({ saving: true, formErrors: {}, formError: null })
    call
      .then(() => {
        resetCustomerCache()
        this.context.success(form.id ? 'Customer saved' : 'Customer ' + body.name + ' created')
        this.setState({ saving: false, form: null })
        this.load()
      })
      .catch((err) => {
        const conflict = err.response && err.response.status === 409
        this.setState({
          saving: false,
          formError: conflict ? 'A customer with this slug already exists.' : getErrorMessage(err, 'Could not save the customer.'),
        })
      })
  }

  renderForm() {
    const { form, formErrors, formError, saving, carriers } = this.state
    const close = () => this.setState({ form: null })
    const carrierOptions =
      form.preferred_carrier && carriers.indexOf(form.preferred_carrier) === -1
        ? carriers.concat([form.preferred_carrier])
        : carriers
    return (
      <Modal
        title={form.id ? 'Edit customer' : 'New customer'}
        onClose={close}
        footer={
          <React.Fragment>
            <button type="button" className="btn" onClick={close} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="customer-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : form.id ? 'Save changes' : 'Create customer'}
            </button>
          </React.Fragment>
        }
      >
        <form id="customer-form" onSubmit={this.save} noValidate>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}
          <div className={formErrors.name ? 'field field-invalid' : 'field'}>
            <label htmlFor="customer-name">Name</label>
            <input id="customer-name" value={form.name} autoFocus onChange={(e) => this.setField('name', e.target.value)} />
            {formErrors.name && <p className="field-error">{formErrors.name}</p>}
          </div>
          <div className={formErrors.slug ? 'field field-invalid' : 'field'}>
            <label htmlFor="customer-slug">Slug</label>
            <input
              id="customer-slug"
              className="mono"
              value={form.slug}
              readOnly={Boolean(form.id)}
              onChange={(e) => this.setField('slug', e.target.value)}
            />
            {formErrors.slug ? (
              <p className="field-error">{formErrors.slug}</p>
            ) : (
              !form.id && <p className="field-hint">Cannot be changed later.</p>
            )}
          </div>
          <div className={formErrors.contact_email ? 'field field-invalid' : 'field'}>
            <label htmlFor="customer-email">Contact e-mail</label>
            <input
              id="customer-email"
              type="email"
              value={form.contact_email}
              onChange={(e) => this.setField('contact_email', e.target.value)}
            />
            {formErrors.contact_email ? (
              <p className="field-error">{formErrors.contact_email}</p>
            ) : (
              <p className="field-hint">Order and shipment notifications go here.</p>
            )}
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="customer-carrier">Preferred carrier</label>
              {carriers.length > 0 ? (
                <select
                  id="customer-carrier"
                  value={form.preferred_carrier}
                  onChange={(e) => this.setField('preferred_carrier', e.target.value)}
                >
                  <option value="">Cheapest available</option>
                  {carrierOptions.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="customer-carrier"
                  placeholder="Cheapest available"
                  value={form.preferred_carrier}
                  onChange={(e) => this.setField('preferred_carrier', e.target.value.trim().toLowerCase())}
                />
              )}
            </div>
            <div className="field">
              <label htmlFor="customer-service">Default service level</label>
              <select
                id="customer-service"
                value={form.default_service_level}
                onChange={(e) => this.setField('default_service_level', e.target.value)}
              >
                <option value="standard">Standard</option>
                <option value="express">Express</option>
              </select>
            </div>
          </div>
          {form.id && (
            <div className="field">
              <label htmlFor="customer-status">Status</label>
              <select id="customer-status" value={form.status} onChange={(e) => this.setField('status', e.target.value)}>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          )}
        </form>
      </Modal>
    )
  }

  render() {
    const { loading, error, items, form } = this.state
    return (
      <React.Fragment>
        <PageHeader
          title="Customers"
          subtitle="Merchants that ship through Parcelry"
          actions={
            <button type="button" className="btn btn-primary" onClick={this.openNew}>
              New customer
            </button>
          }
        />
        <div className="card card-flush">
          {loading && items.length === 0 ? (
            <Loading label="Loading customers…" />
          ) : error ? (
            <ErrorState title="Could not load customers" message={error} onRetry={this.load} />
          ) : items.length === 0 ? (
            <EmptyState title="No customers yet" />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Slug</th>
                  <th>Contact</th>
                  <th>Shipping</th>
                  <th>Status</th>
                  <th>Since</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((c) => {
                  const prefs = c.shipping_prefs || {}
                  return (
                    <tr key={c.id}>
                      <td className="strong">{c.name}</td>
                      <td className="mono">{c.slug}</td>
                      <td>{c.contact_email}</td>
                      <td>
                        {prefs.default_service_level || 'standard'}
                        {prefs.preferred_carrier ? ' · ' + prefs.preferred_carrier : ''}
                      </td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td>{formatDate(c.created_at)}</td>
                      <td className="actions">
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => this.openEdit(c)}>
                          Edit
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
        {form && this.renderForm()}
      </React.Fragment>
    )
  }
}

export default Customers
