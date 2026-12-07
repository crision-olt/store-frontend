import { z } from 'zod'

import type { OfferInput } from '@/features/offers/domain/offer'
import { resolveServiceUrl } from '@/lib/http'
import { isNil } from '@/utils/is-nil'

export type { Offer, OfferInput } from '@/features/offers/domain/offer'

const offerSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  nameEs: z.string().nullable(),
  kind: z.enum(['menu', 'promotion']),
  amount: z.number(),
  productIds: z.array(z.number().int().positive()),
  minimumDistinctProducts: z.number().int().positive().optional(),
})

export class OffersApiError extends Error {
  constructor(status: number) {
    super(`Offers request failed with HTTP ${status}`)
    this.status = status
  }

  readonly status: number
}

async function request(path: string, options: RequestInit) {
  const response = await fetch(resolveServiceUrl(import.meta.env.VITE_AUTH_SERVICE_URL, path), {
    ...options,
    credentials: 'include',
  })
  if (!response.ok) throw new OffersApiError(response.status)
  return response.json()
}

export async function listOffers(signal: AbortSignal) {
  return z.array(offerSchema).parse(await request('/offers', { signal }))
}

export async function saveOffer(input: OfferInput, id?: number) {
  return offerSchema.parse(
    await request(isNil(id) ? '/offers' : `/offers/${id}`, {
      method: isNil(id) ? 'POST' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}
