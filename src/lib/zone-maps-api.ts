import { z } from 'zod'

import type { ZoneMap } from '@/features/restaurant/domain/restaurant'
import { MAX_MAP_SIZE, MIN_MAP_SIZE } from '@/features/restaurant/domain/zone-map'
import { resolveServiceUrl } from '@/lib/http'
import { ZonesApiError } from '@/lib/zones-api'
import { isNil } from '@/utils/is-nil'

const geometry = {
  id: z.string(),
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
}
const mapSchema = z
  .object({
    version: z.number().int().nonnegative(),
    width: z.number().int().min(MIN_MAP_SIZE).max(MAX_MAP_SIZE).optional(),
    height: z.number().int().min(MIN_MAP_SIZE).max(MAX_MAP_SIZE).optional(),
    items: z.array(
      z.discriminatedUnion('kind', [
        z.object({
          ...geometry,
          kind: z.literal('table'),
          tableNumber: z.number().int().min(1).max(50),
        }),
        z.object({ ...geometry, kind: z.literal('wall') }),
        z.object({ ...geometry, kind: z.literal('bar') }),
      ]),
    ),
  })
  .refine(map => isNil(map.width) === isNil(map.height), 'Map dimensions must be provided together')

async function request(id: number, options: RequestInit): Promise<ZoneMap> {
  const response = await fetch(
    resolveServiceUrl(import.meta.env.VITE_AUTH_SERVICE_URL, `/zones/${id}/map`),
    {
      ...options,
      credentials: 'include',
    },
  )
  if (!response.ok) throw new ZonesApiError(response.status)
  return mapSchema.parse(await response.json())
}

export function loadZoneMap(id: number, signal: AbortSignal) {
  return request(id, { signal })
}

export function saveZoneMap(id: number, input: ZoneMap) {
  return request(id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}
