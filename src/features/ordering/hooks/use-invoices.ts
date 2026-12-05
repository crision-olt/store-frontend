import { useQuery } from '@tanstack/react-query'

import { orderingUseCases } from '@/features/ordering/ordering'
import { queryKeys } from '@/lib/query-keys'

export function useInvoices(before?: number) {
  return useQuery({
    queryKey: queryKeys.invoiceList(before),
    queryFn: ({ signal }) => orderingUseCases.listInvoices(before, signal),
    retry: false,
  })
}
