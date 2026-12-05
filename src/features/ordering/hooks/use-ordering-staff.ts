import { useQuery } from '@tanstack/react-query'

import type { StaffMember } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { EndpointQueryOptions } from '@/hooks/endpoint-options'
import { queryKeys } from '@/lib/query-keys'

export function useOrderingStaff(options?: EndpointQueryOptions<StaffMember[]>) {
  return useQuery({
    ...options,
    queryKey: queryKeys.orderingStaff,
    queryFn: ({ signal }) => orderingUseCases.listStaff(signal),
    retry: false,
  })
}
