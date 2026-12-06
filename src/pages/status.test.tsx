// @vitest-environment jsdom
import '@/test/setup-dom'
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import App from '@/App'
import { activateLocale } from '@/i18n'

vi.mock('@/lib/http', () => ({
  resolveServiceUrl: (_serviceUrl: string, path: string) => `https://store.example.test${path}`,
}))

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <I18nProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/status']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>,
  )
}

beforeEach(() => i18n.loadAndActivate({ locale: 'en', messages: {} }))
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem('locale')
})

test('shows service and individual dependency statuses', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ service: 'up', database: 'down', redis: 'not-configured' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  )
  renderPage()
  expect(await screen.findByText('Store service')).toBeInTheDocument()
  expect(
    within(screen.getByText('Store service').closest('li')!).getByText('Connected'),
  ).toBeInTheDocument()
  expect(
    within(screen.getByText('Database').closest('li')!).getByText('Unavailable'),
  ).toBeInTheDocument()
  expect(
    within(screen.getByText('Redis').closest('li')!).getByText('Not configured'),
  ).toBeInTheDocument()
})

test('shows the service as unavailable when the request fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ service: 'up', database: 'up', redis: 'down' }), {
          status: 200,
        }),
      ),
  )
  renderPage()
  expect(await screen.findByText('Store service is unavailable.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Check again' }))
  expect(await screen.findByText('Redis')).toBeInTheDocument()
  expect(
    within(screen.getByText('Redis').closest('li')!).getByText('Unavailable'),
  ).toBeInTheDocument()
})

test('displays the status page in Spanish', async () => {
  await activateLocale('es')
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ service: 'up', database: 'up', redis: 'not-configured' }), {
        status: 200,
      }),
    ),
  )
  renderPage()
  expect(await screen.findByText('Sin configurar')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Estado del servicio' })).toBeInTheDocument()
})
