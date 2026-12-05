import { useMutation, useQueryClient } from '@tanstack/react-query'

import { updateProductUseCase } from '@/features/products/catalog'
import { createProductUseCase } from '@/features/products/create-product'
import type { ProductInput } from '@/features/products/domain/product'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import { isNil } from '@/utils/is-nil'

export function useSaveProduct(
  productId: number | undefined,
  options?: EndpointMutationOptions<Awaited<ReturnType<typeof createProductUseCase>>, ProductInput>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: isNil(productId) ? mutationKeys.createProduct : mutationKeys.updateProduct,
    mutationFn: (input: ProductInput) =>
      isNil(productId) ? createProductUseCase(input) : updateProductUseCase(productId, input),
    onSettled: async (...args) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.products })
      await options?.onSettled?.(...args)
    },
  })
}
