import { useQuery } from '@tanstack/react-query'

import { listAllergensUseCase } from '@/features/allergens/list-allergens'
import type { EndpointQueryOptions } from '@/hooks/endpoint-options'
import { queryKeys } from '@/lib/query-keys'

export function useAllergens(
  options?: EndpointQueryOptions<Awaited<ReturnType<typeof listAllergensUseCase>>>,
) {
  return useQuery({
    ...options,
    queryKey: queryKeys.allergens,
    queryFn: ({ signal }) => listAllergensUseCase(signal),
  })
}
