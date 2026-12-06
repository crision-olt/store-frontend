import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import type { TableSession } from '@/features/ordering/domain/ordering'
import { orderingUseCases } from '@/features/ordering/ordering'
import type { EndpointQueryOptions } from '@/hooks/endpoint-options'
import { queryKeys } from '@/lib/query-keys'

export function useTableSessions(options?: EndpointQueryOptions<TableSession[]>) {
  const client = useQueryClient()
  const [connected, setConnected] = useState(false)
  const query = useQuery({
    refetchInterval: connected ? 30_000 : 5000,
    ...options,
    queryKey: queryKeys.tableSessions,
    queryFn: ({ signal }) => orderingUseCases.listSessions(signal),
    retry: false,
  })

  useEffect(() => {
    if (!query.isEnabled) return
    const refresh = () => {
      void client
        .cancelQueries({ queryKey: queryKeys.tableSessions })
        .then(() => client.invalidateQueries({ queryKey: queryKeys.tableSessions }))
    }
    const stop = orderingUseCases.watchSessions(
      refresh,
      () => {
        setConnected(true)
        refresh()
      },
      () => {
        console.error('Ordering event stream disconnected; retrying with polling')
        setConnected(false)
      },
    )
    return () => {
      stop()
      setConnected(false)
    }
  }, [client, query.isEnabled])

  return query
}
