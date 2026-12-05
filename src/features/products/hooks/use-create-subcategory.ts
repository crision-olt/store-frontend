import { useMutation, useQueryClient } from '@tanstack/react-query'

import { createSubcategoryUseCase } from '@/features/products/catalog'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys, queryKeys } from '@/lib/query-keys'

import type { SubcategoryInput } from './types'

export function useCreateSubcategory(
  options?: EndpointMutationOptions<
    Awaited<ReturnType<typeof createSubcategoryUseCase>>,
    SubcategoryInput
  >,
) {
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: mutationKeys.createSubcategory,
    mutationFn: createSubcategoryUseCase,
    onSuccess: async (...args) => {
      await options?.onSuccess?.(...args)
      await queryClient.invalidateQueries({ queryKey: queryKeys.subcategories })
    },
  })
}
