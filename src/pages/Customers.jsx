import React from 'react';
import api, { getErrorMessage } from '../services/api';
import { formatDate } from '../utils/dates';

class Customers extends React.Component {
  state = { loading: true, error: null, items: [], name: '', slug: '', email: '', formError: null };

  componentDidMount() {
    this.load();
  }

  load = () => {
    api
      .get('/v1/customers', { params: { limit: 200 } })
      .then((r) => this.setState({ loading: false, error: null, items: r.data.items }))
      .catch((err) => this.setState({ loading: false, error: getErrorMessage(err, 'Could not load customers.') }));
  };

  create = (e) => {
    e.preventDefault();
    const { name, slug, email } = this.state;
    api
      .post('/v1/customers', { name, slug, contact_email: email })
      .then(() => {
        this.setState({ name: '', slug: '', email: '', formError: null });
        this.load();
      })
      .catch((err) => this.setState({ formError: getErrorMessage(err, 'Could not create the customer.') }));
  };

  render() {
    const { loading, error, items, name, slug, email, formError } = this.state;
    return (
      <div>
        <h2>Customers</h2>
        {error && <p className="error">{error}</p>}
        {loading ? (
          <p>Loading...</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Since</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>{c.slug}</td>
                  <td>{c.contact_email}</td>
                  <td>{c.status}</td>
                  <td>{formatDate(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <h3>New customer</h3>
        <form onSubmit={this.create}>
          {formError && <p className="error">{formError}</p>}
          <input placeholder="Name" value={name} onChange={(e) => this.setState({ name: e.target.value })} />{' '}
          <input placeholder="slug" value={slug} onChange={(e) => this.setState({ slug: e.target.value })} />{' '}
          <input placeholder="Contact e-mail" value={email} onChange={(e) => this.setState({ email: e.target.value })} />{' '}
          <button type="submit">Create</button>
        </form>
      </div>
    );
  }
}

export default Customers;
