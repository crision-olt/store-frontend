// @vitest-environment jsdom
import '@/test/setup-dom'
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import { customerApi } from '@/features/customer/customer-api'
import type { TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { ZoneMap } from '@/features/restaurant/domain/restaurant'
import { restaurantUseCases } from '@/features/restaurant/restaurant'
import { queryKeys } from '@/lib/query-keys'
import { OrderingPage } from '@/pages/ordering'

vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: () => undefined }))
vi.mock('@/features/products/hooks', () => ({
  useProducts: () => ({
    data: [
      {
        id: 8,
        name: 'Coca-Cola',
        nameEs: 'Refresco',
        price: 3.34,
        categoryId: 1,
        subcategoryId: null,
        imageUrl: 'https://images.example.test/cola.webp',
      },
      { id: 9, name: 'Fanta', nameEs: 'Fanta', price: 2, categoryId: 1, subcategoryId: 2 },
      { id: 10, name: 'Bread', nameEs: 'Pan', price: 1, categoryId: 3, subcategoryId: null },
    ],
    error: null,
    isError: false,
    refetch: vi.fn(),
  }),
  useCategories: () => ({
    data: [
      {
        id: 1,
        name: 'Drinks',
        nameEs: 'Bebidas',
        imageUrl: 'https://images.example.test/drinks.webp',
      },
      { id: 3, name: 'Food', nameEs: 'Comida' },
    ],
    error: null,
    isError: false,
    refetch: vi.fn(),
  }),
  useSubcategories: () => ({
    data: [
      {
        id: 2,
        categoryId: 1,
        name: 'Sodas',
        nameEs: 'Refrescos',
        imageUrl: 'https://images.example.test/sodas.webp',
      },
    ],
    error: null,
    isError: false,
    refetch: vi.fn(),
  }),
}))

const item = {
  id: 7,
  sessionId: 5,
  productId: 8,
  name: 'Coca-Cola',
  nameEs: 'Refresco',
  unitPriceCents: 334,
  quantity: 3,
  paidQuantity: 0,
  staffId: 2,
  staffName: 'staff@example.test',
  authenticatedUserId: 1,
  addedAt: '2026-12-02T12:00:00.000Z',
}
const session: TableSession = {
  id: 5,
  tableNumber: 1,
  tableName: 'Table 1',
  openedAt: item.addedAt,
  paidAt: null,
  closedAt: null,
  version: 1,
  state: 'open',
  equalParts: null,
  equalPartsPaid: 0,
  equalTotalCents: null,
  equalPartsRemaining: null,
  items: [item],
  payments: [],
  totalCents: 1002,
  paidCents: 0,
  balanceCents: 1002,
}

function mockBrowserFullscreen() {
  let active = false
  const request = vi.fn(() => {
    active = true
    fireEvent(document, new Event('fullscreenchange'))
    return Promise.resolve()
  })
  const exit = vi.fn(() => {
    active = false
    fireEvent(document, new Event('fullscreenchange'))
    return Promise.resolve()
  })
  const properties = [
    [HTMLElement.prototype, 'requestFullscreen', { value: request }],
    [document, 'exitFullscreen', { value: exit }],
    [document, 'fullscreenElement', { get: () => (active ? document.documentElement : null) }],
  ] as const
  for (const [target, key, descriptor] of properties) {
    const original = Object.getOwnPropertyDescriptor(target, key)
    Object.defineProperty(target, key, { ...descriptor, configurable: true })
    onTestFinished(() => {
      if (original) Object.defineProperty(target, key, original)
      else Reflect.deleteProperty(target, key)
    })
  }
  return { request, exit }
}

let browserFullscreen: ReturnType<typeof mockBrowserFullscreen>

