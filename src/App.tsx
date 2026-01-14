import { Route, Routes } from 'react-router-dom'
import { RequireAuth, RequireRole } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import ApiKeys from './pages/ApiKeys'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import Customers from './pages/admin/Customers'
import Users from './pages/admin/Users'
import Inventory from './pages/inventory/Inventory'
import Notifications from './pages/notifications/Notifications'
import NewOrder from './pages/orders/NewOrder'
import OrderDetail from './pages/orders/OrderDetail'
import OrdersList from './pages/orders/OrdersList'
import Products from './pages/products/Products'
import ShipmentDetail from './pages/shipments/ShipmentDetail'
import ShipmentsList from './pages/shipments/ShipmentsList'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="orders" element={<OrdersList />} />
        <Route path="orders/new" element={<NewOrder />} />
        <Route path="orders/:id" element={<OrderDetail />} />
        <Route path="shipments" element={<ShipmentsList />} />
        <Route path="shipments/:id" element={<ShipmentDetail />} />
        <Route path="products" element={<Products />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="notifications" element={<Notifications />} />
        <Route
          path="api-keys"
          element={
            <RequireRole roles={['staff', 'merchant_admin']}>
              <ApiKeys />
            </RequireRole>
          }
        />
        <Route
          path="users"
          element={
            <RequireRole roles={['staff', 'merchant_admin']}>
              <Users />
            </RequireRole>
          }
        />
        <Route
          path="customers"
          element={
            <RequireRole roles={['staff']}>
              <Customers />
            </RequireRole>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
