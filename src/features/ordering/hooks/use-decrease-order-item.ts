import type { TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys } from '@/lib/query-keys'

import type { DecreaseVariables } from './use-order-mutation'
import { useOrderMutation } from './use-order-mutation'

export function useDecreaseOrderItem(
  options?: EndpointMutationOptions<TableSession, DecreaseVariables>,
) {
  return useOrderMutation(
    mutationKeys.decreaseOrderItem,
    ({ number, itemId, input }: DecreaseVariables) =>
      orderingUseCases.decreaseItem(number, itemId, input),
    options,
  )
}
