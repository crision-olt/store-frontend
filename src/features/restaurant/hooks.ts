import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import type {
  RestaurantTable,
  TableInput,
  Zone,
  ZoneInput,
  ZoneMap,
} from '@/features/restaurant/domain/restaurant'
import { restaurantUseCases } from '@/features/restaurant/restaurant'
import type { EndpointMutationOptions, EndpointQueryOptions } from '@/hooks/endpoint-options'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import { isNil } from '@/utils/is-nil'

export function useTables(options?: EndpointQueryOptions<RestaurantTable[]>) {
  return useQuery({
    ...options,
    queryKey: queryKeys.tables,
    queryFn: ({ signal }) => restaurantUseCases.listTables(signal),
    retry: false,
  })
}

export function useZones(options?: EndpointQueryOptions<Zone[]>) {
  return useQuery({
    ...options,
    queryKey: queryKeys.zones,
    queryFn: ({ signal }) => restaurantUseCases.listZones(signal),
    retry: false,
  })
}

export function useZoneMap(id: number) {
  return useQuery({
    queryKey: queryKeys.zoneMap(id),
    queryFn: ({ signal }) => restaurantUseCases.loadZoneMap(id, signal),
    retry: false,
  })
}

export function useSaveZoneMap(id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationKey: mutationKeys.saveZoneMap,
    mutationFn: (input: ZoneMap) => restaurantUseCases.saveZoneMap(id, input),
    onSuccess: saved => client.setQueryData(queryKeys.zoneMap(id), saved),
  })
}
type ResizeTablesInput = { count: number; expectedCount: number }
type SaveTableInput = { number: number; input: TableInput }

export function useResizeTables(
  options?: EndpointMutationOptions<RestaurantTable[], ResizeTablesInput>,
) {
  const client = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: mutationKeys.resizeTables,
    mutationFn: ({ count, expectedCount }: ResizeTablesInput) =>
      restaurantUseCases.resizeTables(count, expectedCount),
    onSuccess: (...args) => {
      client.setQueryData(queryKeys.tables, args[0])
      void client.invalidateQueries({ queryKey: queryKeys.zones })
      return options?.onSuccess?.(...args)
    },
  })
}

export function useSaveTable(options?: EndpointMutationOptions<RestaurantTable, SaveTableInput>) {
  const client = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: mutationKeys.saveTable,
    mutationFn: ({ number, input }: SaveTableInput) => restaurantUseCases.saveTable(number, input),
    onSuccess: (...args) => {
      const updated = args[0]
      client.setQueryData<RestaurantTable[]>(queryKeys.tables, previous =>
        previous?.map(table => (table.number === updated.number ? updated : table)),
      )
      return options?.onSuccess?.(...args)
    },
  })
}

export function useSaveZone(
  id: number | undefined,
  options?: EndpointMutationOptions<Zone, ZoneInput>,
) {
  const client = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: isNil(id) ? mutationKeys.createZone : mutationKeys.updateZone,
    mutationFn: (input: ZoneInput) => restaurantUseCases.saveZone(id, input),
    onSuccess: async (...args) => {
      const saved = args[0]
      await client.cancelQueries({ queryKey: queryKeys.zones })
      client.setQueryData<Zone[]>(queryKeys.zones, (previous = []) => {
        const updated = previous.map(zone => {
          if (zone.id === saved.id) return saved
          return saved.isBase && zone.isBase ? { ...zone, isBase: false } : zone
        })
        return previous.some(zone => zone.id === saved.id) ? updated : [...updated, saved]
      })
      await options?.onSuccess?.(...args)
      void client.invalidateQueries({ queryKey: queryKeys.zones })
    },
    onError: async (...args) => {
      const error = args[0]
      if (hasHttpStatus(error, 409) || hasHttpStatus(error, 400)) {
        await Promise.all([
          client.refetchQueries({ queryKey: queryKeys.zones }),
          client.refetchQueries({ queryKey: queryKeys.tables }),
        ])
      }
      await options?.onError?.(...args)
    },
  })
}
