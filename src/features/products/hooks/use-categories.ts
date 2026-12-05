import { useQuery } from '@tanstack/react-query'
import type { EndpointQueryOptions } from '@/hooks/endpoint-options'
import { listCategoriesUseCase } from '@/features/products/catalog'
import { queryKeys } from '@/lib/query-keys'

export function useCategories(options?: EndpointQueryOptions<Awaited<ReturnType<typeof listCategoriesUseCase>>>) {
  return useQuery({
    ...options,
    queryKey: queryKeys.categories,
    queryFn: listCategoriesUseCase,
  })
}
