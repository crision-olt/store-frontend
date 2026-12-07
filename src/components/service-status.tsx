import { useLingui } from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { resolveServiceUrl } from '@/lib/http'
import { cn } from '@/lib/utils'

const statusSchema = z.object({
  service: z.literal('up'),
  database: z.enum(['up', 'down']),
  redis: z.enum(['up', 'down', 'not-configured']),
})

async function fetchStatus(signal: AbortSignal) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal.addEventListener('abort', abort, { once: true })
  if (signal.aborted) controller.abort()
  const timer = setTimeout(abort, 6000)
  try {
    const response = await fetch(
      resolveServiceUrl(import.meta.env.VITE_AUTH_SERVICE_URL, '/health/status'),
      {
        cache: 'no-store',
        signal: controller.signal,
      },
    )
    if (!response.ok) throw new Error(`Status request failed: ${response.status}`)
    return statusSchema.parse(await response.json())
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}

type StatusValue = 'up' | 'down' | 'not-configured' | 'unknown'

const dotClasses: Record<StatusValue, string> = {
  up: 'bg-blue-600 dark:bg-blue-400',
  down: 'bg-red-600 dark:bg-red-400',
  'not-configured': 'bg-muted-foreground',
  unknown: 'bg-muted-foreground',
}

export function ServiceStatus({ compact = false }: { compact?: boolean }) {
  const { t } = useLingui()
  const status = useQuery({
    queryKey: ['service-status'],
    queryFn: ({ signal }) => fetchStatus(signal),
    refetchInterval: 30000,
    retry: false,
  })

  const label = (value: StatusValue) => {
    if (value === 'up') return t`Connected`
    if (value === 'down') return t`Unavailable`
    if (value === 'not-configured') return t`Not configured`
    return t`Unknown`
  }

  if (compact) {
    const values: { name: string; value: StatusValue }[] = [
      {
        name: t`Store service`,
        value: status.isError ? 'down' : (status.data?.service ?? 'unknown'),
      },
      {
        name: t`Database`,
        value: status.isError ? 'unknown' : (status.data?.database ?? 'unknown'),
      },
      { name: t`Redis`, value: status.isError ? 'unknown' : (status.data?.redis ?? 'unknown') },
    ]

    return (
      <ul
        className="space-y-1 text-xs"
        aria-live="polite"
        role="list"
      >
        {values.map(({ name, value }) => (
          <li
            key={name}
            className="flex items-center justify-between gap-2"
          >
            <span>{name}</span>
            <span className="text-muted-foreground flex items-center gap-1.5">
              <span>{label(value)}</span>
              <span
                aria-hidden="true"
                className={cn('size-2 shrink-0 rounded-full', dotClasses[value])}
              />
            </span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="flex flex-col items-start gap-4 text-sm">
      {status.isPending && <p>{t`Checking connections…`}</p>}
      {status.isError && (
        <div role="alert">
          <p>{t`Store service is unavailable.`}</p>
          <p className="text-muted-foreground text-sm">
            {t`The service could not be checked from this browser.`}
          </p>
        </div>
      )}
      {status.isSuccess && (
        <ul
          className="w-full space-y-3"
          aria-live="polite"
          role="list"
        >
          {[
            { name: t`Store service`, value: status.data.service },
            { name: t`Database`, value: status.data.database },
            { name: t`Redis`, value: status.data.redis },
          ].map(({ name, value }) => (
            <li
              key={name}
              className="flex justify-between gap-4"
            >
              <span>{name}</span>
              <span className="font-medium">{label(value)}</span>
            </li>
          ))}
        </ul>
      )}
      <Button
        type="button"
        variant="outline"
        onClick={() => void status.refetch()}
        disabled={status.isFetching}
      >
        {t`Check again`}
      </Button>
    </div>
  )
}
