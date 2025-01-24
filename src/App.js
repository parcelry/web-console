import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';
import Nav from './components/Nav';
import Login from './pages/Login';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Products from './pages/Products';
import Customers from './pages/Customers';
import ApiKeys from './pages/ApiKeys';
import Inventory from './pages/Inventory';
import { isLoggedIn } from './services/api';

function Private({ children }) {
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }
  return (
    <React.Fragment>
      <Nav />
      <main className="App-main">{children}</main>
    </React.Fragment>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Private><Orders /></Private>} />
        <Route path="/orders/:id" element={<Private><OrderDetail /></Private>} />
        <Route path="/products" element={<Private><Products /></Private>} />
        <Route path="/inventory" element={<Private><Inventory /></Private>} />
        <Route path="/customers" element={<Private><Customers /></Private>} />
        <Route path="/api-keys" element={<Private><ApiKeys /></Private>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
