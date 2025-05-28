import { Route, Routes } from 'react-router-dom'
import { RequireAuth, RequireRole } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import ApiKeys from './pages/ApiKeys'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import Customers from './pages/admin/Customers'
import Products from './pages/products/Products'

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
        <Route path="products" element={<Products />} />
        <Route
          path="api-keys"
          element={
            <RequireRole roles={['staff', 'merchant_admin']}>
              <ApiKeys />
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
