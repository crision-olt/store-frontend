// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { StaffPendingRequestInbox } from '@/components/ordering/staff-pending-request-inbox'
import { VisitCodeControl } from '@/components/ordering/visit-code-control'
import { customerApi } from '@/features/customer/customer-api'
import type { TableSession } from '@/features/ordering/domain/ordering'
import { AppWrapper } from '@/test/utils'

const session: TableSession = {
  id: 1,
  tableNumber: 1,
  tableName: 'Table 1',
  openedAt: '2026-01-01T00:00:00Z',
  paidAt: null,
  closedAt: null,
  version: 1,
  state: 'open',
  equalParts: null,
  equalPartsPaid: 0,
  equalTotalCents: null,
  equalPartsRemaining: null,
  items: [],
  payments: [],
  totalCents: 0,
  paidCents: 0,
  balanceCents: 0,
}

function renderControl(element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <AppWrapper>
      <QueryClientProvider client={client}>{element}</QueryClientProvider>
    </AppWrapper>,
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('customer order controls', () => {
  it('lets staff reset the PIN without displaying it and renders the permanent table QR', async () => {
    const reset = vi.spyOn(customerApi, 'resetVisit').mockResolvedValue({ reset: true })
    renderControl(
      <VisitCodeControl
        number={1}
        staffId={2}
        session={session}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Reset table PIN' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm reset' }))
    await waitFor(() => expect(reset).toHaveBeenCalledWith(1, 2))
    expect(
      await screen.findByText('PIN reset. The next customer can choose a new PIN.'),
    ).toBeTruthy()
    fireEvent.click(screen.getByText('Show permanent table QR'))
    expect(screen.getByTitle('Customer menu QR for table 1')).toBeTruthy()
  })

  it('lets staff approve a pending request', async () => {
    vi.spyOn(customerApi, 'pending').mockResolvedValue([
      {
        id: 3,
        tableNumber: 1,
        productId: 1,
        name: 'Cola',
        nameEs: null,
        unitPriceCents: 334,
        quantity: 2,
        status: 'pending',
        createdAt: '2026-01-01T00:00:00Z',
      },
    ])
    const decide = vi.spyOn(customerApi, 'decide').mockResolvedValue(session)
    renderControl(<StaffPendingRequestInbox staffId={2} />)
    fireEvent.click(await screen.findByText('Customer requests (1)'))
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(decide).toHaveBeenCalledWith(1, 3, 2, 'approve'))
  })

  it('lets staff block and unblock a customer even when no requests are pending', async () => {
    vi.spyOn(customerApi, 'pending').mockResolvedValue([])
    vi.spyOn(customerApi, 'customers').mockResolvedValue([
      { id: 1, email: 'guest@example.test', blocked: true },
    ])
    const change = vi
      .spyOn(customerApi, 'setCustomerBlocked')
      .mockResolvedValue({ id: 1, email: 'guest@example.test', blocked: false })
    renderControl(<StaffPendingRequestInbox staffId={2} />)
    fireEvent.click(await screen.findByText('Customer requests (0)'))
    fireEvent.click(screen.getByText('Manage customers'))
    fireEvent.click(await screen.findByRole('button', { name: 'Unblock guest@example.test' }))
    await waitFor(() => expect(change).toHaveBeenCalledWith(1, false))
  })
})
