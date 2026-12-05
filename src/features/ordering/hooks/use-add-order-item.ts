import type { TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys } from '@/lib/query-keys'

import type { ItemVariables } from './use-order-mutation'
import { useOrderMutation } from './use-order-mutation'

export function useAddOrderItem(options?: EndpointMutationOptions<TableSession, ItemVariables>) {
  return useOrderMutation(
    mutationKeys.addOrderItem,
    ({ number, input }: ItemVariables) => orderingUseCases.addItem(number, input),
    options,
  )
}
