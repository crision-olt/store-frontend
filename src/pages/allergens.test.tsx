import { i18n } from '@lingui/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'

import '@/test/setup-dom'
import { queryKeys } from '@/lib/query-keys'
import { AllergensPage } from '@/pages/allergens'
import { CatalogFactory } from '@/test/factory/catalog'
import { setupMswServer } from '@/test/msw/server'
import { AppWrapper } from '@/test/utils'

vi.mock('@/components/auth/require-auth', () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: vi.fn() }))

const baseUrl = 'https://api.example.test'
const server = setupMswServer()

afterEach(() => {
  vi.unstubAllEnvs()
  i18n.loadAndActivate({ locale: 'en', messages: {} })
})

test('shows skeleton allergen rows while the catalog is loading', async () => {
  vi.stubEnv('VITE_AUTH_SERVICE_URL', baseUrl)
  server.use(http.get(`${baseUrl}/allergens`, () => delay('infinite')))
  render(
    <AppWrapper>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/allergens']}>
          <AllergensPage />
        </MemoryRouter>
      </QueryClientProvider>
    </AppWrapper>,
  )

  const status = await screen.findByRole('status')
  expect(status).toHaveAttribute('aria-busy', 'true')
  expect(status.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
})

test('retries a failed request and displays allergen names in the selected language', async () => {
  vi.stubEnv('VITE_AUTH_SERVICE_URL', baseUrl)
  const allergen = CatalogFactory.createAllergen({
    name: 'Cereals containing gluten',
    nameEs: 'Cereales que contienen gluten',
  })
  const listAllergensCalls = vi.fn()
  server.use(
    http.get(`${baseUrl}/allergens`, () => {
      listAllergensCalls()
      if (listAllergensCalls.mock.calls.length === 1) {
        return new HttpResponse(null, { status: 500 })
      }
      return HttpResponse.json([allergen])
    }),
  )
  const client = new QueryClient()
  render(
    <AppWrapper>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/allergens']}>
          <AllergensPage />
        </MemoryRouter>
      </QueryClientProvider>
    </AppWrapper>,
  )

  await screen.findByText('Could not load allergens.')
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect((await screen.findByRole('listitem')).textContent).toContain(allergen.name)
  expect(listAllergensCalls).toHaveBeenCalledTimes(2)
  expect(
    client
      .getQueryCache()
      .getAll()
      .map(({ queryKey }) => queryKey),
  ).toContainEqual(queryKeys.allergens)
  act(() => i18n.loadAndActivate({ locale: 'es', messages: {} }))
  expect(screen.getByRole('listitem').textContent).toContain(allergen.nameEs)
})
