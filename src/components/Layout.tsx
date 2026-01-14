import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ROLE_LABELS, type Role } from '../auth/jwt'

interface NavItem {
  to: string
  label: string
  roles?: Role[]
  end?: boolean
}

interface NavSection {
  title?: string
  items: NavItem[]
}

const NAV: NavSection[] = [
  {
    items: [
      { to: '/', label: 'Dashboard', end: true },
      { to: '/orders', label: 'Orders' },
      { to: '/shipments', label: 'Shipments' },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { to: '/products', label: 'Products' },
      { to: '/inventory', label: 'Inventory' },
    ],
  },
  {
    title: 'Settings',
    items: [
      { to: '/notifications', label: 'Notifications' },
      { to: '/api-keys', label: 'API keys', roles: ['staff', 'merchant_admin'] },
      { to: '/users', label: 'Users', roles: ['staff', 'merchant_admin'] },
      { to: '/customers', label: 'Customers', roles: ['staff'] },
    ],
  },
]

export function navFor(role: Role): NavSection[] {
  return NAV.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.roles || item.roles.includes(role)),
  })).filter((section) => section.items.length > 0)
}

export function Layout() {
  const { user, logout } = useAuth()
  if (!user) return null

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="sidebar-logo" aria-hidden="true">
            P
          </span>
          Parcelry
          {user.role === 'staff' && <span className="sidebar-tag">staff</span>}
        </div>
        <nav className="sidebar-nav" aria-label="Main">
          {navFor(user.role).map((section, index) => (
            <div key={section.title || index} className="sidebar-section">
              {section.title && <div className="sidebar-heading">{section.title}</div>}
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => (isActive ? 'sidebar-link sidebar-link-active' : 'sidebar-link')}
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-user">
          <div className="sidebar-user-email" title={user.email}>
            {user.email}
          </div>
          <div className="sidebar-user-role">{ROLE_LABELS[user.role] || user.role}</div>
          <button type="button" className="btn btn-sm btn-ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
