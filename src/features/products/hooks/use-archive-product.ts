import { useMutation, useQueryClient } from '@tanstack/react-query'

import { archiveProductUseCase } from '@/features/products/catalog'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys, queryKeys } from '@/lib/query-keys'

export function useArchiveProduct(
  productId: number,
  options?: EndpointMutationOptions<Awaited<ReturnType<typeof archiveProductUseCase>>>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: mutationKeys.archiveProduct,
    mutationFn: () => archiveProductUseCase(productId),
    onSuccess: async (...args) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.products })
      await options?.onSuccess?.(...args)
    },
  })
}
