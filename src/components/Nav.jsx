import React from 'react';
import { Link } from 'react-router-dom';
import { logout, getRole } from '../services/api';

class Nav extends React.Component {
  handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  render() {
    const staff = getRole() === 'staff';
    return (
      <nav className="App-nav">
        <strong>Parcelry</strong>
        <Link to="/">Orders</Link>
        <Link to="/products">Products</Link>
        <Link to="/inventory">Inventory</Link>
        {staff && <Link to="/customers">Customers</Link>}
        <Link to="/api-keys">API keys</Link>
        <span className="spacer" />
        <button type="button" onClick={this.handleLogout}>
          Sign out
        </button>
      </nav>
    );
  }
}

export default Nav;
