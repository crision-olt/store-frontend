import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { onTestFinished } from 'vitest'

import '@/test/setup-dom'
import { listTables } from '@/lib/tables-api'
import { loadZoneMap, saveZoneMap } from '@/lib/zone-maps-api'
import { listZones } from '@/lib/zones-api'
import { ZoneMapPage } from '@/pages/zone-map'
import { AppWrapper } from '@/test/utils'

vi.mock('@/components/auth/require-auth', () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: vi.fn() }))
vi.mock('@/lib/tables-api', async original => ({
  ...(await original<typeof import('@/lib/tables-api')>()),
  listTables: vi.fn(),
}))
vi.mock('@/lib/zones-api', async original => ({
  ...(await original<typeof import('@/lib/zones-api')>()),
  listZones: vi.fn(),
}))
vi.mock('@/lib/zone-maps-api', () => ({ loadZoneMap: vi.fn(), saveZoneMap: vi.fn() }))

beforeEach(() => {
  vi.mocked(listZones).mockResolvedValue([
    { id: 1, name: 'Dining room', isBase: true, hasOutside: true, tableNumbers: [1, 2] },
    { id: 2, name: 'Terrace', isBase: false, hasOutside: true, tableNumbers: [3] },
  ])
  vi.mocked(listTables).mockResolvedValue(
    [1, 2, 3].map(number => ({
      number,
      capacity: 4,
      isOutside: number === 2,
      isAccessible: number === 2,
    })),
  )
  vi.mocked(loadZoneMap).mockReset().mockResolvedValue({ version: 0, items: [] })
  vi.mocked(saveZoneMap)
    .mockReset()
    .mockImplementation(async (_id, map) => ({ ...map, version: map.version + 1 }))
})

function mount() {
  return render(
    <AppWrapper>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MemoryRouter>
          <ZoneMapPage />
        </MemoryRouter>
      </QueryClientProvider>
    </AppWrapper>,
  )
}

async function zoomMap(factor: number) {
  const canvas = screen.getByRole('region', { name: 'Zone map canvas' })
  fireEvent.wheel(canvas, { ctrlKey: true, deltaY: -Math.log(factor) / 0.005 })
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /^(Enter|Exit) fullscreen$/ })).toBeEnabled(),
  )
}

test('hides zoom controls, percentages and help text while retaining gesture zoom', async () => {
  mount()
  await screen.findByRole('region', { name: 'Zone map canvas' })
  expect(screen.queryByRole('group', { name: 'Map zoom' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /zoom/i })).not.toBeInTheDocument()
  expect(screen.queryByText(/zoom|^\d+%$/i)).not.toBeInTheDocument()
  await zoomMap(1.5)
  expect(
    screen.getByRole('region', { name: 'Zone map canvas' }).firstElementChild?.firstElementChild,
  ).toHaveStyle({ transform: 'scale(1.5)' })
})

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
    [document, 'fullscreenElement', { get: () => (active ? request.mock.contexts.at(-1) : null) }],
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

