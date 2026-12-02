// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import '@/test/setup-dom'
import { AppWrapper } from '@/test/utils'
import { listTables } from '@/lib/tables-api'
import { listZones } from '@/lib/zones-api'
import { loadZoneMap, saveZoneMap } from '@/lib/zone-maps-api'
import { ZoneMapPage } from '@/pages/zone-map'

vi.mock('@/components/auth/require-auth', () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: vi.fn() }))
vi.mock('@/lib/tables-api', async (original) => ({ ...await original<typeof import('@/lib/tables-api')>(), listTables: vi.fn() }))
vi.mock('@/lib/zones-api', async (original) => ({ ...await original<typeof import('@/lib/zones-api')>(), listZones: vi.fn() }))
vi.mock('@/lib/zone-maps-api', () => ({ loadZoneMap: vi.fn(), saveZoneMap: vi.fn() }))

beforeEach(() => {
  vi.mocked(listZones).mockResolvedValue([
    { id: 1, name: 'Dining room', isBase: true, hasOutside: true, tableNumbers: [1, 2] },
    { id: 2, name: 'Terrace', isBase: false, hasOutside: true, tableNumbers: [3] },
  ])
  vi.mocked(listTables).mockResolvedValue([1, 2, 3].map((number) => ({
    number, capacity: 4, isOutside: number === 2, isAccessible: number === 2,
  })))
  vi.mocked(loadZoneMap).mockReset().mockResolvedValue({ version: 0, items: [] })
  vi.mocked(saveZoneMap).mockReset().mockImplementation(async (_id, map) => ({ ...map, version: map.version + 1 }))
})

function mount() {
  return render(<AppWrapper><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><ZoneMapPage /></MemoryRouter>
  </QueryClientProvider></AppWrapper>)
}

test('places assigned numbered tables and fixtures, saves and previews selection without moving tables', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 2' }))
  expect(screen.queryByRole('button', { name: 'Place table 3' })).not.toBeInTheDocument()
  const map = within(screen.getByRole('region', { name: 'Zone map canvas' }))
  const table = map.getByRole('button', { name: 'Table 2, 4 seats, Outdoor, Accessible' })
  expect(within(table).getByText('2')).toBeVisible()
  expect(within(table).getByTitle('Outdoor')).toBeVisible()
  expect(within(table).getByTitle('Accessible')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Add bar' }))
  await user.click(screen.getByRole('button', { name: 'Add wall' }))
  await user.click(screen.getByRole('button', { name: 'Save map' }))
  await screen.findByText('Map saved.')
  expect(saveZoneMap).toHaveBeenCalledWith(1, {
    version: 0,
    items: expect.arrayContaining([
      expect.objectContaining({ kind: 'table', tableNumber: 2 }),
      expect.objectContaining({ kind: 'bar' }),
      expect.objectContaining({ kind: 'wall' }),
    ]),
  })
  await user.click(screen.getByRole('checkbox', { name: 'Preview table selection' }))
  const previewTable = within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole('button', { name: 'Table 2, 4 seats, Outdoor, Accessible' })
  await user.click(previewTable)
  expect(previewTable).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('Selected table 2')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Remove from map' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save map' })).toBeDisabled()
  await user.selectOptions(screen.getByLabelText('Zone'), '2')
  await screen.findByRole('button', { name: 'Place table 3' })
  expect(loadZoneMap).toHaveBeenLastCalledWith(2, expect.any(AbortSignal))
})

test('edits positions with keyboard and fields, rejects overlap, removes and discards changes', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  const x = screen.getByLabelText('X position')
  fireEvent.change(x, { target: { value: '200' } })
  const table = within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole('button', { name: 'Table 1, 4 seats' })
  table.focus()
  await user.keyboard('{ArrowRight}')
  expect(screen.getByLabelText('X position')).toHaveValue(210)
  await user.click(screen.getByRole('button', { name: 'Place table 2' }))
  fireEvent.change(screen.getByLabelText('X position'), { target: { value: '210' } })
  expect(screen.getByRole('alert')).toHaveTextContent('Tables must not overlap.')
  await user.click(screen.getByRole('button', { name: 'Remove from map' }))
  expect(screen.getByRole('button', { name: 'Place table 2' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Discard changes' }))
  expect(screen.getByRole('button', { name: 'Place table 1' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Save map' })).toBeDisabled()
})

test('retains the draft after a failed save and reloads explicitly', async () => {
  const user = userEvent.setup()
  vi.mocked(saveZoneMap).mockRejectedValue(new Error('Conflict'))
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  await user.click(screen.getByRole('button', { name: 'Save map' }))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not save the map.'))
  expect(within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole('button', { name: 'Table 1, 4 seats' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Discard changes' }))
  await user.click(screen.getByRole('button', { name: 'Reload map' }))
  await waitFor(() => expect(loadZoneMap).toHaveBeenCalledTimes(2))
})

test('tracks a drag without committing on every move and restores cancelled gestures', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  const table = within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole('button', { name: 'Table 1, 4 seats' })
  table.setPointerCapture = vi.fn()
  const pointer = { pointerId: 1, isPrimary: true, button: 0 }
  fireEvent.pointerDown(table, { ...pointer, clientX: 40, clientY: 40 })
  fireEvent.pointerMove(table, { ...pointer, clientX: 100, clientY: 80 })
  expect(table.style.transform).toBe('translate(60px, 40px)')
  expect(screen.getByLabelText('X position')).toHaveValue(20)
  fireEvent.pointerUp(table, pointer)
  expect(screen.getByLabelText('X position')).toHaveValue(80)
  expect(screen.getByLabelText('Y position')).toHaveValue(60)
  expect(table.style.transform).toBe('')
  fireEvent.pointerDown(table, { ...pointer, clientX: 100, clientY: 80 })
  fireEvent.pointerMove(table, { ...pointer, clientX: -500, clientY: -500 })
  fireEvent.pointerCancel(table, pointer)
  expect(table.style.transform).toBe('')
  expect(screen.getByLabelText('X position')).toHaveValue(80)
})
