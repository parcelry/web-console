import { navFor } from './Layout'
import { StatusBadge } from './StatusBadge'
import { render, screen } from '@testing-library/react'

const labels = (role: Parameters<typeof navFor>[0]) => navFor(role).flatMap((section) => section.items.map((item) => item.label))

describe('navigation', () => {
  it('shows everything to staff', () => {
    expect(labels('staff')).toEqual(
      expect.arrayContaining(['Dashboard', 'Orders', 'Shipments', 'Products', 'Inventory', 'Notifications', 'API keys', 'Users', 'Customers']),
    )
  })

  it('hides customers from merchant admins', () => {
    expect(labels('merchant_admin')).toContain('Users')
    expect(labels('merchant_admin')).toContain('API keys')
    expect(labels('merchant_admin')).not.toContain('Customers')
  })

  it('hides admin pages from merchant users', () => {
    const items = labels('merchant_user')
    expect(items).toContain('Orders')
    expect(items).not.toContain('Users')
    expect(items).not.toContain('API keys')
    expect(items).not.toContain('Customers')
  })
})

describe('StatusBadge', () => {
  it('renders a readable label with a tone per status', () => {
    render(<StatusBadge status="ready_for_pickup" />)
    const badge = screen.getByText('Ready for pickup')
    expect(badge).toHaveClass('badge-info')
  })

  it('falls back to neutral for unknown statuses', () => {
    render(<StatusBadge status="something_new" />)
    expect(screen.getByText('Something new')).toHaveClass('badge-neutral')
  })
})