test('requests native browser fullscreen and exits it with the map button', async () => {
  const browser = mockBrowserFullscreen()
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Enter fullscreen' }))
  expect(browser.request).toHaveBeenCalledOnce()
  const dialog = await screen.findByRole('dialog', { name: 'Zone map' })
  expect(document.fullscreenElement).toContainElement(dialog)
  expect(within(dialog).queryByRole('group', { name: 'Map zoom' })).not.toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Exit fullscreen' }))
  expect(browser.exit).toHaveBeenCalledOnce()
  expect(document.fullscreenElement).toBeNull()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

test('restores the editor when the browser leaves native fullscreen', async () => {
  const browser = mockBrowserFullscreen()
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Enter fullscreen' }))
  await screen.findByRole('dialog', { name: 'Zone map' })
  await browser.exit()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Enter fullscreen' })).toBeVisible()
})

test('reports denied native fullscreen while keeping window mode usable', async () => {
  const browser = mockBrowserFullscreen()
  browser.request.mockRejectedValueOnce(new Error('Permission denied'))
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Enter fullscreen' }))
  const dialog = await screen.findByRole('dialog', { name: 'Zone map' })
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Browser fullscreen is unavailable. The map is expanded within this window.',
  )
  await user.click(within(dialog).getByRole('button', { name: 'Exit fullscreen' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(browser.exit).not.toHaveBeenCalled()
})

test('reports failed fullscreen exit and lets the user retry', async () => {
  const browser = mockBrowserFullscreen()
  browser.exit.mockRejectedValueOnce(new Error('Exit denied'))
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Enter fullscreen' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Zone map' }))
  await user.click(dialog.getByRole('button', { name: 'Exit fullscreen' }))
  expect(await dialog.findByRole('alert')).toHaveTextContent(
    'Could not exit browser fullscreen. Try again or press Escape.',
  )
  expect(document.fullscreenElement).not.toBeNull()
  await user.click(dialog.getByRole('button', { name: 'Exit fullscreen' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(document.fullscreenElement).toBeNull()
})

test('places assigned numbered tables and fixtures, saves and previews selection without moving tables', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 2' }))
  expect(screen.getByRole('combobox', { name: 'Zone' })).toHaveTextContent('Dining room')
  expect(screen.getByRole('combobox', { name: 'Zone' })).toBeDisabled()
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
  const previewTable = within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole(
    'button',
    { name: 'Table 2, 4 seats, Outdoor, Accessible' },
  )
  await user.click(previewTable)
  expect(previewTable).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('Selected table 2')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Remove from map' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save map' })).toBeDisabled()
  screen.getByRole('combobox', { name: 'Zone' }).focus()
  await user.keyboard('{ArrowDown}')
  await user.click(await screen.findByRole('option', { name: 'Terrace' }))
  await screen.findByRole('button', { name: 'Place table 3' })
  expect(loadZoneMap).toHaveBeenLastCalledWith(2, expect.any(AbortSignal))
})

test('switches zones with the shared selector keyboard controls', async () => {
  const user = userEvent.setup()
  mount()
  const selector = await screen.findByRole('combobox', { name: 'Zone' })
  selector.focus()
  await user.keyboard('{ArrowDown}')
  const terrace = await screen.findByRole('option', { name: 'Terrace' })
  await user.keyboard('{End}')
  await waitFor(() => expect(terrace).toHaveFocus())
  await user.keyboard('{Enter}')
  await screen.findByRole('button', { name: 'Place table 3' })
  expect(selector).toHaveTextContent('Terrace')
  expect(selector).toHaveAttribute('aria-expanded', 'false')
})

