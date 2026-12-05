import type { TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { mutationKeys } from '@/lib/query-keys'

import type { PaymentVariables } from './use-order-mutation'
import { useOrderMutation } from './use-order-mutation'

export function useRecordTablePayment(
  options?: EndpointMutationOptions<TableSession, PaymentVariables>,
) {
  return useOrderMutation(
    mutationKeys.recordTablePayment,
    ({ number, input }: PaymentVariables) => orderingUseCases.recordPayment(number, input),
    options,
  )
}
