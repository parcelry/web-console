import React from 'react';
import api, { getRole, getErrorMessage } from '../services/api';

// Inventory has its own service; nginx and the dev server route /api/inventory/ to it.
const INVENTORY_URL = import.meta.env.VITE_INVENTORY_URL || '/api/inventory';

class Inventory extends React.Component {
  state = {
    loading: true,
    error: null,
    items: [],
    customerId: '',
    warehouse: 'AMS1',
    sku: '',
    quantity: '',
    reference: '',
    formError: null,
  };

  componentDidMount() {
    this.load();
  }

  load = () => {
    api
      .get(INVENTORY_URL + '/v1/stock', { baseURL: '' })
      .then((r) => this.setState({ loading: false, error: null, items: r.data.items }))
      .catch((err) => this.setState({ loading: false, error: getErrorMessage(err, 'Could not load stock.') }));
  };

  receive = (e) => {
    e.preventDefault();
    const { customerId, warehouse, sku, quantity, reference } = this.state;
    const body = {
      customer_id: customerId,
      warehouse_code: warehouse,
      reference,
      lines: [{ sku, quantity: parseInt(quantity, 10) }],
    };
    api
      .post(INVENTORY_URL + '/v1/receipts', body, { baseURL: '' })
      .then(() => {
        this.setState({ sku: '', quantity: '', reference: '', formError: null });
        this.load();
      })
      .catch((err) => this.setState({ formError: getErrorMessage(err, 'Could not book the receipt.') }));
  };

  adjust(item) {
    const delta = parseInt(window.prompt('Adjust ' + item.sku + ' in ' + item.warehouse_code + ' by (e.g. -2):'), 10);
    if (!delta) return;
    const reason = window.prompt('Reason:') || 'manual';
    api
      .post(
        INVENTORY_URL + '/v1/adjustments',
        { customer_id: item.customer_id, warehouse_code: item.warehouse_code, sku: item.sku, delta, reason },
        { baseURL: '' }
      )
      .then(this.load)
      .catch((err) => window.alert(getErrorMessage(err, 'Could not adjust stock.')));
  }

  render() {
    const { loading, error, items, formError } = this.state;
    const staff = getRole() === 'staff';
    const set = (field) => (e) => this.setState({ [field]: e.target.value });
    return (
      <div>
        <h2>Inventory</h2>
        {error && <p className="error">{error}</p>}
        {loading ? (
          <p>Loading...</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Warehouse</th>
                <th className="num">On hand</th>
                <th className="num">Reserved</th>
                <th className="num">Available</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.customer_id + item.sku + item.warehouse_code}>
                  <td>{item.sku}</td>
                  <td>{item.warehouse_code}</td>
                  <td className="num">{item.on_hand}</td>
                  <td className="num">{item.reserved}</td>
                  <td className="num">{item.available}</td>
                  <td>
                    {staff && (
                      <button type="button" onClick={() => this.adjust(item)}>
                        Adjust
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {staff && (
          <form onSubmit={this.receive}>
            <h3>Receive stock</h3>
            {formError && <p className="error">{formError}</p>}
            <input placeholder="Customer id" value={this.state.customerId} onChange={set('customerId')} />{' '}
            <select value={this.state.warehouse} onChange={set('warehouse')}>
              <option>AMS1</option>
              <option>LEJ1</option>
            </select>{' '}
            <input placeholder="Reference" value={this.state.reference} onChange={set('reference')} />{' '}
            <input placeholder="SKU" value={this.state.sku} onChange={set('sku')} />{' '}
            <input placeholder="Qty" value={this.state.quantity} onChange={set('quantity')} />{' '}
            <button type="submit">Book receipt</button>
          </form>
        )}
      </div>
    );
  }
}

export default Inventory;
