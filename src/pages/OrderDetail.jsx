import React from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { formatDateTime } from '../utils/dates';

class OrderDetailView extends React.Component {
  state = { loading: true, error: null, order: null, events: [] };

  componentDidMount() {
    this.load();
  }

  load = () => {
    const id = this.props.id;
    api
      .get('/v1/orders/' + id)
      .then((r) => this.setState({ loading: false, order: r.data }))
      .catch((err) => this.setState({ loading: false, error: getErrorMessage(err, 'Could not load the order.') }));
    api
      .get('/v1/orders/' + id + '/events')
      .then((r) => this.setState({ events: r.data.items }))
      .catch(() => {});
  };

  cancel = () => {
    if (!window.confirm('Cancel this order?')) return;
    api
      .post('/v1/orders/' + this.props.id + '/cancel', {})
      .then(this.load)
      .catch((err) => window.alert(getErrorMessage(err, 'Could not cancel the order.')));
  };

  render() {
    const { loading, error, order, events } = this.state;
    if (loading) return <p>Loading...</p>;
    if (error) return <p className="error">{error}</p>;
    const cancellable = ['pending', 'on_hold', 'confirmed', 'fulfilling'].indexOf(order.status) !== -1;
    return (
      <div>
        <p>
          <Link to="/">Back to orders</Link>
        </p>
        <h2>
          {order.order_number} ({order.status})
        </h2>
        <p>Created {formatDateTime(order.created_at)}</p>
        {cancellable && (
          <p>
            <button type="button" onClick={this.cancel}>
              Cancel order
            </button>
          </p>
        )}
        <table className="table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Name</th>
              <th className="num">Qty</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line) => (
              <tr key={line.sku}>
                <td>{line.sku}</td>
                <td>{line.name}</td>
                <td className="num">{line.quantity}</td>
                <td className="num">{(line.line_total_cents / 100).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Ship to</h3>
        <p>
          {order.ship_to.name}
          <br />
          {order.ship_to.line1}
          <br />
          {order.ship_to.postal_code} {order.ship_to.city}, {order.ship_to.country}
        </p>
        <h3>Timeline</h3>
        <ul>
          {events.map((ev) => (
            <li key={ev.id}>
              {formatDateTime(ev.created_at)} - {ev.message}
            </li>
          ))}
        </ul>
      </div>
    );
  }
}

export default function OrderDetail() {
  const { id } = useParams();
  return <OrderDetailView id={id} key={id} />;
}
