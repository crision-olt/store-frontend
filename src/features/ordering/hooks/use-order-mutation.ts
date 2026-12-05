import { useMutation, useQueryClient } from '@tanstack/react-query'

import type {
  AddOrderItem,
  OrderVersion,
  RecordPayment,
  TableSession,
} from '@/features/ordering/domain/ordering'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import type { EndpointMutationOptions } from '@/hooks/endpoint-options'
import { queryKeys } from '@/lib/query-keys'

export type ItemVariables = { number: number; input: AddOrderItem }
export type DecreaseVariables = { number: number; itemId: number; input: OrderVersion }
export type PaymentVariables = { number: number; input: RecordPayment }
export type CloseVariables = { number: number; input: OrderVersion }

export function useOrderMutation<T>(
  mutationKey: readonly string[],
  mutationFn: (variables: T) => Promise<TableSession>,
  options?: EndpointMutationOptions<TableSession, T>,
) {
  const client = useQueryClient()
  return useMutation({
    ...options,
    mutationKey,
    mutationFn,
    onSuccess: async (...args) => {
      const saved = args[0]
      await client.cancelQueries({ queryKey: queryKeys.tableSessions })
      client.setQueryData<TableSession[]>(queryKeys.tableSessions, (previous = []) => {
        const remaining = previous.filter(session => session.tableNumber !== saved.tableNumber)
        return saved.closedAt ? remaining : [...remaining, saved]
      })
      if (saved.closedAt) void client.invalidateQueries({ queryKey: queryKeys.invoices })
      await options?.onSuccess?.(...args)
      void client.invalidateQueries({ queryKey: queryKeys.tableSessions })
    },
    onError: async (...args) => {
      if (hasHttpStatus(args[0], 409)) {
        await client.invalidateQueries({ queryKey: queryKeys.tableSessions })
      }
      await options?.onError?.(...args)
    },
  })
}
