import React from 'react';
import api, { getErrorMessage } from '../services/api';
import { formatDate, fromNow } from '../utils/dates';

class ApiKeys extends React.Component {
  state = { loading: true, error: null, items: [], name: '', created: null };

  componentDidMount() {
    this.load();
  }

  load = () => {
    api
      .get('/v1/api-keys')
      .then((r) => this.setState({ loading: false, error: null, items: r.data.items }))
      .catch((err) => this.setState({ loading: false, error: getErrorMessage(err, 'Could not load API keys.') }));
  };

  create = (e) => {
    e.preventDefault();
    api
      .post('/v1/api-keys', { name: this.state.name })
      .then((r) => {
        this.setState({ name: '', created: r.data.key });
        this.load();
      })
      .catch((err) => this.setState({ error: getErrorMessage(err, 'Could not create the key.') }));
  };

  revoke(id) {
    if (!window.confirm('Revoke this key?')) return;
    api.delete('/v1/api-keys/' + id).then(this.load);
  }

  render() {
    const { loading, error, items, name, created } = this.state;
    return (
      <div>
        <h2>API keys</h2>
        {error && <p className="error">{error}</p>}
        {created && (
          <p>
            New key (shown once): <code>{created}</code>
          </p>
        )}
        {loading ? (
          <p>Loading...</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Created</th>
                <th>Last used</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((k) => (
                <tr key={k.id}>
                  <td>{k.name}</td>
                  <td>{formatDate(k.created_at)}</td>
                  <td>{fromNow(k.last_used_at)}</td>
                  <td>
                    <button type="button" onClick={() => this.revoke(k.id)}>
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form onSubmit={this.create}>
          <input placeholder="Key name" value={name} onChange={(e) => this.setState({ name: e.target.value })} />{' '}
          <button type="submit">Create key</button>
        </form>
      </div>
    );
  }
}

export default ApiKeys;
