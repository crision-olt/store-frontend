import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AddOrderItem, OrderVersion, RecordPayment, StaffMember, TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import type { EndpointMutationOptions, EndpointQueryOptions } from '@/hooks/endpoint-options'
import { mutationKeys, queryKeys } from '@/lib/query-keys'

export function useOrderingStaff(options?: EndpointQueryOptions<StaffMember[]>) {
  return useQuery({
    ...options,
    queryKey: queryKeys.orderingStaff,
    queryFn: ({ signal }) => orderingUseCases.listStaff(signal),
    retry: false,
  })
}

export function useTableSessions(options?: EndpointQueryOptions<TableSession[]>) {
  return useQuery({
    refetchInterval: 5000,
    ...options,
    queryKey: queryKeys.tableSessions,
    queryFn: ({ signal }) => orderingUseCases.listSessions(signal),
    retry: false,
  })
}

export function useInvoices(before?: number) {
  return useQuery({
    queryKey: queryKeys.invoiceList(before),
    queryFn: ({ signal }) => orderingUseCases.listInvoices(before, signal),
    retry: false,
  })
}

type ItemVariables = { number: number; input: AddOrderItem }
type DecreaseVariables = { number: number; itemId: number; input: OrderVersion }
type PaymentVariables = { number: number; input: RecordPayment }
type CloseVariables = { number: number; input: OrderVersion }

function useOrderMutation<T>(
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
        const remaining = previous.filter((session) => session.tableNumber !== saved.tableNumber)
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

export function useAddOrderItem(options?: EndpointMutationOptions<TableSession, ItemVariables>) {
  return useOrderMutation(mutationKeys.addOrderItem,
    ({ number, input }: ItemVariables) => orderingUseCases.addItem(number, input), options)
}

export function useDecreaseOrderItem(options?: EndpointMutationOptions<TableSession, DecreaseVariables>) {
  return useOrderMutation(mutationKeys.decreaseOrderItem,
    ({ number, itemId, input }: DecreaseVariables) => orderingUseCases.decreaseItem(number, itemId, input), options)
}

export function useRecordTablePayment(options?: EndpointMutationOptions<TableSession, PaymentVariables>) {
  return useOrderMutation(mutationKeys.recordTablePayment,
    ({ number, input }: PaymentVariables) => orderingUseCases.recordPayment(number, input), options)
}

export function useCloseTable(options?: EndpointMutationOptions<TableSession, CloseVariables>) {
  return useOrderMutation(mutationKeys.closeTable,
    ({ number, input }: CloseVariables) => orderingUseCases.closeTable(number, input), options)
}