function renderOrdering(sessions: TableSession[] = []) {
  vi.spyOn(customerApi, 'pending').mockResolvedValue([])
  i18n.loadAndActivate({ locale: 'en', messages: {} })
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  client.setQueryData(queryKeys.currentUser, {
    id: 1,
    email: 'login@example.test',
    created_at: item.addedAt,
  })
  const staff = [
    {
      id: 2,
      email: 'staff@example.test',
      firstName: 'Alex',
      lastName: 'Rivera',
      color: '#476b9e' as const,
    },
    {
      id: 3,
      email: 'another@example.test',
      firstName: 'Sam',
      lastName: '',
      color: '#000000' as const,
    },
  ]
  client.setQueryData(queryKeys.orderingStaff, staff)
  vi.spyOn(orderingUseCases, 'listStaff').mockResolvedValue(staff)
  vi.spyOn(orderingUseCases, 'watchSessions').mockReturnValue(() => {})
  client.setQueryData(queryKeys.tableSessions, sessions)
  client.setQueryData(queryKeys.zones, [
    { id: 1, name: 'Patio', isBase: false, hasOutside: true, tableNumbers: [2] },
    { id: 2, name: 'Main room', isBase: true, hasOutside: false, tableNumbers: [1] },
  ])
  client.setQueryData(queryKeys.tables, [
    { number: 1, capacity: 4, isOutside: false, isAccessible: false },
    { number: 2, capacity: 2, isOutside: true, isAccessible: false },
  ])
  for (const [zoneId, tableNumber] of [
    [1, 2],
    [2, 1],
  ]) {
    client.setQueryData(queryKeys.zoneMap(zoneId), {
      version: 1,
      items: [
        {
          id: `table-${tableNumber}`,
          kind: 'table',
          tableNumber,
          x: 30,
          y: 30,
          width: 120,
          height: 100,
        },
      ],
    })
  }
  const rendered = render(
    <I18nProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/ordering']}>
          <OrderingPage />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>,
  )
  return { ...rendered, client }
}

async function selectStaff() {
  const user = userEvent.setup()
  await user.click(
    within(screen.getByRole('dialog', { name: 'Who is taking orders?' })).getByRole('button', {
      name: 'Alex Rivera (staff@example.test)',
    }),
  )
  return user
}

