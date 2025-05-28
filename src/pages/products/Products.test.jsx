import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Products } from './Products'
import api from '../../services/api'

const merchant = { isStaff: false, user: { role: 'merchant_admin', customerId: 'cust-1' } }

const tee = {
  id: 'p-1',
  customer_id: 'cust-1',
  sku: 'TEE-BLK-M',
  name: 'T-shirt black M',
  description: '',
  unit_price_cents: 1500,
  currency: 'EUR',
  weight_grams: 180,
  length_mm: 300,
  width_mm: 200,
  height_mm: 20,
  active: true,
}

function stubApi(routes) {
  const calls = []
  api.defaults.adapter = (config) => {
    calls.push(config)
    const key = config.method.toUpperCase() + ' ' + config.url
    const data = routes[key] ? routes[key](config) : { items: [], total: 0 }
    return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
  }
  return calls
}

describe('Products', () => {
  it('lists products and hides inactive ones by default', async () => {
    stubApi({
      'GET /core/v1/products': () => ({ items: [tee, { ...tee, id: 'p-2', sku: 'OLD-1', name: 'Discontinued', active: false }], total: 2 }),
    })
    render(<Products auth={merchant} />)

    expect(await screen.findByText('TEE-BLK-M')).toBeInTheDocument()
    expect(screen.queryByText('OLD-1')).not.toBeInTheDocument()

    await userEvent.click(screen.getByLabelText(/Show inactive/))
    expect(screen.getByText('OLD-1')).toBeInTheDocument()
  })

  it('creates a product with the price in cents', async () => {
    const calls = stubApi({
      'POST /core/v1/products': (config) => ({ id: 'p-9', ...JSON.parse(config.data) }),
    })
    render(<Products auth={merchant} />)
    await screen.findByText('No products yet')

    await userEvent.click(screen.getByRole('button', { name: 'New product' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create product' }))
    expect(screen.getByText('Name is required')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('SKU'), 'MUG-01')
    await userEvent.type(screen.getByLabelText('Name'), 'Mug')
    await userEvent.type(screen.getByLabelText('Unit price'), '8,95')
    await userEvent.type(screen.getByLabelText('Weight (g)'), '350')
    await userEvent.type(screen.getByLabelText('Length (mm)'), '120')
    await userEvent.type(screen.getByLabelText('Width (mm)'), '90')
    await userEvent.type(screen.getByLabelText('Height (mm)'), '100')
    await userEvent.click(screen.getByRole('button', { name: 'Create product' }))

    await waitFor(() => expect(calls.some((c) => c.method === 'post')).toBe(true))
    const body = JSON.parse(calls.find((c) => c.method === 'post').data)
    expect(body).toEqual({
      sku: 'MUG-01',
      name: 'Mug',
      description: '',
      unit_price_cents: 895,
      currency: 'EUR',
      weight_grams: 350,
      length_mm: 120,
      width_mm: 90,
      height_mm: 100,
      active: true,
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
