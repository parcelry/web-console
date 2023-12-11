import React from 'react';
import api, { getErrorMessage } from '../services/api';
import DataTable from '../components/DataTable';

const STATUSES = ['pending', 'on_hold', 'confirmed', 'fulfilling', 'shipped', 'delivered', 'cancelled'];
const PAGE_SIZE = 50;

function money(cents, currency) {
  return (cents / 100).toFixed(2) + ' ' + currency;
}

class Orders extends React.Component {
  state = { loading: true, error: null, items: [], total: 0, status: '', q: '', offset: 0 };

  componentDidMount() {
    this.load();
  }

  load = () => {
    const { status, q, offset } = this.state;
    const params = { limit: PAGE_SIZE, offset };
    if (status) params.status = status;
    if (q) params.q = q;
    this.setState({ loading: true });
    api
      .get('/v1/orders', { params })
      .then((r) => this.setState({ loading: false, error: null, items: r.data.items, total: r.data.total }))
      .catch((err) => this.setState({ loading: false, error: getErrorMessage(err, 'Could not load orders.') }));
  };

  render() {
    const { loading, error, items, total, status, q, offset } = this.state;
    const columns = [
      { key: 'order_number', title: 'Order' },
      { key: 'external_ref', title: 'Reference' },
      { key: 'status', title: 'Status' },
      { key: 'ship_to', title: 'Ship to', render: (o) => o.ship_to.name },
      { key: 'total_cents', title: 'Total', align: 'right', render: (o) => money(o.total_cents, o.currency) },
      { key: 'created_at', title: 'Created', render: (o) => new Date(o.created_at).toLocaleString() },
    ];
    return (
      <div>
        <h2>Orders</h2>
        <p>
          <input
            placeholder="Search"
            value={q}
            onChange={(e) => this.setState({ q: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && this.setState({ offset: 0 }, this.load)}
          />{' '}
          <select value={status} onChange={(e) => this.setState({ status: e.target.value, offset: 0 }, this.load)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </p>
        {error && <p className="error">{error}</p>}
        {loading ? (
          <p>Loading...</p>
        ) : (
          <DataTable
            columns={columns}
            rows={items}
            emptyText="No orders"
            onRowClick={(o) => {
              window.location.href = '/orders/' + o.id;
            }}
          />
        )}
        <p>
          <button disabled={offset === 0} onClick={() => this.setState({ offset: offset - PAGE_SIZE }, this.load)}>
            Previous
          </button>{' '}
          <button
            disabled={offset + PAGE_SIZE >= total}
            onClick={() => this.setState({ offset: offset + PAGE_SIZE }, this.load)}
          >
            Next
          </button>{' '}
          {total} orders
        </p>
      </div>
    );
  }
}

export default Orders;
