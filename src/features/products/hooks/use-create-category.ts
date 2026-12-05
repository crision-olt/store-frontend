import { useMutation, useQueryClient } from '@tanstack/react-query'

import { createCategoryUseCase } from '@/features/products/catalog'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys, queryKeys } from '@/lib/query-keys'

import type { CategoryInput } from './types'

export function useCreateCategory(
  options?: EndpointMutationOptions<
    Awaited<ReturnType<typeof createCategoryUseCase>>,
    CategoryInput
  >,
) {
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: mutationKeys.createCategory,
    mutationFn: createCategoryUseCase,
    onSuccess: async (...args) => {
      await options?.onSuccess?.(...args)
      await queryClient.invalidateQueries({ queryKey: queryKeys.categories })
    },
  })
}
