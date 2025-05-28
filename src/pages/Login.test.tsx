import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Login from './Login'
import { getToken, resetSessionForTests } from '../auth/session'
import { jsonResponse, makeToken, mockFetch, on, renderApp } from '../test/helpers'

beforeEach(() => {
  resetSessionForTests()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Login', () => {
  it('signs in, stores the token and leaves the login page', async () => {
    const token = makeToken({ role: 'staff', customer_id: null })
    const { calls } = mockFetch(
      on('POST', '/api/core/v1/auth/login', () => jsonResponse({ access_token: token, token_type: 'bearer', expires_in: 28800 })),
    )
    renderApp(<Login />, { route: '/login', path: '/login' })

    await userEvent.type(screen.getByLabelText('E-mail'), 'admin@parcelry.example')
    await userEvent.type(screen.getByLabelText('Password'), 'dev-only-change-me')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(screen.getByTestId('elsewhere')).toBeInTheDocument())
    expect(calls[0].body).toEqual({ email: 'admin@parcelry.example', password: 'dev-only-change-me' })
    expect(calls[0].headers.Authorization).toBeUndefined()
    expect(getToken()).toBe(token)
    expect(window.sessionStorage.getItem('parcelry.token')).toBe(token)
  })

  it('shows a message on wrong credentials', async () => {
    mockFetch(
      on('POST', '/api/core/v1/auth/login', () =>
        jsonResponse({ error: { code: 'invalid_credentials', message: 'Invalid credentials' } }, 401),
      ),
    )
    renderApp(<Login />, { route: '/login', path: '/login' })

    await userEvent.type(screen.getByLabelText('E-mail'), 'someone@merchant.example')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect e-mail address or password.')
    expect(getToken()).toBeNull()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('does not call the API with empty fields', async () => {
    const { fn } = mockFetch()
    renderApp(<Login />, { route: '/login', path: '/login' })
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter your e-mail address and password.')
    expect(fn).not.toHaveBeenCalled()
  })
})
