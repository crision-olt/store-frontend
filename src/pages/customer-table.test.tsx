// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import App from '@/App'
import { AppWrapper } from '@/test/utils'

vi.mock('@/lib/http', () => ({
  resolveServiceUrl: (_serviceUrl: string, path: string) => `https://store.example.test${path}`,
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  localStorage.clear()
})

describe('customer table', () => {
  it('blocks signed-out customers behind a sign-in dialog', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes('/customer/menu')) return Response.json({ data: [], total: 0 })
        if (String(input).endsWith('/customer/auth/me'))
          return Response.json({ error: 'Sign in required' }, { status: 401 })
        throw new Error(`Unexpected request: ${input}`)
      }),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <AppWrapper>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/customer/table/1']}>
            <App />
          </MemoryRouter>
        </QueryClientProvider>
      </AppWrapper>,
    )
    expect(await screen.findByText('The menu is currently empty.')).toBeTruthy()
    const dialog = await screen.findByRole('dialog', { name: 'Sign in to unlock your table.' })
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(dialog).toBeTruthy()
    expect(screen.queryByLabelText('Table PIN')).toBeNull()
  })

  it('signs in with a Google credential before allowing table access', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'customer-client')
    let callback: ((response: { credential: string }) => void) | undefined
    vi.stubGlobal('google', {
      accounts: {
        id: {
          initialize: (options: { callback: (response: { credential: string }) => void }) => {
            callback = options.callback
          },
          renderButton: () => {},
        },
      },
    })
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('/customer/menu')) return Response.json({ data: [], total: 0 })
      if (url.endsWith('/customer/auth/me'))
        return Response.json({ error: 'Sign in required' }, { status: 401 })
      if (url.endsWith('/customer/auth/google'))
        return Response.json({ email: 'guest@example.test' })
      throw new Error(`Unexpected request: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <AppWrapper>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/customer/table/1']}>
            <App />
          </MemoryRouter>
        </QueryClientProvider>
      </AppWrapper>,
    )
    await waitFor(() => expect(callback).toBeDefined())
    expect(screen.getByRole('dialog', { name: 'Sign in to unlock your table.' })).toBeTruthy()
    act(() => callback?.({ credential: 'google-credential' }))
    expect(await screen.findByLabelText('Table PIN')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(
      'https://store.example.test/customer/auth/google',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ credential: 'google-credential' }),
      }),
    )
  })

  it('reuses browser identity only when entering a new PIN after access expires', async () => {
    const previousToken = 'a'.repeat(64)
    localStorage.setItem('customer-table-1', previousToken)
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/customer/menu')) return Response.json({ data: [], total: 0 })
      if (url.endsWith('/customer/auth/me'))
        return Response.json({ email: 'customer@example.test' })
      if (url.endsWith('/access')) return Response.json({ token: 'new-token' }, { status: 201 })
      if (
        url.endsWith('/session') &&
        (init?.headers as Record<string, string>)?.Authorization === `Bearer ${previousToken}`
      ) {
        return Response.json({ error: 'Customer access is required' }, { status: 401 })
      }
      if (url.endsWith('/session')) {
        return Response.json({
          tableNumber: 1,
          tableName: 'Table 1',
          openedAt: '2026-01-01T00:00:00Z',
          state: 'open',
          items: [],
          totalCents: 0,
          paidCents: 0,
          balanceCents: 0,
        })
      }
      if (url.endsWith('/requests')) return Response.json([])
      if (url.endsWith('/reviews/eligibility')) return Response.json({ eligible: true })
      throw new Error(`Unexpected request: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <AppWrapper>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/customer/table/1']}>
            <App />
          </MemoryRouter>
        </QueryClientProvider>
      </AppWrapper>,
    )

    fireEvent.change(await screen.findByLabelText('Table PIN'), { target: { value: '987654' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock table' }))
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        'https://store.example.test/customer/tables/1/access',
        expect.objectContaining({
          body: JSON.stringify({
            code: '987654',
            deviceKey: localStorage.getItem('customer-device-key'),
            previousToken,
          }),
        }),
      ),
    )
    expect(await screen.findByText('Ordered')).toBeTruthy()
  })

  it('shows category navigation and unlocks table history with a six-digit PIN', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/customer/menu')) {
        return Response.json({
          data: [
            {
              id: 1,
              name: 'Cola',
              nameEs: null,
              description: 'Refreshing drink',
              imageUrl: 'https://example.test/cola.jpg',
              categoryId: 1,
              categoryName: 'Drinks',
              categoryNameEs: null,
              subcategoryId: null,
              subcategoryName: null,
              subcategoryNameEs: null,
              price: 3.34,
            },
            {
              id: 2,
              name: 'Cake',
              nameEs: null,
              description: 'Chocolate cake',
              imageUrl: null,
              categoryId: 2,
              categoryName: 'Desserts',
              categoryNameEs: null,
              subcategoryId: null,
              subcategoryName: null,
              subcategoryNameEs: null,
              price: 5,
            },
          ],
          page: 1,
          pageSize: 100,
          total: 2,
        })
      }
      if (url.endsWith('/customer/auth/me'))
        return Response.json({ email: 'customer@example.test' })
      if (url.endsWith('/access')) return Response.json({ token: 'visit-token' }, { status: 201 })
      if (url.endsWith('/session')) {
        return Response.json({
          tableNumber: 1,
          tableName: 'Table 1',
          openedAt: '2026-01-01T00:00:00Z',
          state: 'open',
          items: [
            {
              id: 1,
              productId: 1,
              name: 'Cola',
              nameEs: null,
              unitPriceCents: 334,
              quantity: 2,
              paidQuantity: 1,
            },
          ],
          totalCents: 668,
          paidCents: 334,
          balanceCents: 334,
        })
      }
      if (url.endsWith('/requests') && init?.method === 'POST')
        return Response.json({ id: 1 }, { status: 201 })
      if (url.endsWith('/requests')) return Response.json([])
      if (url.endsWith('/reviews/eligibility')) return Response.json({ eligible: true })
      if (url.endsWith('/reviews')) return Response.json({ id: 1 }, { status: 201 })
      throw new Error(`Unexpected request: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <AppWrapper>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/customer/table/1']}>
            <App />
          </MemoryRouter>
        </QueryClientProvider>
      </AppWrapper>,
    )

    expect(await screen.findByText('Refreshing drink')).toBeTruthy()
    expect(screen.getByAltText('Cola').getAttribute('src')).toBe('https://example.test/cola.jpg')
    const navigation = screen.getByRole('navigation', { name: 'Menu categories' })
    expect(within(navigation).getByRole('link', { name: 'Desserts' }).getAttribute('href')).toBe(
      '#menu-category-2',
    )
    fireEvent.change(screen.getByLabelText('Table PIN'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock table' }))

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        'https://store.example.test/customer/tables/1/access',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            code: '123456',
            deviceKey: localStorage.getItem('customer-device-key'),
          }),
        }),
      ),
    )
    expect(await screen.findByText('Paid')).toBeTruthy()
    expect(screen.getByText('Remaining')).toBeTruthy()

    const card = screen.getByAltText('Cola').closest('article')
    if (!card) throw new Error('Menu card not found')
    fireEvent.click(within(card).getByRole('button', { name: 'Request item' }))
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        'https://store.example.test/customer/tables/1/requests',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ productId: 1, quantity: 1 }),
        }),
      ),
    )
    fireEvent.click(await within(card).findByText('Leave a review'))
    fireEvent.change(within(card).getByLabelText('Rating'), { target: { value: '5' } })
    fireEvent.change(within(card).getByLabelText('Why?'), { target: { value: 'Refreshing drink' } })
    fireEvent.click(within(card).getByRole('button', { name: 'Submit review' }))
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        'https://store.example.test/customer/tables/1/reviews',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ productId: 1, stars: 5, reason: 'Refreshing drink' }),
        }),
      ),
    )
  })
})
