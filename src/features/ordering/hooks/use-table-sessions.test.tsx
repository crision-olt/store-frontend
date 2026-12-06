// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'

import '@/test/setup-dom'
import type { TableSession } from '@/features/ordering/domain/ordering'
import { useTableSessions } from '@/features/ordering/hooks/use-table-sessions'
import { createOrderingApi } from '@/features/ordering/infrastructure/ordering-api-adapter'
import { orderingUseCases } from '@/features/ordering/ordering'
import { queryKeys } from '@/lib/query-keys'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('refreshes on ordering events and reconnects, and closes the stream on unmount', async () => {
  const listeners = new Map<string, () => void>()
  const close = vi.fn()
  const eventSource = vi.fn(function () {
    return {
      addEventListener: (name: string, handler: () => void) => listeners.set(name, handler),
      close,
    }
  })
  vi.stubGlobal('EventSource', eventSource)
  vi.spyOn(orderingUseCases, 'watchSessions').mockImplementation(
    createOrderingApi('https://store.example.test').watchSessions,
  )
  const list = vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([])
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { unmount } = renderHook(() => useTableSessions(), { wrapper })
  await waitFor(() => expect(list).toHaveBeenCalledTimes(1))
  expect(eventSource).toHaveBeenCalledWith(expect.stringContaining('/ordering/events'), {
    withCredentials: true,
  })
  await act(async () => listeners.get('open')?.())
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
  await act(async () => listeners.get('ordering-changed')?.())
  await waitFor(() => expect(list).toHaveBeenCalledTimes(3))
  vi.useFakeTimers()
  await act(async () => listeners.get('error')?.())
  expect(log).toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTimeAsync(5000))
  expect(list).toHaveBeenCalledTimes(4)
  await act(async () => listeners.get('open')?.())
  expect(list).toHaveBeenCalledTimes(5)
  await act(async () => vi.advanceTimersByTimeAsync(10000))
  expect(list).toHaveBeenCalledTimes(5)
  await act(async () => vi.advanceTimersByTimeAsync(19999))
  expect(list).toHaveBeenCalledTimes(5)
  await act(async () => vi.advanceTimersByTimeAsync(1))
  expect(list).toHaveBeenCalledTimes(6)
  unmount()
  expect(close).toHaveBeenCalledOnce()
  await act(async () => vi.advanceTimersByTimeAsync(30000))
  expect(list).toHaveBeenCalledTimes(6)
  client.clear()
})

test('does not open a stream or poll for a disabled query', async () => {
  vi.useFakeTimers()
  const watch = vi.spyOn(orderingUseCases, 'watchSessions')
  const list = vi.spyOn(orderingUseCases, 'listSessions').mockResolvedValue([])
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { unmount } = renderHook(() => useTableSessions({ enabled: false }), { wrapper })
  expect(watch).not.toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTimeAsync(60000))
  expect(list).not.toHaveBeenCalled()
  unmount()
  client.clear()
})

test('discards an initial request started before the stream connected', async () => {
  let connect = () => {}
  vi.spyOn(orderingUseCases, 'watchSessions').mockImplementation((_change, onOpen) => {
    connect = onOpen
    return () => {}
  })
  let resolveFirst: (sessions: TableSession[]) => void = () => {}
  const first = new Promise<TableSession[]>(resolve => {
    resolveFirst = resolve
  })
  const list = vi
    .spyOn(orderingUseCases, 'listSessions')
    .mockReturnValueOnce(first)
    .mockResolvedValueOnce([])
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { unmount } = renderHook(() => useTableSessions(), { wrapper })
  await waitFor(() => expect(list).toHaveBeenCalledTimes(1))
  await act(async () => connect())
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
  await act(async () =>
    resolveFirst([
      {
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
      },
    ]),
  )
  expect(client.getQueryData(queryKeys.tableSessions)).toEqual([])
  unmount()
  client.clear()
})
