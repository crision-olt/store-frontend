import { z } from 'zod'

import type { OrderingRepository } from '@/features/ordering/domain/ordering'
import { resolveServiceUrl } from '@/lib/http'
import { userProfileSchema } from '@/lib/user-profile-schema'
import { isNil } from '@/utils/is-nil'

const id = z.number().int().positive()
const cents = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
const attribution = {
  staffId: id,
  staffName: z.string(),
  authenticatedUserId: id,
}
const itemSchema = z.object({
  id,
  sessionId: id,
  productId: id,
  name: z.string(),
  nameEs: z.string().nullable(),
  unitPriceCents: cents,
  quantity: id,
  paidQuantity: z.number().int().nonnegative(),
  ...attribution,
  addedAt: z.iso.datetime({ offset: true }),
})
const paymentSchema = z.object({
  id,
  sessionId: id,
  mode: z.enum(['full', 'equal', 'items']),
  method: z.enum(['cash', 'card', 'other']),
  amountCents: cents,
  ...attribution,
  paidAt: z.iso.datetime({ offset: true }),
})
const sessionSchema = z.object({
  id,
  tableNumber: id,
  tableName: z.string(),
  version: id,
  openedAt: z.iso.datetime({ offset: true }),
  paidAt: z.iso.datetime({ offset: true }).nullable(),
  closedAt: z.iso.datetime({ offset: true }).nullable(),
  state: z.enum(['open', 'partially_paid', 'closed']),
  equalParts: id.nullable(),
  equalPartsPaid: z.number().int().nonnegative(),
  equalTotalCents: cents.nullable(),
  equalPartsRemaining: z.number().int().nonnegative().nullable(),
  items: z.array(itemSchema),
  payments: z.array(paymentSchema),
  totalCents: cents,
  paidCents: cents,
  balanceCents: cents,
})

export class OrderingApiError extends Error {
  readonly status: number
  constructor(status: number) {
    super(`Ordering request failed (${status})`)
    this.name = 'OrderingApiError'
    this.status = status
  }
}

export function createOrderingApi(serviceUrl: string): OrderingRepository {
  async function request(path: string, signal?: AbortSignal, body?: object): Promise<unknown> {
    const response = await fetch(resolveServiceUrl(serviceUrl, `/ordering${path}`), {
      credentials: 'include',
      ...(signal ? { signal } : {}),
      ...(body
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }
        : {}),
    })
    if (!response.ok) throw new OrderingApiError(response.status)
    return response.json()
  }

  return {
    async listStaff(signal) {
      return z
        .array(userProfileSchema.extend({ id, email: z.string() }))
        .parse(await request('/staff', signal))
    },
    async listSessions(signal) {
      return z.array(sessionSchema).parse(await request('/sessions', signal))
    },
    watchSessions(onChange, onOpen, onError) {
      const source = new EventSource(resolveServiceUrl(serviceUrl, '/ordering/events'), {
        withCredentials: true,
      })
      source.addEventListener('ordering-changed', onChange)
      source.addEventListener('open', onOpen)
      source.addEventListener('error', onError)
      source.addEventListener('blocked', () => source.close())
      return () => source.close()
    },
    async listInvoices(before, signal) {
      return z
        .array(sessionSchema)
        .parse(await request(`/invoices${isNil(before) ? '' : `?before=${before}`}`, signal))
    },
    async addItem(number, input) {
      return sessionSchema.parse(await request(`/tables/${number}/items`, undefined, input))
    },
    async decreaseItem(number, itemId, input) {
      return sessionSchema.parse(
        await request(`/tables/${number}/items/${itemId}/decrease`, undefined, input),
      )
    },
    async recordPayment(number, input) {
      return sessionSchema.parse(await request(`/tables/${number}/payments`, undefined, input))
    },
    async closeTable(number, input) {
      return sessionSchema.parse(await request(`/tables/${number}/close`, undefined, input))
    },
  }
}

export const orderingApiRepository = createOrderingApi(import.meta.env.VITE_AUTH_SERVICE_URL)
