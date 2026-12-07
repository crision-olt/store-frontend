// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import '@/test/setup-dom'
import App from '@/App'
import {
  CustomerApiError,
  customerApi,
  type CustomerReview,
} from '@/features/customer/customer-api'
import { AppWrapper } from '@/test/utils'

vi.mock('@/components/auth/require-auth', () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: vi.fn() }))

const reviews: CustomerReview[] = [
  {
    id: 1,
    tableNumber: 7,
    productId: null,
    productName: null,
    productNameEs: null,
    stars: 5,
    reason: 'Excellent service',
    updatedAt: '2026-12-06T12:00:00Z',
  },
  {
    id: 2,
    tableNumber: 7,
    productId: null,
    productName: null,
    productNameEs: null,
    stars: 3,
    reason: 'A longer wait today',
    updatedAt: '2026-12-06T11:00:00Z',
  },
  {
    id: 3,
    tableNumber: 7,
    productId: 4,
    productName: 'Coffee',
    productNameEs: 'Café',
    stars: 4,
    reason: 'Very good coffee',
    updatedAt: '2026-12-06T10:00:00Z',
  },
]

function renderPage() {
  return render(
    <AppWrapper>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/customer-reviews']}>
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
  vi.spyOn(customerApi, 'reviews').mockResolvedValue(reviews)
})
afterEach(() => vi.restoreAllMocks())

test('shows every restaurant and product review for the same table on the dedicated page', async () => {
  const user = userEvent.setup()
  renderPage()
  expect(await screen.findByRole('heading', { name: 'Customer reviews' })).toBeVisible()
  expect(await screen.findByText('Excellent service')).toBeVisible()
  expect(screen.getByText('A longer wait today')).toBeVisible()
  expect(screen.getByText('Very good coffee')).toBeVisible()
  expect(screen.getAllByText('Table 7')).toHaveLength(3)
  expect(screen.getAllByRole('heading', { name: 'Restaurant', level: 2 })).toHaveLength(2)
  expect(screen.getByRole('heading', { name: 'Coffee', level: 2 })).toBeVisible()
  expect(screen.getByText('5/5')).toBeVisible()
  expect(screen.getByText('3/5')).toBeVisible()
  expect(screen.getByText('4/5')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Open navigation' }))
  expect(await screen.findByRole('link', { name: 'Customer reviews' })).toHaveAttribute(
    'href',
    '/customer-reviews',
  )
})

test('shows loading and then an empty review list', async () => {
  let resolveReviews!: (value: CustomerReview[]) => void
  vi.mocked(customerApi.reviews).mockReturnValue(
    new Promise(resolve => {
      resolveReviews = resolve
    }),
  )
  renderPage()
  const status = await screen.findByRole('status')
  expect(status).toHaveTextContent('Loading reviews...')
  expect(status).toHaveAttribute('aria-busy', 'true')
  expect(status.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
  act(() => resolveReviews([]))
  expect(await screen.findByText('No reviews yet.')).toBeVisible()
})

test('reports a failed load and lets staff retry', async () => {
  vi.mocked(customerApi.reviews)
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValue(reviews)
  const user = userEvent.setup()
  renderPage()
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load customer reviews.')
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('Excellent service')).toBeVisible()
})

test('redirects an expired staff session to sign-in', async () => {
  vi.mocked(customerApi.reviews).mockRejectedValue(new CustomerApiError(401, 'Unauthorized'))
  renderPage()
  expect(await screen.findByText('Sign in required')).toBeVisible()
})
