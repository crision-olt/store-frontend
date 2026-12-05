// @vitest-environment jsdom
import '@/test/setup-dom'
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import { queryKeys } from '@/lib/query-keys'
import { InvoicesPage } from '@/pages/invoices'

vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: () => undefined }))

test('shows historical item/table names, prices, staff and opening/payment/closing times', async () => {
  i18n.loadAndActivate({ locale: 'en', messages: {} })
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  client.setQueryData(queryKeys.currentUser, {
    id: 1,
    email: 'login@example.test',
    created_at: '2026-12-02',
  })
  client.setQueryData(queryKeys.invoiceList(), [
    {
      id: 3,
      tableNumber: 9,
      tableName: 'Original table 9',
      version: 4,
      state: 'closed',
      openedAt: '2026-12-02T12:00:00Z',
      paidAt: '2026-12-02T13:00:00Z',
      closedAt: '2026-12-02T13:01:00Z',
      totalCents: 668,
      paidCents: 668,
      balanceCents: 0,
      items: [
        {
          id: 5,
          name: 'Original Coca-Cola',
          nameEs: 'Refresco original',
          quantity: 2,
          unitPriceCents: 334,
          addedAt: '2026-12-02T12:01:00Z',
          staffName: 'Original staff',
        },
      ],
      payments: [],
    },
  ])
  render(
    <I18nProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <InvoicesPage />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nProvider>,
  )
  await userEvent.click(screen.getByText('Invoice #3'))
  expect(screen.getByText('· Original table 9')).toBeVisible()
  expect(screen.getByText('2 × Original Coca-Cola')).toBeVisible()
  expect(screen.getByText(/Added by Original staff/)).toBeVisible()
  for (const label of ['Opened', 'Paid', 'Closed']) expect(screen.getByText(label)).toBeVisible()
  expect(screen.getAllByText('€6.68').length).toBeGreaterThan(0)
})