beforeEach(() => {
  browserFullscreen = mockBrowserFullscreen()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

test('uses category images as decorative backgrounds and keeps ordering usable if an image fails', async () => {
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  const drinks = screen.getByRole('button', { name: 'Drinks' })
  expect(within(drinks).getByAltText('')).toHaveAttribute(
    'src',
    'https://images.example.test/drinks.webp',
  )
  expect(screen.getByRole('button', { name: 'Food' }).querySelector('img')).toBeNull()
  await user.click(drinks)
  expect(drinks).not.toBeInTheDocument()
  const sodas = screen.getByRole('button', { name: 'Sodas' })
  const image = within(sodas).getByAltText('')
  expect(image).toHaveAttribute('src', 'https://images.example.test/sodas.webp')
  expect(image).toHaveAttribute('referrerpolicy', 'no-referrer')
  fireEvent.error(image)
  expect(sodas).toHaveAccessibleDescription('Image unavailable')
  await user.click(sodas)
  expect(sodas).toHaveAttribute('aria-pressed', 'true')
  expect(sodas.querySelector('.border-white')).toHaveClass('inset-1', 'border-2')
  expect(screen.getByRole('button', { name: 'Add Fanta' })).toBeVisible()
})

test('requires a new staff selection on each visit and starts on the primary zone', async () => {
  const rendered = renderOrdering()
  const picker = screen.getByRole('dialog', { name: 'Who is taking orders?' })
  const person = within(picker).getByRole('button', { name: 'Alex Rivera (staff@example.test)' })
  expect(within(person).getByText('AR')).toHaveStyle({ backgroundColor: '#476b9e' })
  expect(within(picker).queryByRole('combobox')).not.toBeInTheDocument()
  fireEvent.keyDown(picker, { key: 'Escape' })
  expect(picker).toBeVisible()
  const user = await selectStaff()
  expect(screen.getByRole('button', { name: 'Alex Rivera (staff@example.test)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const zoneSelect = screen.getByLabelText('Zone')
  expect(zoneSelect).toHaveAttribute('data-slot', 'select-trigger')
  expect(screen.getByRole('button', { name: /Table 1/ })).toHaveAttribute('data-state', 'empty')
  await user.click(zoneSelect)
  await user.click(await screen.findByRole('option', { name: 'Patio' }))
  expect(zoneSelect).toHaveTextContent('Patio')
  expect(screen.getByRole('button', { name: /Table 2/ })).toBeVisible()
  rendered.unmount()
  renderOrdering()
  expect(screen.getByRole('dialog', { name: 'Who is taking orders?' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Enter fullscreen' })).not.toBeInTheDocument()
})

test('keeps the window size when staff unlocks the ordering page and supports manual fullscreen', async () => {
  renderOrdering()
  const user = await selectStaff()
  expect(browserFullscreen.request).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  expect(browserFullscreen.request).toHaveBeenCalledOnce()
  expect(browserFullscreen.request).toHaveBeenCalledWith({ navigationUI: 'hide' })
  expect(await screen.findByRole('button', { name: 'Exit fullscreen' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Exit fullscreen' }))
  expect(browserFullscreen.exit).toHaveBeenCalledOnce()
})

test('shows a fullscreen retry if the browser blocks the request', async () => {
  renderOrdering()
  browserFullscreen.request.mockRejectedValueOnce(new Error('Permission denied'))
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Browser fullscreen is unavailable. The ordering page is still usable in this window.',
  )
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  expect(await screen.findByRole('button', { name: 'Exit fullscreen' })).toBeVisible()
  expect(browserFullscreen.request).toHaveBeenCalledTimes(2)
})

test('uses the shared select to choose a zone when no primary zone is configured', async () => {
  const rendered = renderOrdering()
  act(() =>
    rendered.client.setQueryData(queryKeys.zones, [
      { id: 1, name: 'Patio', isBase: false, hasOutside: true, tableNumbers: [2] },
      { id: 2, name: 'Main room', isBase: false, hasOutside: false, tableNumbers: [1] },
    ]),
  )
  const user = await selectStaff()
  const zoneSelect = screen.getByRole('combobox', { name: 'Zone' })
  expect(zoneSelect).toHaveAttribute('data-slot', 'select-trigger')
  expect(zoneSelect).toHaveTextContent('Select a zone')
  await user.click(zoneSelect)
  await user.click(await screen.findByRole('option', { name: 'Patio' }))
  expect(screen.getByRole('button', { name: /Table 2/ })).toBeVisible()
})

test('hides the zone select and uses the only configured zone', async () => {
  const rendered = renderOrdering()
  act(() =>
    rendered.client.setQueryData(queryKeys.zones, [
      { id: 2, name: 'Main room', isBase: false, hasOutside: false, tableNumbers: [1] },
    ]),
  )
  await selectStaff()
  expect(screen.queryByRole('combobox', { name: 'Zone' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Table 1/ })).toBeVisible()
})

test('adds products with selected staff, session version and preserves attribution in the sidebar', async () => {
  const add = vi.spyOn(orderingUseCases, 'addItem').mockResolvedValue(session)
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([session])
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.click(screen.getByRole('button', { name: 'Drinks' }))
  await user.click(screen.getByRole('button', { name: /Add Coca-Cola/ }))
  await waitFor(() =>
    expect(add).toHaveBeenCalledWith(1, {
      staffId: 2,
      productId: 8,
      quantity: 1,
      sessionId: null,
      version: 0,
    }),
  )
  const panel = within(screen.getByRole('complementary', { name: 'Table order' }))
  expect(await panel.findByRole('rowheader', { name: 'Coca-Cola' })).toBeVisible()
  expect(panel.queryByText('Product added.')).not.toBeInTheDocument()
  expect(panel.getByRole('heading', { name: 'Table 1' }).closest('header')).toHaveTextContent(
    'Taking orders as Alex Rivera',
  )
  await user.click(panel.getByRole('button', { name: 'Details for Coca-Cola' }))
  expect(panel.getByText(/Added by staff@example.test/)).toBeVisible()
})

test('shows grouped order quantities and adjusts one unit with the current version', async () => {
  const second = { ...item, id: 8, quantity: 1, staffName: 'Another staff' }
  const grouped = { ...session, items: [item, second], totalCents: 1336, balanceCents: 1336 }
  const decreased = { ...session, version: 2 }
  const increase = vi.spyOn(orderingUseCases, 'addItem').mockResolvedValue(grouped)
  const decrease = vi.spyOn(orderingUseCases, 'decreaseItem').mockResolvedValue(decreased)
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([decreased])
  renderOrdering([grouped])
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  const panel = within(screen.getByRole('complementary', { name: 'Table order' }))
  const table = panel.getByRole('table', { name: 'Current order' })
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map(header => header.textContent),
  ).toEqual(['Product', 'Units', 'Unit price', 'Total'])
  const row = within(table).getByRole('rowheader', { name: 'Coca-Cola' }).closest('tr')!
  expect(within(row).getByText('4')).toBeVisible()
  expect(within(row).getByText('€3.34')).toBeVisible()
  expect(within(row).getByText('€13.36')).toBeVisible()
  const details = within(row).getByRole('button', { name: 'Details for Coca-Cola' })
  expect(details).toHaveAttribute('aria-expanded', 'false')
  expect(panel.queryByText(/Added by Another staff/)).not.toBeInTheDocument()
  await user.click(details)
  expect(details).toHaveAttribute('aria-expanded', 'true')
  expect(panel.getByText(/Added by Another staff/)).toBeVisible()
  expect(panel.getByText(/Added by Another staff/).closest('tr')).toBe(row.nextElementSibling)
  await user.click(details)
  expect(panel.queryByText(/Added by Another staff/)).not.toBeInTheDocument()
  await user.click(panel.getByRole('button', { name: 'Decrease Coca-Cola' }))
  await waitFor(() =>
    expect(decrease).toHaveBeenCalledWith(1, 8, {
      staffId: 2,
      sessionId: 5,
      version: 1,
    }),
  )
  await waitFor(() =>
    expect(
      within(panel.getByRole('rowheader', { name: 'Coca-Cola' }).closest('tr')!).getByText('3'),
    ).toBeVisible(),
  )
  expect(panel.queryByText('Product removed.')).not.toBeInTheDocument()
  await user.click(panel.getByRole('button', { name: 'Increase Coca-Cola' }))
  await waitFor(() =>
    expect(increase).toHaveBeenCalledWith(1, {
      staffId: 2,
      sessionId: 5,
      version: 2,
      productId: 8,
      quantity: 1,
    }),
  )
})

test('shows an empty order table after the last unit is removed', async () => {
  renderOrdering([{ ...session, items: [], totalCents: 0, balanceCents: 0 }])
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  const table = screen.getByRole('table', { name: 'Current order' })
  expect(within(table).getByText('No products in this order.')).toBeVisible()
})

test('disables reductions that would remove paid units or exceed the unpaid balance', async () => {
  renderOrdering([
    { ...session, items: [{ ...item, paidQuantity: 3 }], paidCents: 1002, balanceCents: 0 },
  ])
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  expect(screen.getByRole('button', { name: 'Decrease Coca-Cola' })).toBeDisabled()
})

test('closes a table and exposes its invoice without claiming a payment', async () => {
  const closed = { ...session, version: 2, state: 'closed' as const, closedAt: item.addedAt }
  const close = vi.spyOn(orderingUseCases, 'closeTable').mockResolvedValue(closed)
  const pay = vi.spyOn(orderingUseCases, 'recordPayment')
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([])
  renderOrdering([session])
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  expect(screen.queryByLabelText('Payment method')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Close table' })).not.toBeInTheDocument()
  expect(
    screen.queryByText('Generate the invoice and free this table. No payment will be recorded.'),
  ).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Close table and generate invoice' }))
  expect(close).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Confirm close' }))
  await waitFor(() =>
    expect(close).toHaveBeenCalledWith(1, {
      staffId: 2,
      sessionId: 5,
      version: 1,
    }),
  )
  expect(pay).not.toHaveBeenCalled()
  expect(await screen.findByText(/Table 1 closed/)).toBeVisible()
  expect(screen.getByRole('link', { name: 'View invoices' })).toHaveAttribute('href', '/invoices')
  expect(screen.getByRole('button', { name: /Table 1/ })).toHaveAttribute('data-state', 'empty')
})

test('opens dashboard navigation on demand without leaving the full-window ordering page', async () => {
  renderOrdering()
  const user = await selectStaff()
  expect(screen.queryByText('Customer reviews')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  expect(screen.queryByRole('button', { name: 'Enter fullscreen' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Open navigation' }))
  expect(within(screen.getByRole('dialog')).getByRole('link', { name: 'Products' })).toBeVisible()
  expect(
    within(screen.getByRole('dialog')).getByRole('link', { name: 'Customer reviews' }),
  ).toHaveAttribute('href', '/customer-reviews')
  await user.click(screen.getByRole('button', { name: 'Close navigation' }))
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  expect(screen.getByRole('complementary', { name: 'Table order' })).toBeVisible()
  expect(screen.getByLabelText('Zone')).toHaveTextContent('Main room')
})

test('keeps the table order open through outside presses and Escape until its close button is used', async () => {
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  const panel = screen.getByRole('complementary', { name: 'Table order' })
  expect(panel).toBeVisible()
  expect(screen.getByRole('group', { name: 'Staff members' }).parentElement).toHaveClass(
    'pl-[max(7.5rem,calc(env(safe-area-inset-left)+7.5rem))]',
  )
  await user.keyboard('{Escape}')
  expect(panel).toBeVisible()
  await user.click(screen.getByRole('region', { name: 'Zone map canvas' }))
  expect(panel).toBeVisible()
  await user.click(within(panel).getByRole('button', { name: 'Close order panel' }))
  expect(screen.queryByRole('complementary', { name: 'Table order' })).not.toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Zone map canvas' })).toBeVisible()
})

test('switches the open order panel when another table on the map is selected', async () => {
  const { client } = renderOrdering()
  act(() => {
    client.setQueryData(queryKeys.zones, [
      { id: 1, name: 'Patio', isBase: false, hasOutside: true, tableNumbers: [2] },
      { id: 2, name: 'Main room', isBase: true, hasOutside: false, tableNumbers: [1, 2] },
    ])
    client.setQueryData(queryKeys.zoneMap(2), {
      version: 1,
      items: [
        { id: 'table-1', kind: 'table', tableNumber: 1, x: 30, y: 30, width: 120, height: 100 },
        { id: 'table-2', kind: 'table', tableNumber: 2, x: 180, y: 30, width: 120, height: 100 },
      ],
    })
  })
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  const panel = screen.getByRole('complementary', { name: 'Table order' })
  const map = screen.getByRole('region', { name: 'Zone map canvas' })
  expect(panel.parentElement).toContainElement(map)
  expect(panel).not.toContainElement(map)
  const table2 = screen.getByRole('button', { name: /Table 2/ })
  await user.click(table2)
  expect(screen.getByRole('complementary', { name: 'Table order' })).toBe(panel)
  expect(within(panel).getByRole('heading', { name: 'Table 2' })).toBeVisible()
  expect(table2).toHaveAttribute('aria-pressed', 'true')
})

test('keeps the newly selected table open when a previous table finishes closing', async () => {
  let finishClose: ((closed: TableSession) => void) | undefined
  vi.spyOn(orderingUseCases, 'closeTable').mockImplementation(
    () =>
      new Promise<TableSession>(resolve => {
        finishClose = resolve
      }),
  )
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([])
  const { client } = renderOrdering([session])
  act(() => {
    client.setQueryData(queryKeys.zones, [
      { id: 2, name: 'Main room', isBase: true, hasOutside: false, tableNumbers: [1, 2] },
    ])
    client.setQueryData(queryKeys.zoneMap(2), {
      version: 1,
      items: [
        { id: 'table-1', kind: 'table', tableNumber: 1, x: 30, y: 30, width: 120, height: 100 },
        { id: 'table-2', kind: 'table', tableNumber: 2, x: 180, y: 30, width: 120, height: 100 },
      ],
    })
  })
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.click(screen.getByRole('button', { name: 'Close table and generate invoice' }))
  await user.click(screen.getByRole('button', { name: 'Confirm close' }))
  await user.click(screen.getByRole('button', { name: /Table 2/ }))
  await act(async () =>
    finishClose?.({ ...session, version: 2, state: 'closed', closedAt: item.addedAt }),
  )
  expect(
    within(screen.getByRole('complementary', { name: 'Table order' })).getByRole('heading', {
      name: 'Table 2',
    }),
  ).toBeVisible()
})

test('keeps the expanded canvas mounted while another zone map loads', async () => {
  let finish: ((map: ZoneMap) => void) | undefined
  const load = vi.spyOn(restaurantUseCases, 'loadZoneMap').mockImplementation(
    () =>
      new Promise<ZoneMap>(resolve => {
        finish = resolve
      }),
  )
  const { client } = renderOrdering()
  client.removeQueries({ queryKey: queryKeys.zoneMap(1) })
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  await user.click(screen.getByLabelText('Zone'))
  await user.click(await screen.findByRole('option', { name: 'Patio' }))
  await waitFor(() => expect(load).toHaveBeenCalled())
  expect(screen.getByRole('region', { name: 'Zone map canvas' })).toBeVisible()
  expect(screen.getByLabelText('Zone')).toHaveTextContent('Patio')
  finish?.({
    version: 1,
    items: [
      { id: 'table-2', kind: 'table', tableNumber: 2, x: 30, y: 30, width: 120, height: 100 },
    ],
  })
  expect(await screen.findByRole('button', { name: /Table 2/ })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Enter fullscreen' })).not.toBeInTheDocument()
})

test('shows partial-payment status and keeps a stale-close failure visible', async () => {
  vi.spyOn(orderingUseCases, 'closeTable').mockRejectedValue(
    Object.assign(new Error('Conflict'), { status: 409 }),
  )
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([session])
  renderOrdering([{ ...session, state: 'partially_paid' }])
  const user = await selectStaff()
  expect(screen.getByRole('button', { name: /Table 1/ })).toHaveAttribute(
    'data-state',
    'partially_paid',
  )
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.click(screen.getByRole('button', { name: 'Close table and generate invoice' }))
  await user.click(screen.getByRole('button', { name: 'Confirm close' }))
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('The table changed')
  expect(screen.getByRole('heading', { name: 'Current order' }).parentElement).toContainElement(
    alert,
  )
})

test('shows direct category products immediately and subcategory products only in their group', async () => {
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  const trail = screen.getByRole('navigation', { name: 'Product categories' })
  const catalogHeader = trail.parentElement!
  expect(catalogHeader).toHaveClass('h-11')
  const root = within(trail).getByText('Categories')
  expect(root).toHaveAttribute('aria-current', 'page')
  expect(root.querySelector('svg.lucide-house')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.getByRole('button', { name: 'Add Coca-Cola' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Add Fanta' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Add Bread' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Drinks' }))
  expect(screen.queryByRole('group', { name: 'Categories' })).not.toBeInTheDocument()
  expect(catalogHeader).toHaveFocus()
  expect(catalogHeader).toContainElement(
    screen.getByRole('navigation', { name: 'Product categories' }),
  )
  expect(screen.queryByRole('heading', { name: 'Subcategories' })).not.toBeInTheDocument()
  const subcategories = screen.getByRole('group', { name: 'Subcategories' })
  expect(within(subcategories).getByRole('button', { name: 'Sodas' })).toBeVisible()
  expect(
    within(subcategories).queryByRole('button', { name: 'Add Coca-Cola' }),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Products', level: 4 })).toBeVisible()
  const cola = screen.getByRole('button', { name: 'Add Coca-Cola' })
  const fanta = screen.getByRole('button', { name: 'Add Fanta' })
  expect(cola).toBeVisible()
  expect(fanta).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Add Bread' })).not.toBeInTheDocument()
  expect(within(cola.closest('ul')!).getAllByRole('button')).toEqual([cola, fanta])
  expect(cola).not.toHaveAttribute('aria-pressed')
  expect(cola.closest('ul')).toHaveClass('grid', 'grid-cols-2')
  expect(within(cola).getByAltText('')).toHaveAttribute(
    'src',
    'https://images.example.test/cola.webp',
  )
  expect(cola).toHaveTextContent('3.34')
  fireEvent.error(within(cola).getByAltText(''))
  expect(cola).toHaveAccessibleDescription('Image unavailable')
  expect(cola).toBeEnabled()
  expect(fanta).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Sodas' }))
  const sodas = screen.getByRole('button', { name: 'Sodas' })
  expect(sodas).toHaveAttribute('aria-pressed', 'true')
  expect(sodas.querySelector('svg')).toBeNull()
  expect(catalogHeader).toHaveFocus()
  expect(screen.getByRole('button', { name: 'Add Fanta' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Add Fanta' }).querySelector('img')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Add Coca-Cola' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add Bread' })).not.toBeInTheDocument()
  await user.click(
    within(screen.getByRole('navigation', { name: 'Product categories' })).getByRole('button', {
      name: 'Categories',
    }),
  )
  await user.click(screen.getByRole('button', { name: 'Food' }))
  expect(screen.getByRole('button', { name: 'Add Bread' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Sodas' })).not.toBeInTheDocument()
})

test('shows only the category in the path and navigates back to the category or categories', async () => {
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  expect(
    within(screen.getByRole('navigation', { name: 'Product categories' })).getByText('Categories'),
  ).toHaveAttribute('aria-current', 'page')

  await user.click(screen.getByRole('button', { name: 'Drinks' }))
  const trail = screen.getByRole('navigation', { name: 'Product categories' })
  const category = within(trail).getByText('Drinks')
  expect(category).toHaveAttribute('aria-current', 'page')
  expect(category).toHaveClass('border', 'px-2', 'md:px-2', 'text-sm')
  await user.click(screen.getByRole('button', { name: 'Sodas' }))
  expect(within(trail).queryByText('Sodas')).not.toBeInTheDocument()
  expect(within(trail).getByRole('button', { name: 'Drinks' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  expect(within(trail).getByRole('button', { name: 'Drinks' })).toHaveClass(
    'border',
    'px-2',
    'md:px-2',
    'text-sm',
  )
  expect(screen.getByRole('button', { name: 'Sodas' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(within(trail).getByRole('button', { name: 'Drinks' }))
  expect(screen.getByRole('button', { name: 'Add Coca-Cola' })).toBeVisible()

  await user.type(screen.getByLabelText('Search products'), 'cola')
  await user.click(within(trail).getByRole('button', { name: 'Categories' }))
  expect(within(trail).getByText('Categories')).toHaveAttribute('aria-current', 'page')
  expect(trail.parentElement).toHaveFocus()
  expect(screen.getByLabelText('Search products')).toHaveValue('')
  expect(screen.getByLabelText('Search products')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Add Coca-Cola' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Add Fanta' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Add Bread' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Food' }))
  expect(screen.getByRole('button', { name: 'Add Bread' })).toBeVisible()
})

test('switches staff in one click using visible bubbles and highlights who receives subsequent attribution', async () => {
  const add = vi.spyOn(orderingUseCases, 'addItem').mockResolvedValue(session)
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([session])
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  const staffGroup = screen.getByRole('group', { name: 'Staff members' })
  expect(screen.getByRole('complementary', { name: 'Table order' })).not.toContainElement(
    staffGroup,
  )
  const people = within(staffGroup)
  const alex = people.getByRole('button', { name: 'Alex Rivera (staff@example.test)' })
  const sam = people.getByRole('button', { name: 'Sam (another@example.test)' })
  expect(staffGroup).toHaveClass('p-1')
  expect(sam).toHaveClass('size-11')
  expect(alex).toHaveAttribute('aria-pressed', 'true')
  expect(sam).toHaveAttribute('aria-pressed', 'false')
  expect(sam).not.toHaveTextContent('Sam')
  const initials = within(sam).getByText('S')
  expect(initials).toHaveClass('size-8')
  expect(initials).toHaveStyle({ backgroundColor: '#000000' })
  await user.click(sam)
  expect(screen.queryByRole('dialog', { name: 'Who is taking orders?' })).not.toBeInTheDocument()
  expect(sam).toHaveAttribute('aria-pressed', 'true')
  expect(alex).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('complementary', { name: 'Table order' })).toHaveTextContent(
    'Taking orders as Sam',
  )
  expect(screen.getByLabelText('Zone')).toHaveTextContent('Main room')
  await user.click(screen.getByRole('button', { name: 'Drinks' }))
  await user.click(screen.getByRole('button', { name: 'Add Coca-Cola' }))
  await waitFor(() => expect(add).toHaveBeenCalledWith(1, expect.objectContaining({ staffId: 3 })))
})

test('locks at exactly one minute of inactivity, resets on interaction and discards a pending close confirmation', async () => {
  const close = vi.spyOn(orderingUseCases, 'closeTable')
  renderOrdering([session])
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.click(screen.getByRole('button', { name: 'Close table and generate invoice' }))
  vi.useFakeTimers()
  const orderPanel = screen.getByRole('complementary', { name: 'Table order' })
  fireEvent.pointerDown(orderPanel)
  act(() => vi.advanceTimersByTime(59_000))
  fireEvent.pointerMove(orderPanel)
  act(() => vi.advanceTimersByTime(59_999))
  expect(screen.getByRole('complementary', { name: 'Table order' })).toBeVisible()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByRole('dialog', { name: 'Who is taking orders?' })).toBeVisible()
  expect(screen.queryByRole('complementary', { name: 'Table order' })).not.toBeInTheDocument()
  expect(close).not.toHaveBeenCalled()
  vi.useRealTimers()
  await user.click(screen.getByRole('button', { name: 'Sam (another@example.test)' }))
  expect(screen.getByRole('button', { name: 'Sam (another@example.test)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(screen.queryByRole('button', { name: 'Confirm close' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Close table and generate invoice' })).toBeVisible()
})

test('blocks the first attempted mutation after a suspended idle timer', async () => {
  const add = vi.spyOn(orderingUseCases, 'addItem')
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.click(screen.getByRole('button', { name: 'Drinks' }))
  const now = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(now + 60_000)
  fireEvent.click(screen.getByRole('button', { name: 'Add Coca-Cola' }))
  expect(add).not.toHaveBeenCalled()
  expect(screen.getByRole('dialog', { name: 'Who is taking orders?' })).toBeVisible()
})
