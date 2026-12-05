import { useMutation, useQueryClient } from '@tanstack/react-query'

import { updateSubcategoryUseCase } from '@/features/products/catalog'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys, queryKeys } from '@/lib/query-keys'

import type { UpdateSubcategoryInput } from './types'

export function useUpdateSubcategory(
  options?: EndpointMutationOptions<
    Awaited<ReturnType<typeof updateSubcategoryUseCase>>,
    UpdateSubcategoryInput
  >,
) {
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationKey: mutationKeys.updateSubcategory,
    mutationFn: ({ id, ...input }: UpdateSubcategoryInput) => updateSubcategoryUseCase(id, input),
    onSuccess: async (...args) => {
      await options?.onSuccess?.(...args)
      await queryClient.invalidateQueries({ queryKey: queryKeys.subcategories })
    },
  })
}
