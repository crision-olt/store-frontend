import { useQuery } from '@tanstack/react-query'

import { listSubcategoriesUseCase } from '@/features/products/catalog'
import type { EndpointQueryOptions } from '@/hooks/endpoint-options'
import { queryKeys } from '@/lib/query-keys'
import { isNil } from '@/utils/is-nil'

export function useSubcategories(
  category?: string,
  options?: EndpointQueryOptions<Awaited<ReturnType<typeof listSubcategoriesUseCase>>>,
) {
  return useQuery({
    ...options,
    queryKey: isNil(category) ? queryKeys.subcategories : queryKeys.subcategoryList(category),
    queryFn: () => listSubcategoriesUseCase(category),
  })
}
