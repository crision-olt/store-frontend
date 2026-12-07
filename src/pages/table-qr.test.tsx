// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QRCodeSVG } from 'qrcode.react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import '@/test/setup-dom'
import App from '@/App'
import { queryKeys } from '@/lib/query-keys'
import { listTables } from '@/lib/tables-api'
import { AppWrapper } from '@/test/utils'

vi.mock('@/components/auth/require-auth', () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: vi.fn() }))
vi.mock('@/lib/tables-api', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/tables-api')>()),
  listTables: vi.fn(),
}))

const tables = [1, 7, 50].map(number => ({
  number,
  capacity: 2 as const,
  isOutside: false,
  isAccessible: false,
}))

function renderPage(client = new QueryClient()) {
  return render(
    <AppWrapper>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/table-qr']}>
          <Routes>
            <Route
              path="/login"
              element={<p>Sign in required</p>}
            />
            <Route
              path="*"
              element={<App />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </AppWrapper>,
  )
}

beforeEach(() => {
  vi.mocked(listTables).mockReset()
})

afterEach(() => vi.restoreAllMocks())

test('renders a permanent customer QR for every existing table and opens browser printing', async () => {
  vi.mocked(listTables).mockResolvedValue(tables)
  const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
  const user = userEvent.setup()
  renderPage()
  await screen.findByRole('heading', { name: 'Table QR codes' })
  for (const { number } of tables) {
    const url = new URL(`/customer/table/${number}`, window.location.origin).href
    const urlLink = await screen.findByRole('link', { name: url })
    expect(urlLink).toHaveAttribute('href', url)
    expect(urlLink).toHaveClass('table-qr-screen-only')
    const svg = screen.getByTitle(`Customer menu QR for table ${number}`).closest('svg')
    const reference = document.createElement('div')
    reference.innerHTML = renderToStaticMarkup(
      <QRCodeSVG
        value={url}
        marginSize={4}
        level="M"
      />,
    )
    expect(svg?.querySelectorAll('path')[1]?.getAttribute('d')).toEqual(
      reference.querySelectorAll('path')[1]?.getAttribute('d'),
    )
  }
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(tables.length)
  await user.click(screen.getByRole('button', { name: 'Print / Save as PDF' }))
  expect(print).toHaveBeenCalledOnce()
  await user.click(screen.getByRole('button', { name: 'Open navigation' }))
  expect(await screen.findByRole('link', { name: 'Table QR codes' })).toHaveAttribute(
    'href',
    '/table-qr',
  )
})

test('disables printing while loading and when no tables exist', async () => {
  let resolveTables!: (value: typeof tables) => void
  vi.mocked(listTables).mockReturnValue(
    new Promise(resolve => {
      resolveTables = resolve
    }),
  )
  renderPage()
  expect(await screen.findByRole('status')).toHaveTextContent('Loading tables')
  expect(screen.getByRole('button', { name: 'Print / Save as PDF' })).toBeDisabled()
  resolveTables([])
  expect(await screen.findByText('No tables configured yet.')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Print / Save as PDF' })).toBeDisabled()
})

test('does not print stale tables after a failed refresh and supports retrying', async () => {
  const client = new QueryClient()
  client.setQueryData(queryKeys.tables, tables)
  vi.mocked(listTables).mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValue([])
  const user = userEvent.setup()
  renderPage(client)
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load tables.')
  expect(screen.getByRole('button', { name: 'Print / Save as PDF' })).toBeDisabled()
  expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('No tables configured yet.')).toBeVisible()
})

test('redirects an expired staff session to sign-in', async () => {
  vi.mocked(listTables).mockRejectedValue(Object.assign(new Error('Unauthorized'), { status: 401 }))
  renderPage()
  await waitFor(() => expect(screen.getByText('Sign in required')).toBeVisible())
})