test('enters and exits fullscreen while preserving map zoom, scroll and geometry', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  await zoomMap(1.25)
  const viewport = screen.getByRole('region', { name: 'Zone map canvas' })
  expect(viewport.parentElement).toContainElement(
    screen.getByRole('button', { name: 'Enter fullscreen' }),
  )
  viewport.scrollLeft = 320
  viewport.scrollTop = 240
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  const fullscreen = within(await screen.findByRole('dialog', { name: 'Zone map' }))
  expect(fullscreen.getByRole('alert')).toHaveTextContent(
    'Browser fullscreen is unavailable. The map is expanded within this window.',
  )
  const expandedViewport = fullscreen.getByRole('region', { name: 'Zone map canvas' })
  expect(expandedViewport.scrollLeft).toBe(320)
  expect(expandedViewport.scrollTop).toBe(240)
  expect(fullscreen.queryByRole('group', { name: 'Map zoom' })).not.toBeInTheDocument()
  expect(expandedViewport.parentElement).toContainElement(
    fullscreen.getByRole('button', { name: 'Exit fullscreen' }),
  )
  expect(fullscreen.getByRole('button', { name: 'Table 1, 4 seats' })).toBeVisible()
  fireEvent.wheel(expandedViewport, { ctrlKey: true, deltaY: -Math.log(1.2) / 0.005 })
  await waitFor(() =>
    expect(expandedViewport.querySelector('[style*="scale(1.5)"]')).not.toBeNull(),
  )
  await waitFor(() =>
    expect(fullscreen.getByRole('button', { name: 'Exit fullscreen' })).toBeEnabled(),
  )
  await user.click(fullscreen.getByRole('button', { name: 'Exit fullscreen' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(
    screen.getByRole('region', { name: 'Zone map canvas' }).firstElementChild?.firstElementChild,
  ).toHaveStyle({ transform: 'scale(1.5)' })
  expect(screen.getByLabelText('X position')).toHaveValue(20)
  expect(screen.getByLabelText('Y position')).toHaveValue(20)
  expect(saveZoneMap).not.toHaveBeenCalled()
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Enter fullscreen' })).toHaveFocus(),
  )
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  await screen.findByRole('dialog', { name: 'Zone map' })
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(
    screen.getByRole('region', { name: 'Zone map canvas' }).firstElementChild?.firstElementChild,
  ).toHaveStyle({ transform: 'scale(1.5)' })
})

test('selects tables in fullscreen preview without editing or saving the map', async () => {
  vi.mocked(loadZoneMap).mockResolvedValue({
    version: 1,
    items: [{ id: 'table-1', kind: 'table', tableNumber: 1, x: 20, y: 20, width: 104, height: 88 }],
  })
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('checkbox', { name: 'Preview table selection' }))
  await user.click(screen.getByRole('button', { name: 'Enter fullscreen' }))
  const fullscreen = within(await screen.findByRole('dialog', { name: 'Zone map' }))
  const table = fullscreen.getByRole('button', { name: 'Table 1, 4 seats' })
  await user.click(table)
  expect(table).toHaveAttribute('aria-pressed', 'true')
  expect(fullscreen.queryByRole('button', { name: /Resize/ })).not.toBeInTheDocument()
  await user.click(fullscreen.getByRole('button', { name: 'Exit fullscreen' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Table 1, 4 seats' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(screen.getByRole('button', { name: 'Save map' })).toBeDisabled()
  expect(saveZoneMap).not.toHaveBeenCalled()
})

test('edits positions with keyboard and fields, rejects overlap, removes and discards changes', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  const x = screen.getByLabelText('X position')
  fireEvent.change(x, { target: { value: '200' } })
  const table = within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole(
    'button',
    { name: 'Table 1, 4 seats' },
  )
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
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save the map.'),
  )
  expect(
    within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole('button', {
      name: 'Table 1, 4 seats',
    }),
  ).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Discard changes' }))
  await user.click(screen.getByRole('button', { name: 'Reload map' }))
  await waitFor(() => expect(loadZoneMap).toHaveBeenCalledTimes(2))
})

test('tracks a drag without committing on every move and restores cancelled gestures', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  const table = within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole(
    'button',
    { name: 'Table 1, 4 seats' },
  )
  table.setPointerCapture = vi.fn()
  const pointer = { pointerId: 1, isPrimary: true, button: 0 }
  fireEvent.pointerDown(table, { ...pointer, clientX: 40, clientY: 40 })
  fireEvent.pointerMove(table, { ...pointer, clientX: 100, clientY: 80 })
  expect(table.parentElement?.style.transform).toBe('translate(60px, 40px)')
  expect(screen.getByLabelText('X position')).toHaveValue(20)
  fireEvent.pointerUp(table, pointer)
  expect(screen.getByLabelText('X position')).toHaveValue(80)
  expect(screen.getByLabelText('Y position')).toHaveValue(60)
  expect(table.parentElement?.style.transform).toBe('')
  fireEvent.pointerDown(table, { ...pointer, clientX: 100, clientY: 80 })
  fireEvent.pointerMove(table, { ...pointer, clientX: -500, clientY: -500 })
  fireEvent.pointerCancel(table, pointer)
  expect(table.parentElement?.style.transform).toBe('')
  expect(screen.getByLabelText('X position')).toHaveValue(80)
})

test('types exact dimensions before committing and saves table, bar and wall sizes', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  for (const [label, value] of [
    ['Width', '150'],
    ['Height', '120'],
  ]) {
    const input = screen.getByLabelText(label)
    await user.clear(input)
    await user.type(input, value)
    await user.tab()
    expect(screen.getByLabelText(label)).toHaveValue(Number(value))
  }
  await user.click(screen.getByRole('button', { name: 'Add bar' }))
  await user.clear(screen.getByLabelText('Width'))
  await user.type(screen.getByLabelText('Width'), '250')
  await user.tab()
  await user.click(screen.getByRole('button', { name: 'Add wall' }))
  await user.clear(screen.getByLabelText('Height'))
  await user.type(screen.getByLabelText('Height'), '24')
  await user.click(screen.getByRole('button', { name: 'Save map' }))
  await screen.findByText('Map saved.')
  expect(saveZoneMap).toHaveBeenCalledWith(1, {
    version: 0,
    items: expect.arrayContaining([
      expect.objectContaining({ kind: 'table', width: 150, height: 120 }),
      expect.objectContaining({ kind: 'bar', width: 250 }),
      expect.objectContaining({ kind: 'wall', height: 24 }),
    ]),
  })
})

