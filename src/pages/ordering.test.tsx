// @vitest-environment jsdom
import '@/test/setup-dom'
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { ZoneMap } from '@/features/restaurant/domain/restaurant'
import { restaurantUseCases } from '@/features/restaurant/restaurant'
import { queryKeys } from '@/lib/query-keys'
import { OrderingPage } from '@/pages/ordering'

vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: () => undefined }))
vi.mock('@/features/products/hooks', () => ({
  useProducts: () => ({
    data: [{ id: 8, name: 'Coca-Cola', nameEs: 'Refresco', price: 3.34 }],
    error: null, isError: false, refetch: vi.fn(),
  }),
}))

const item = {
  id: 7, sessionId: 5, productId: 8, name: 'Coca-Cola', nameEs: 'Refresco',
  unitPriceCents: 334, quantity: 3, paidQuantity: 0,
  staffId: 2, staffName: 'staff@example.test', authenticatedUserId: 1, addedAt: '2026-12-02T12:00:00.000Z',
}
const session: TableSession = {
  id: 5, tableNumber: 1, tableName: 'Table 1', openedAt: item.addedAt, paidAt: null, closedAt: null,
  version: 1, state: 'open', equalParts: null, equalPartsPaid: 0,
  equalTotalCents: null, equalPartsRemaining: null,
  items: [item], payments: [], totalCents: 1002, paidCents: 0, balanceCents: 1002,
}

function renderOrdering(sessions: TableSession[] = []) {
  i18n.loadAndActivate({ locale: 'en', messages: {} })
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
  client.setQueryData(queryKeys.currentUser, { id: 1, email: 'login@example.test', created_at: item.addedAt })
  client.setQueryData(queryKeys.orderingStaff, [{ id: 2, email: 'staff@example.test' }])
  client.setQueryData(queryKeys.tableSessions, sessions)
  client.setQueryData(queryKeys.zones, [
    { id: 1, name: 'Patio', isBase: false, hasOutside: true, tableNumbers: [2] },
    { id: 2, name: 'Main room', isBase: true, hasOutside: false, tableNumbers: [1] },
  ])
  client.setQueryData(queryKeys.tables, [
    { number: 1, capacity: 4, isOutside: false, isAccessible: false },
    { number: 2, capacity: 2, isOutside: true, isAccessible: false },
  ])
  for (const [zoneId, tableNumber] of [[1, 2], [2, 1]]) {
    client.setQueryData(queryKeys.zoneMap(zoneId), {
      version: 1, items: [{ id: `table-${tableNumber}`, kind: 'table', tableNumber, x: 30, y: 30, width: 120, height: 100 }],
    })
  }
  const rendered = render(<I18nProvider i18n={i18n}><QueryClientProvider client={client}>
    <MemoryRouter initialEntries={['/ordering']}><OrderingPage /></MemoryRouter>
  </QueryClientProvider></I18nProvider>)
  return { ...rendered, client }
}

async function selectStaff() {
  const user = userEvent.setup()
  await user.selectOptions(screen.getByLabelText('Staff member'), '2')
  await user.click(screen.getByRole('button', { name: 'Start service' }))
  return user
}

afterEach(() => vi.restoreAllMocks())

test('requires a new staff selection on each visit and starts on the primary zone', async () => {
  const rendered = renderOrdering()
  expect(screen.queryByRole('region', { name: 'Zone map canvas' })).not.toBeInTheDocument()
  const user = await selectStaff()
  expect(screen.getByLabelText('Zone')).toHaveValue('2')
  expect(screen.getByRole('button', { name: /Table 1/ })).toHaveAttribute('data-state', 'empty')
  await user.selectOptions(screen.getByLabelText('Zone'), '1')
  expect(screen.getByRole('button', { name: /Table 2/ })).toBeVisible()
  rendered.unmount()
  renderOrdering()
  expect(screen.getByRole('button', { name: 'Start service' })).toBeDisabled()
  expect(screen.queryByRole('region', { name: 'Zone map canvas' })).not.toBeInTheDocument()
})

test('adds products with selected staff, session version and preserves attribution in the sidebar', async () => {
  const add = vi.spyOn(orderingUseCases, 'addItem').mockResolvedValue(session)
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([session])
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.click(screen.getByRole('button', { name: /Add Coca-Cola/ }))
  await waitFor(() => expect(add).toHaveBeenCalledWith(1, {
    staffId: 2, productId: 8, quantity: 1, sessionId: null, version: 0,
  }))
  const panel = within(screen.getByRole('complementary', { name: 'Table order' }))
  expect(await panel.findByText(/Added by staff@example.test/)).toBeVisible()
  expect(panel.getByText('3 × Coca-Cola')).toBeVisible()
})

