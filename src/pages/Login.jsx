import React from 'react';
import { login, getErrorMessage } from '../services/api';

class Login extends React.Component {
  state = { email: '', password: '', error: null, busy: false };

  handleSubmit = (e) => {
    e.preventDefault();
    this.setState({ busy: true, error: null });
    login(this.state.email, this.state.password)
      .then(() => {
        window.location.href = '/';
      })
      .catch((err) => {
        this.setState({ busy: false, error: getErrorMessage(err, 'Incorrect e-mail or password.') });
      });
  };

  render() {
    const { email, password, error, busy } = this.state;
    return (
      <form className="login" onSubmit={this.handleSubmit}>
        <h2>Sign in</h2>
        {error && <p className="error">{error}</p>}
        <label htmlFor="email">E-mail</label>
        <input id="email" type="email" value={email} onChange={(e) => this.setState({ email: e.target.value })} />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => this.setState({ password: e.target.value })}
        />
        <button type="submit" disabled={busy}>
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    );
  }
}

export default Login;
