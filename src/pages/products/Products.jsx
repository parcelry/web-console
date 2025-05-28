import React from 'react'
import { products as productsApi, customers as customersApi, getErrorMessage } from '../../services/api'
import withAuth from '../../auth/withAuth'
import { ToastContext } from '../../components/Toast'
import { PageHeader } from '../../components/PageHeader'
import { Loading, EmptyState, ErrorState } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { formatMoney, formatWeight } from '../../utils/format'
import ProductForm from './ProductForm'

// TODO(WEB-508): server-side paging. We only ever show the first 200 products.
const LIMIT = 200

class Products extends React.Component {
  static contextType = ToastContext

  constructor(props) {
    super(props)
    this.state = {
      loading: true,
      error: null,
      items: [],
      total: 0,
      search: '',
      customerId: '',
      customers: [],
      showInactive: false,
      editing: null, // product object, or {} for a new one
    }
    this.handleSearch = this.handleSearch.bind(this)
    this.handleSaved = this.handleSaved.bind(this)
    this.load = this.load.bind(this)
  }

  componentDidMount() {
    this.mounted = true
    this.load()
    if (this.isStaff()) {
      customersApi
        .list({ limit: 200 })
        .then((res) => this.mounted && this.setState({ customers: res.items }))
        .catch(() => {})
    }
  }

  componentWillUnmount() {
    this.mounted = false
    clearTimeout(this.searchTimer)
  }

  isStaff() {
    return this.props.auth.isStaff
  }

  load() {
    const { search, customerId } = this.state
    const params = { limit: LIMIT }
    if (search) params.q = search
    if (customerId) params.customer_id = customerId
    this.setState({ loading: true })
    const seq = (this.seq = (this.seq || 0) + 1)
    productsApi
      .list(params)
      .then((res) => {
        if (!this.mounted || seq !== this.seq) return
        this.setState({ loading: false, error: null, items: res.items, total: res.total })
      })
      .catch((err) => {
        if (!this.mounted || seq !== this.seq) return
        this.setState({ loading: false, error: getErrorMessage(err, 'Could not load products.') })
      })
  }

  handleSearch(e) {
    this.setState({ search: e.target.value })
    clearTimeout(this.searchTimer)
    this.searchTimer = setTimeout(this.load, 300)
  }

  handleSaved(product, isNew) {
    this.setState({ editing: null })
    this.context.success(isNew ? 'Product ' + product.sku + ' created' : 'Product ' + product.sku + ' saved')
    this.load()
  }

  customerName(id) {
    const found = this.state.customers.find((c) => c.id === id)
    return found ? found.name : id.slice(0, 8)
  }

  renderTable() {
    const { items, showInactive, search, total } = this.state
    const visible = showInactive ? items : items.filter((p) => p.active)
    if (items.length === 0) {
      return (
        <EmptyState
          title={search ? 'No products match your search' : 'No products yet'}
          message={search ? undefined : 'Create a product before receiving stock or placing orders for it.'}
        />
      )
    }
    if (visible.length === 0) {
      return <EmptyState title="All products are inactive" message="Tick “Show inactive” to see them." />
    }
    return (
      <React.Fragment>
        <table className="table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Name</th>
              {this.isStaff() && <th>Customer</th>}
              <th className="num">Unit price</th>
              <th className="num">Weight</th>
              <th>Dimensions</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td className="mono">{p.sku}</td>
                <td>{p.name}</td>
                {this.isStaff() && <td>{this.customerName(p.customer_id)}</td>}
                <td className="num">{formatMoney(p.unit_price_cents, p.currency)}</td>
                <td className="num">{formatWeight(p.weight_grams)}</td>
                <td>
                  {p.length_mm} × {p.width_mm} × {p.height_mm} mm
                </td>
                <td>
                  <StatusBadge status={p.active ? 'active' : 'inactive'} />
                </td>
                <td className="actions">
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => this.setState({ editing: p })}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {total > items.length && (
          <p className="table-note">
            Showing the first {items.length} of {total} products. Use search to narrow down.
          </p>
        )}
      </React.Fragment>
    )
  }

  render() {
    const { loading, error, items, search, customerId, customers, showInactive, editing } = this.state
    return (
      <React.Fragment>
        <PageHeader
          title="Products"
          actions={
            <button type="button" className="btn btn-primary" onClick={() => this.setState({ editing: {} })}>
              New product
            </button>
          }
        />
        <div className="toolbar">
          <input
            type="search"
            className="toolbar-search"
            placeholder="Search SKU or name"
            aria-label="Search products"
            value={search}
            onChange={this.handleSearch}
          />
          {this.isStaff() && (
            <select
              aria-label="Filter by customer"
              value={customerId}
              onChange={(e) => this.setState({ customerId: e.target.value }, this.load)}
            >
              <option value="">All customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <label className="check">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => this.setState({ showInactive: e.target.checked })}
            />{' '}
            Show inactive
          </label>
        </div>
        <div className="card card-flush">
          {loading && items.length === 0 ? (
            <Loading label="Loading products…" />
          ) : error ? (
            <ErrorState title="Could not load products" message={error} onRetry={this.load} />
          ) : (
            this.renderTable()
          )}
        </div>
        {editing && (
          <ProductForm
            product={editing.id ? editing : null}
            isStaff={this.isStaff()}
            customers={customers}
            defaultCustomerId={customerId}
            onClose={() => this.setState({ editing: null })}
            onSaved={this.handleSaved}
          />
        )}
      </React.Fragment>
    )
  }
}

export { Products }
export default withAuth(Products)
