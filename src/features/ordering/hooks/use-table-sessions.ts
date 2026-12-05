import { useQuery } from '@tanstack/react-query'

import type { TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { EndpointQueryOptions } from '@/hooks/endpoint-options'
import { queryKeys } from '@/lib/query-keys'

export function useTableSessions(options?: EndpointQueryOptions<TableSession[]>) {
  return useQuery({
    refetchInterval: 5000,
    ...options,
    queryKey: queryKeys.tableSessions,
    queryFn: ({ signal }) => orderingUseCases.listSessions(signal),
    retry: false,
  })
}
