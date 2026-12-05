import {
  createOrderingApi,
  OrderingApiError,
} from '@/features/ordering/infrastructure/ordering-api-adapter'

const orderingApiRepository = createOrderingApi('https://store.example.test')

afterEach(() => vi.unstubAllGlobals())

test('validates raw snapshot responses and sends credentialed versioned mutations', async () => {
  const saved = {
    id: 1,
    tableNumber: 1,
    tableName: 'Table 1',
    version: 1,
    openedAt: '2026-12-02T12:00:00.000Z',
    paidAt: null,
    closedAt: null,
    state: 'open',
    equalParts: null,
    equalPartsPaid: 0,
    equalTotalCents: null,
    equalPartsRemaining: null,
    items: [
      {
        id: 1,
        sessionId: 1,
        productId: 5,
        name: 'Original name',
        nameEs: 'Nombre original',
        unitPriceCents: 334,
        quantity: 1,
        paidQuantity: 0,
        staffId: 2,
        staffName: 'Original staff',
        authenticatedUserId: 1,
        addedAt: '2026-12-02T12:00:00.000Z',
      },
    ],
    payments: [],
    totalCents: 334,
    paidCents: 0,
    balanceCents: 334,
  }
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(saved)))
  vi.stubGlobal('fetch', fetcher)
  const input = { staffId: 2, sessionId: null, version: 0, productId: 5, quantity: 1 }
  expect(await orderingApiRepository.addItem(1, input)).toEqual(saved)
  expect(fetcher).toHaveBeenCalledWith(
    expect.stringContaining('/ordering/tables/1/items'),
    expect.objectContaining({
      credentials: 'include',
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
  const closed = { ...saved, state: 'closed', closedAt: saved.openedAt, version: 2 }
  fetcher.mockResolvedValue(new Response(JSON.stringify(closed)))
  const closeInput = { staffId: 2, sessionId: 1, version: 1 }
  expect(await orderingApiRepository.decreaseItem(1, 1, closeInput)).toEqual(closed)
  expect(fetcher).toHaveBeenLastCalledWith(
    expect.stringContaining('/ordering/tables/1/items/1/decrease'),
    expect.objectContaining({
      credentials: 'include',
      method: 'POST',
      body: JSON.stringify(closeInput),
    }),
  )
  fetcher.mockResolvedValue(new Response(JSON.stringify(closed)))
  expect(await orderingApiRepository.closeTable(1, closeInput)).toEqual(closed)
  expect(fetcher).toHaveBeenLastCalledWith(
    expect.stringContaining('/ordering/tables/1/close'),
    expect.objectContaining({
      credentials: 'include',
      method: 'POST',
      body: JSON.stringify(closeInput),
    }),
  )
  fetcher.mockResolvedValue(new Response(JSON.stringify([{ ...saved, balanceCents: -1 }])))
  await expect(orderingApiRepository.listSessions(new AbortController().signal)).rejects.toThrow()
})

test('surfaces stale order errors rather than treating rejected payments as success', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('{"error":"stale"}', { status: 409 })),
  )
  await expect(
    orderingApiRepository.recordPayment(1, {
      staffId: 2,
      sessionId: 1,
      version: 1,
      mode: 'full',
      method: 'card',
    }),
  ).rejects.toEqual(new OrderingApiError(409))
})