test('confirms an equal share before recording its payment method and amount', async () => {
  const pay = vi.spyOn(orderingUseCases, 'recordPayment').mockResolvedValue({
    ...session, version: 2, state: 'partially_paid', paidCents: 334, balanceCents: 668,
  })
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([session])
  renderOrdering([session])
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.selectOptions(screen.getByLabelText('Split payment'), 'equal')
  await user.clear(screen.getByLabelText('Number of people'))
  await user.type(screen.getByLabelText('Number of people'), '3')
  await user.selectOptions(screen.getByLabelText('Payment method'), 'cash')
  await user.click(screen.getByRole('button', { name: 'Review payment' }))
  expect(pay).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: /Confirm payment/ }))
  await waitFor(() => expect(pay).toHaveBeenCalledWith(1, {
    staffId: 2, sessionId: 5, version: 1, mode: 'equal', method: 'cash', people: 3,
  }))
})

test.each(['items', 'full'] as const)('records a %s payment and exposes the closed invoice', async (mode) => {
  const paid = { ...session, version: 2, state: 'closed' as const, closedAt: item.addedAt, paidAt: item.addedAt, paidCents: 1002, balanceCents: 0 }
  const pay = vi.spyOn(orderingUseCases, 'recordPayment').mockResolvedValue(paid)
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([])
  renderOrdering([session])
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  if (mode === 'items') {
    await user.selectOptions(screen.getByLabelText('Split payment'), 'items')
    const quantity = screen.getByRole('spinbutton')
    await user.clear(quantity)
    await user.type(quantity, '3')
  }
  await user.click(screen.getByRole('button', { name: 'Review payment' }))
  await user.click(screen.getByRole('button', { name: /Confirm payment/ }))
  await waitFor(() => expect(pay).toHaveBeenCalledWith(1, {
    staffId: 2, sessionId: 5, version: 1, mode, method: 'card',
    ...(mode === 'items' ? { items: [{ itemId: 7, quantity: 3 }] } : {}),
  }))
  expect(await screen.findByText(/Table 1 paid and closed/)).toBeVisible()
  expect(screen.getByRole('link', { name: 'View invoices' })).toHaveAttribute('href', '/invoices')
  expect(screen.getByRole('button', { name: /Table 1/ })).toHaveAttribute('data-state', 'empty')
})

test('keeps zone selection and the order sidebar available in the expanded canvas', async () => {
  renderOrdering()
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  const expanded = within(screen.getByRole('dialog', { name: 'Zone map' }))
  expect(expanded.getByLabelText('Zone')).toHaveValue('2')
  expect(expanded.getByRole('complementary', { name: 'Table order' })).toBeVisible()
  await user.selectOptions(expanded.getByLabelText('Zone'), '1')
  expect(expanded.getByRole('button', { name: /Table 2/ })).toBeVisible()
  expect(expanded.queryByRole('complementary', { name: 'Table order' })).not.toBeInTheDocument()
  await user.click(expanded.getByRole('button', { name: 'Exit fullscreen' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('keeps the expanded canvas mounted while another zone map loads', async () => {
  let finish: ((map: ZoneMap) => void) | undefined
  const load = vi.spyOn(restaurantUseCases, 'loadZoneMap').mockImplementation(() =>
    new Promise<ZoneMap>((resolve) => { finish = resolve }))
  const { client } = renderOrdering()
  client.removeQueries({ queryKey: queryKeys.zoneMap(1) })
  const user = await selectStaff()
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  await user.selectOptions(screen.getByLabelText('Zone'), '1')
  await waitFor(() => expect(load).toHaveBeenCalled())
  expect(screen.getByRole('dialog', { name: 'Zone map' })).toBeVisible()
  expect(screen.getByLabelText('Zone')).toHaveValue('1')
  finish?.({ version: 1, items: [
    { id: 'table-2', kind: 'table', tableNumber: 2, x: 30, y: 30, width: 120, height: 100 },
  ] })
  expect(await screen.findByRole('button', { name: /Table 2/ })).toBeVisible()
  expect(screen.getByRole('dialog', { name: 'Zone map' })).toBeVisible()
})

test('shows partial-payment status and keeps a stale-payment failure visible', async () => {
  vi.spyOn(orderingUseCases, 'recordPayment').mockRejectedValue(Object.assign(new Error('Conflict'), { status: 409 }))
  vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([session])
  renderOrdering([{ ...session, state: 'partially_paid' }])
  const user = await selectStaff()
  expect(screen.getByRole('button', { name: /Table 1/ })).toHaveAttribute('data-state', 'partially_paid')
  await user.click(screen.getByRole('button', { name: /Table 1/ }))
  await user.click(screen.getByRole('button', { name: 'Review payment' }))
  await user.click(screen.getByRole('button', { name: /Confirm payment/ }))
  expect(await screen.findByRole('alert')).toHaveTextContent('The table changed')
})
