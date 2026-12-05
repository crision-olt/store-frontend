import { useQuery } from '@tanstack/react-query'

import { listAllProductsUseCase } from '@/features/products/catalog'
import type { ProductsQuery } from '@/features/products/domain/catalog-types'
import type { EndpointQueryOptions } from '@/hooks/endpoint-options'
import { queryKeys } from '@/lib/query-keys'

import type { ProductListData } from './types'

export function useProducts(
  query: Omit<ProductsQuery, 'page' | 'pageSize'>,
  options?: EndpointQueryOptions<ProductListData>,
) {
  return useQuery({
    ...options,
    queryKey: queryKeys.productList(query),
    queryFn: ({ signal }) => listAllProductsUseCase(query, signal),
  })
}
