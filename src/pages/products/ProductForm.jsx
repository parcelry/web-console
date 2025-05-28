import React from 'react'
import { products as productsApi, getErrorMessage } from '../../services/api'
import { Modal } from '../../components/Modal'
import { parseMoney } from '../../utils/format'

const SKU_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

function toInt(value) {
  return /^\d+$/.test(String(value).trim()) ? parseInt(value, 10) : null
}

class ProductForm extends React.Component {
  constructor(props) {
    super(props)
    const p = props.product
    this.state = {
      customerId: p ? p.customer_id : props.defaultCustomerId || '',
      sku: p ? p.sku : '',
      name: p ? p.name : '',
      description: p ? p.description || '' : '',
      price: p ? (p.unit_price_cents / 100).toFixed(2) : '',
      currency: p ? p.currency : 'EUR',
      weight: p ? String(p.weight_grams) : '',
      length: p ? String(p.length_mm) : '',
      width: p ? String(p.width_mm) : '',
      height: p ? String(p.height_mm) : '',
      active: p ? p.active : true,
      errors: {},
      formError: null,
      saving: false,
    }
    this.handleSubmit = this.handleSubmit.bind(this)
  }

  set(field) {
    return (e) => this.setState({ [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  }

  validate() {
    const s = this.state
    const errors = {}
    const isNew = !this.props.product
    if (isNew && this.props.isStaff && !s.customerId) errors.customerId = 'Select a customer'
    if (isNew && !SKU_RE.test(s.sku.trim())) errors.sku = 'Letters, digits, dot, dash and underscore only'
    if (!s.name.trim()) errors.name = 'Name is required'
    if (parseMoney(s.price) === null) errors.price = 'Enter a price like 12.50'
    if (!/^[A-Za-z]{3}$/.test(s.currency.trim())) errors.currency = '3-letter code'
    const weight = toInt(s.weight)
    if (weight === null || weight <= 0) errors.weight = 'Weight in grams, greater than 0'
    ;['length', 'width', 'height'].forEach((dim) => {
      const v = toInt(s[dim])
      if (v === null || v <= 0) errors[dim] = 'mm, greater than 0'
    })
    return errors
  }

  handleSubmit(e) {
    e.preventDefault()
    const errors = this.validate()
    if (Object.keys(errors).length > 0) {
      this.setState({ errors, formError: null })
      return
    }
    const s = this.state
    const isNew = !this.props.product
    const body = {
      name: s.name.trim(),
      description: s.description.trim(),
      unit_price_cents: parseMoney(s.price),
      currency: s.currency.trim().toUpperCase(),
      weight_grams: toInt(s.weight),
      length_mm: toInt(s.length),
      width_mm: toInt(s.width),
      height_mm: toInt(s.height),
      active: s.active,
    }
    if (isNew) {
      body.sku = s.sku.trim()
      if (this.props.isStaff) body.customer_id = s.customerId
    }

    this.setState({ saving: true, errors: {}, formError: null })
    const call = isNew ? productsApi.create(body) : productsApi.update(this.props.product.id, body)
    call
      .then((saved) => this.props.onSaved(saved || { ...this.props.product, ...body }, isNew))
      .catch((err) => {
        const conflict = err.response && err.response.status === 409
        this.setState({
          saving: false,
          formError: conflict ? 'A product with this SKU already exists.' : getErrorMessage(err, 'Could not save the product.'),
        })
      })
  }

  renderField(field, label, extra) {
    const error = this.state.errors[field]
    const id = 'product-' + field
    return (
      <div className={error ? 'field field-invalid' : 'field'}>
        <label htmlFor={id}>{label}</label>
        <input id={id} value={this.state[field]} onChange={this.set(field)} {...extra} />
        {error && <p className="field-error">{error}</p>}
      </div>
    )
  }

  render() {
    const { product, isStaff, customers, onClose } = this.props
    const { errors, formError, saving } = this.state
    const isNew = !product
    return (
      <Modal
        title={isNew ? 'New product' : 'Edit ' + product.sku}
        wide
        onClose={onClose}
        footer={
          <React.Fragment>
            <button type="button" className="btn" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="product-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : isNew ? 'Create product' : 'Save changes'}
            </button>
          </React.Fragment>
        }
      >
        <form id="product-form" onSubmit={this.handleSubmit} noValidate>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}
          {isNew && isStaff && (
            <div className={errors.customerId ? 'field field-invalid' : 'field'}>
              <label htmlFor="product-customer">Customer</label>
              <select id="product-customer" value={this.state.customerId} onChange={this.set('customerId')}>
                <option value="">Select a customer…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.customerId && <p className="field-error">{errors.customerId}</p>}
            </div>
          )}
          <div className="form-grid">
            {this.renderField('sku', 'SKU', { readOnly: !isNew, autoFocus: isNew })}
            {this.renderField('name', 'Name')}
          </div>
          <div className="field">
            <label htmlFor="product-description">Description</label>
            <textarea id="product-description" rows={2} value={this.state.description} onChange={this.set('description')} />
          </div>
          <div className="form-grid form-grid-3">
            {this.renderField('price', 'Unit price', { inputMode: 'decimal', placeholder: '0.00' })}
            {this.renderField('currency', 'Currency', { maxLength: 3 })}
            {this.renderField('weight', 'Weight (g)', { inputMode: 'numeric' })}
          </div>
          <div className="form-grid form-grid-3">
            {this.renderField('length', 'Length (mm)', { inputMode: 'numeric' })}
            {this.renderField('width', 'Width (mm)', { inputMode: 'numeric' })}
            {this.renderField('height', 'Height (mm)', { inputMode: 'numeric' })}
          </div>
          <label className="check">
            <input type="checkbox" checked={this.state.active} onChange={this.set('active')} /> Active (can be ordered)
          </label>
        </form>
      </Modal>
    )
  }
}

export default ProductForm
