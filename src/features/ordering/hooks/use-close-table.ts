import type { TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys } from '@/lib/query-keys'

import type { CloseVariables } from './use-order-mutation'
import { useOrderMutation } from './use-order-mutation'

export function useCloseTable(options?: EndpointMutationOptions<TableSession, CloseVariables>) {
  return useOrderMutation(
    mutationKeys.closeTable,
    ({ number, input }: CloseVariables) => orderingUseCases.closeTable(number, input),
    options,
  )
}