test('resizes on the map, clamps at its edges without moving, and cancels cleanly', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  const handle = screen.getByRole('button', { name: 'Resize Table 1, 4 seats' })
  handle.setPointerCapture = vi.fn()
  const pointer = { pointerId: 1, isPrimary: true, button: 0 }
  fireEvent.pointerDown(handle, { ...pointer, clientX: 124, clientY: 108 })
  fireEvent.pointerMove(handle, { ...pointer, clientX: 170, clientY: 140 })
  expect(handle.parentElement?.style.width).toBe('150px')
  expect(handle.parentElement?.style.height).toBe('120px')
  expect(screen.getByLabelText('Width')).toHaveValue(104)
  expect(screen.getByLabelText('Height')).toHaveValue(88)
  fireEvent.pointerUp(handle, pointer)
  expect(screen.getByLabelText('Width')).toHaveValue(150)
  expect(screen.getByLabelText('Height')).toHaveValue(120)
  expect(screen.getByLabelText('X position')).toHaveValue(20)
  fireEvent.pointerDown(handle, { ...pointer, clientX: 170, clientY: 140 })
  fireEvent.pointerMove(handle, { ...pointer, clientX: 4000, clientY: 4000 })
  fireEvent.pointerUp(handle, pointer)
  expect(screen.getByLabelText('Width')).toHaveValue(1980)
  expect(screen.getByLabelText('Height')).toHaveValue(1380)
  expect(screen.getByLabelText('X position')).toHaveValue(20)
  expect(screen.getByLabelText('Y position')).toHaveValue(20)
  fireEvent.pointerDown(handle, { ...pointer, clientX: 1000, clientY: 700 })
  fireEvent.pointerMove(handle, { ...pointer, clientX: -500, clientY: -500 })
  fireEvent.pointerCancel(handle, pointer)
  expect(screen.getByLabelText('Width')).toHaveValue(1980)
  expect(handle.parentElement?.style.width).toBe('1980px')
  handle.focus()
  await user.keyboard('{Shift>}{ArrowLeft}{ArrowUp}{/Shift}')
  expect(screen.getByLabelText('Width')).toHaveValue(1979)
  expect(screen.getByLabelText('Height')).toHaveValue(1379)
  await user.click(screen.getByRole('checkbox', { name: 'Preview table selection' }))
  expect(screen.queryByRole('button', { name: /Resize/ })).not.toBeInTheDocument()
})

test('rejects invalid typed sizes and overlapping resizes without losing the existing size', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  await user.clear(screen.getByLabelText('Width'))
  await user.type(screen.getByLabelText('Width'), '20')
  await user.tab()
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Enter a whole-number size between 72 and 1980.',
  )
  expect(screen.getByLabelText('Width')).toHaveValue(104)
  await user.click(screen.getByRole('button', { name: 'Place table 2' }))
  const table = within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole(
    'button',
    { name: 'Table 1, 4 seats' },
  )
  table.setPointerCapture = vi.fn()
  await user.click(table)
  const handle = screen.getByRole('button', { name: 'Resize Table 1, 4 seats' })
  handle.setPointerCapture = vi.fn()
  const pointer = { pointerId: 1, isPrimary: true, button: 0 }
  fireEvent.pointerDown(handle, { ...pointer, clientX: 124, clientY: 108 })
  fireEvent.pointerMove(handle, { ...pointer, clientX: 200, clientY: 108 })
  fireEvent.pointerUp(handle, pointer)
  expect(screen.getByRole('alert')).toHaveTextContent('Tables must not overlap.')
  expect(screen.getByLabelText('Width')).toHaveValue(104)
  expect(handle.parentElement?.style.width).toBe('104px')
})

