import { useMutation, useQueryClient } from '@tanstack/react-query'

import { updateCategoryUseCase } from '@/features/products/catalog'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys, queryKeys } from '@/lib/query-keys'

import type { UpdateCategoryInput } from './types'

export function useUpdateCategory(
  options?: EndpointMutationOptions<
    Awaited<ReturnType<typeof updateCategoryUseCase>>,
    UpdateCategoryInput
  >,
) {
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: mutationKeys.updateCategory,
    mutationFn: ({ id, ...input }: UpdateCategoryInput) => updateCategoryUseCase(id, input),
    onSuccess: async (...args) => {
      await options?.onSuccess?.(...args)
      await queryClient.invalidateQueries({ queryKey: queryKeys.categories })
    },
  })
}
