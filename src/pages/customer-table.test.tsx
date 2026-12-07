// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import App from '@/App'
import { CatalogFactory } from '@/test/factory/catalog'
import { CustomerFactory } from '@/test/factory/customer'
import { createCustomerHandlers, createCustomerWorld } from '@/test/msw/handlers'
import { setupMswServer } from '@/test/msw/server'
import { AppWrapper } from '@/test/utils'

vi.mock('@/lib/http', () => ({
  resolveServiceUrl: (_serviceUrl: string, path: string) => `https://store.example.test${path}`,
}))

const baseUrl = 'https://store.example.test'
const server = setupMswServer()

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  localStorage.clear()
})

function renderTable(client: QueryClient) {
  return render(
    <AppWrapper>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/customer/table/1']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    </AppWrapper>,
  )
}

describe('customer table', () => {
  it('blocks signed-out customers behind a sign-in dialog', async () => {
    const world = createCustomerWorld()
    server.use(
      http.get(`${baseUrl}/customer/auth/me`, () =>
        HttpResponse.json({ error: 'Sign in required' }, { status: 401 }),
      ),
      ...createCustomerHandlers(baseUrl, world),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTable(client)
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
    const world = createCustomerWorld()
    const googleBodies: unknown[] = []
    server.use(
      http.get(`${baseUrl}/customer/auth/me`, () =>
        HttpResponse.json({ error: 'Sign in required' }, { status: 401 }),
      ),
      http.post(`${baseUrl}/customer/auth/google`, async ({ request }) => {
        googleBodies.push(await request.json())
        return HttpResponse.json({ email: 'guest@example.test' })
      }),
      ...createCustomerHandlers(baseUrl, world),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTable(client)
    await waitFor(() => expect(callback).toBeDefined())
    expect(screen.getByRole('dialog', { name: 'Sign in to unlock your table.' })).toBeTruthy()
    act(() => callback?.({ credential: 'google-credential' }))
    expect(await screen.findByLabelText('Table PIN')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(googleBodies).toEqual([{ credential: 'google-credential' }])
  })

  it('reuses browser identity only when entering a new PIN after access expires', async () => {
    const previousToken = 'a'.repeat(64)
    localStorage.setItem('customer-table-1', previousToken)
    const world = createCustomerWorld({ pin: '987654', token: 'new-token' })
    const session = CustomerFactory.createSession({ tableNumber: 1, tableName: 'Table 1' })
    const accessBodies: unknown[] = []
    server.use(
      http.post(`${baseUrl}/customer/tables/:number/access`, async ({ request }) => {
        accessBodies.push(await request.json())
        return HttpResponse.json({ token: world.token }, { status: 201 })
      }),
      http.get(`${baseUrl}/customer/tables/:number/session`, ({ request }) => {
        if (request.headers.get('Authorization') === `Bearer ${previousToken}`) {
          return HttpResponse.json({ error: 'Customer access is required' }, { status: 401 })
        }
        return HttpResponse.json(session)
      }),
      http.get(`${baseUrl}/customer/tables/:number/reviews/eligibility`, () =>
        HttpResponse.json({ eligible: true }),
      ),
      ...createCustomerHandlers(baseUrl, world),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTable(client)

    fireEvent.change(await screen.findByLabelText('Table PIN'), { target: { value: '987654' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock table' }))
    await waitFor(() =>
      expect(accessBodies).toEqual([
        {
          code: '987654',
          deviceKey: localStorage.getItem('customer-device-key'),
          previousToken,
        },
      ]),
    )
    expect(await screen.findByText('Ordered')).toBeTruthy()
  })

  it('shows category navigation and unlocks table history with a six-digit PIN', async () => {
    const drinks = CatalogFactory.createCategory({ id: 1, name: 'Drinks', nameEs: null })
    const desserts = CatalogFactory.createCategory({ id: 2, name: 'Desserts', nameEs: null })
    const cola = CustomerFactory.createMenuProduct({
      id: 1,
      name: 'Cola',
      nameEs: null,
      description: 'Refreshing drink',
      imageUrl: 'https://example.test/cola.jpg',
      category: drinks,
      price: 3.34,
    })
    const cake = CustomerFactory.createMenuProduct({
      id: 2,
      name: 'Cake',
      nameEs: null,
      description: 'Chocolate cake',
      imageUrl: null,
      category: desserts,
      price: 5,
    })
    const world = createCustomerWorld({ token: 'visit-token', menu: [cola, cake] })
    const session = CustomerFactory.createSession({
      tableNumber: 1,
      tableName: 'Table 1',
      items: [
        CustomerFactory.createSessionItem({
          id: 1,
          productId: cola.id,
          name: cola.name,
          nameEs: null,
          unitPriceCents: 334,
          quantity: 2,
          paidQuantity: 1,
        }),
      ],
      paidCents: 334,
      balanceCents: 334,
    })
    const accessBodies: unknown[] = []
    const requestBodies: unknown[] = []
    const reviewBodies: unknown[] = []
    server.use(
      http.post(`${baseUrl}/customer/tables/:number/access`, async ({ request }) => {
        accessBodies.push(await request.json())
        return HttpResponse.json({ token: world.token }, { status: 201 })
      }),
      http.get(`${baseUrl}/customer/tables/:number/session`, () => HttpResponse.json(session)),
      http.post(`${baseUrl}/customer/tables/:number/requests`, async ({ request }) => {
        requestBodies.push(await request.json())
        return HttpResponse.json({ id: 1 }, { status: 201 })
      }),
      http.get(`${baseUrl}/customer/tables/:number/reviews/eligibility`, () =>
        HttpResponse.json({ eligible: true }),
      ),
      http.post(`${baseUrl}/customer/tables/:number/reviews`, async ({ request }) => {
        reviewBodies.push(await request.json())
        return HttpResponse.json({ id: 1 }, { status: 201 })
      }),
      ...createCustomerHandlers(baseUrl, world),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTable(client)

    expect(await screen.findByText('Refreshing drink')).toBeTruthy()
    expect(screen.getByAltText('Cola').getAttribute('src')).toBe('https://example.test/cola.jpg')
    const navigation = screen.getByRole('navigation', { name: 'Menu categories' })
    expect(within(navigation).getByRole('link', { name: 'Desserts' }).getAttribute('href')).toBe(
      '#menu-category-2',
    )
    fireEvent.change(screen.getByLabelText('Table PIN'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock table' }))

    await waitFor(() =>
      expect(accessBodies).toEqual([
        { code: '123456', deviceKey: localStorage.getItem('customer-device-key') },
      ]),
    )
    expect(await screen.findByText('Paid')).toBeTruthy()
    expect(screen.getByText('Remaining')).toBeTruthy()

    const card = screen.getByAltText('Cola').closest('article')
    if (!card) throw new Error('Menu card not found')
    fireEvent.click(within(card).getByRole('button', { name: 'Request item' }))
    await waitFor(() => expect(requestBodies).toEqual([{ productId: 1, quantity: 1 }]))
    fireEvent.click(await within(card).findByText('Leave a review'))
    fireEvent.change(within(card).getByLabelText('Rating'), { target: { value: '5' } })
    fireEvent.change(within(card).getByLabelText('Why?'), { target: { value: 'Refreshing drink' } })
    fireEvent.click(within(card).getByRole('button', { name: 'Submit review' }))
    await waitFor(() =>
      expect(reviewBodies).toEqual([{ productId: 1, stars: 5, reason: 'Refreshing drink' }]),
    )
  })
})