test('places all 50 assigned tables alongside a large bar without shrinking them', async () => {
  const user = userEvent.setup()
  const tables = Array.from({ length: 50 }, (_, index) => ({
    number: index + 1,
    capacity: 4 as const,
    isOutside: false,
    isAccessible: false,
  }))
  vi.mocked(listTables).mockResolvedValue(tables)
  vi.mocked(listZones).mockResolvedValue([
    {
      id: 1,
      name: 'Dining room',
      isBase: true,
      hasOutside: false,
      tableNumbers: tables.map(table => table.number),
    },
  ])
  vi.mocked(loadZoneMap).mockResolvedValue({
    version: 1,
    items: [{ id: 'bar', kind: 'bar', x: 20, y: 20, width: 950, height: 600 }],
  })
  mount()
  for (const table of tables) {
    await user.click(await screen.findByRole('button', { name: `Place table ${table.number}` }))
  }
  expect(screen.getByText('All tables placed.')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Save map' }))
  await screen.findByText('Map saved.')
  const saved = vi.mocked(saveZoneMap).mock.calls[0][1]
  const placed = saved.items.filter(item => item.kind === 'table')
  expect(placed).toHaveLength(50)
  expect(placed.every(item => item.width === 104 && item.height === 88)).toBe(true)
  expect(placed.every(item => item.x + item.width <= 2000 && item.y + item.height <= 1400)).toBe(
    true,
  )
  await zoomMap(0.75)
  expect(screen.getByRole('button', { name: 'Save map' })).toBeDisabled()
  expect(saveZoneMap).toHaveBeenCalledTimes(1)
})

test('zooms without changing saved geometry and keeps drag and resize coordinates correct', async () => {
  const user = userEvent.setup()
  mount()
  await user.click(await screen.findByRole('button', { name: 'Place table 1' }))
  await zoomMap(0.75)
  const table = within(screen.getByRole('region', { name: 'Zone map canvas' })).getByRole(
    'button',
    { name: 'Table 1, 4 seats' },
  )
  table.setPointerCapture = vi.fn()
  const pointer = { pointerId: 1, isPrimary: true, button: 0 }
  fireEvent.pointerDown(table, { ...pointer, clientX: 100, clientY: 100 })
  fireEvent.pointerMove(table, { ...pointer, clientX: 175, clientY: 130 })
  fireEvent.pointerUp(table, pointer)
  expect(screen.getByLabelText('X position')).toHaveValue(120)
  expect(screen.getByLabelText('Y position')).toHaveValue(60)
  const handle = screen.getByRole('button', { name: 'Resize Table 1, 4 seats' })
  handle.setPointerCapture = vi.fn()
  fireEvent.pointerDown(handle, { ...pointer, clientX: 175, clientY: 130 })
  fireEvent.pointerMove(handle, { ...pointer, clientX: 250, clientY: 160 })
  fireEvent.pointerUp(handle, pointer)
  expect(screen.getByLabelText('Width')).toHaveValue(204)
  expect(screen.getByLabelText('Height')).toHaveValue(128)
  await user.click(screen.getByRole('checkbox', { name: 'Preview table selection' }))
  expect(
    screen.getByRole('region', { name: 'Zone map canvas' }).firstElementChild?.firstElementChild,
  ).toHaveStyle({ transform: 'scale(0.75)' })
  await zoomMap(1 / 0.75)
  expect(
    screen.getByRole('region', { name: 'Zone map canvas' }).firstElementChild?.firstElementChild,
  ).toHaveStyle({ transform: 'scale(1)' })
})

test('configures zone map size, preserves positions, rejects clipping and saves dimensions', async () => {
  const user = userEvent.setup()
  vi.mocked(loadZoneMap).mockResolvedValueOnce({
    version: 1,
    width: 2400,
    height: 1800,
    items: [
      { id: 'table-1', kind: 'table', tableNumber: 1, x: 2100, y: 1500, width: 104, height: 88 },
    ],
  })

  mount()
  const width = await screen.findByLabelText('Map width')
  expect(width).toHaveValue(2400)
  await user.clear(width)
  await user.type(width, '2000')
  await user.tab()
  expect(screen.getByRole('alert')).toHaveTextContent('2204')
  expect(screen.getByLabelText('Map width')).toHaveValue(2400)
  await user.clear(screen.getByLabelText('Map width'))
  await user.type(screen.getByLabelText('Map width'), '3000')
  await user.tab()
  await user.clear(screen.getByLabelText('Map height'))
  await user.type(screen.getByLabelText('Map height'), '2000')
  await user.tab()
  screen.getByRole('button', { name: 'Table 1, 4 seats' }).setPointerCapture = vi.fn()
  await user.click(screen.getByRole('button', { name: 'Table 1, 4 seats' }))
  expect(screen.getByLabelText('X position')).toHaveValue(2100)
  await user.keyboard('{ArrowRight}')
  expect(screen.getByLabelText('X position')).toHaveValue(2110)
  await user.keyboard('{ArrowLeft}')
  await user.click(screen.getByRole('button', { name: 'Save map' }))
  await screen.findByText('Map saved.')
  expect(saveZoneMap).toHaveBeenCalledWith(1, {
    version: 1,
    width: 3000,
    height: 2000,
    items: [expect.objectContaining({ x: 2100, y: 1500, width: 104, height: 88 })],
  })
  screen.getByRole('combobox', { name: 'Zone' }).focus()
  await user.keyboard('{ArrowDown}')
  await user.click(await screen.findByRole('option', { name: 'Terrace' }))
  expect(await screen.findByLabelText('Map width')).toHaveValue(2000)
})

test('pinches only the map, cancels an in-progress edit and commits camera state only on release', async () => {
  vi.mocked(loadZoneMap).mockResolvedValue({
    version: 1,
    items: [{ id: 't1', kind: 'table', tableNumber: 1, x: 20, y: 20, width: 104, height: 88 }],
  })
  mount()
  const table = await screen.findByRole('button', { name: 'Table 1, 4 seats' })
  const canvas = screen.getByRole('region', { name: 'Zone map canvas' })
  table.setPointerCapture = vi.fn()
  canvas.setPointerCapture = vi.fn()
  const first = { pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0 }
  const second = { pointerType: 'touch', pointerId: 2, isPrimary: false, button: 0 }
  fireEvent.pointerDown(table, { ...first, clientX: 40, clientY: 40 })
  fireEvent.pointerMove(table, { ...first, clientX: 100, clientY: 80 })
  expect(table.parentElement?.style.transform).toBe('translate(60px, 40px)')
  fireEvent.pointerDown(canvas, { ...second, clientX: 140, clientY: 80 })
  expect(table.parentElement?.style.transform).toBe('')
  fireEvent.pointerMove(canvas, { ...second, clientX: 180, clientY: 80 })
  expect(canvas.firstElementChild?.firstElementChild).toHaveStyle({ transform: 'scale(1.5)' })
  expect(table.style.minWidth).toBe('44px')
  fireEvent.pointerUp(canvas, second)
  fireEvent.pointerUp(table, first)
  expect(table.style.minWidth).toBe('30px')
  expect(screen.getByLabelText('X position')).toHaveValue(20)
  expect(screen.getByRole('button', { name: 'Save map' })).toBeDisabled()
})

test('pans over preview tables without selecting and confines trackpad zoom to the map', async () => {
  const user = userEvent.setup()
  vi.mocked(loadZoneMap).mockResolvedValue({
    version: 1,
    items: [{ id: 't1', kind: 'table', tableNumber: 1, x: 20, y: 20, width: 104, height: 88 }],
  })
  mount()
  await user.click(await screen.findByRole('checkbox', { name: 'Preview table selection' }))
  const canvas = screen.getByRole('region', { name: 'Zone map canvas' })
  canvas.setPointerCapture = vi.fn()
  const table = within(canvas).getByRole('button', { name: 'Table 1, 4 seats' })
  const pointer = { pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0 }
  fireEvent.pointerDown(table, { ...pointer, clientX: 200, clientY: 200 })
  fireEvent.pointerMove(table, { ...pointer, clientX: 120, clientY: 160 })
  expect(canvas.scrollLeft).toBe(80)
  expect(canvas.scrollTop).toBe(40)
  fireEvent.pointerUp(table, pointer)
  fireEvent.click(table)
  expect(table).toHaveAttribute('aria-pressed', 'false')
  await user.click(table)
  expect(table).toHaveAttribute('aria-pressed', 'true')
  const wheel = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    ctrlKey: true,
    deltaY: -120,
  })
  canvas.dispatchEvent(wheel)
  expect(wheel.defaultPrevented).toBe(true)
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Enter fullscreen' })).toBeEnabled(),
  )
  expect(canvas.firstElementChild?.firstElementChild).toHaveStyle({ transform: 'scale(1.5)' })
  expect(screen.getByRole('button', { name: 'Save map' })).toBeDisabled()
  const outside = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    ctrlKey: true,
    deltaY: -120,
  })
  document.body.dispatchEvent(outside)
  expect(outside.defaultPrevented).toBe(false)
})
