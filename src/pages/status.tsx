import { useLingui } from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { z } from 'zod'

import { LanguageSwitcher } from '@/components/language-switcher'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { resolveServiceUrl } from '@/lib/http'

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
      resolveServiceUrl(import.meta.env.AUTH_SERVICE_URL, '/health/status'),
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

export function StatusPage() {
  const { t } = useLingui()
  const status = useQuery({
    queryKey: ['service-status'],
    queryFn: ({ signal }) => fetchStatus(signal),
    refetchInterval: 30000,
    retry: false,
  })

  const label = (value: 'up' | 'down' | 'not-configured') => {
    if (value === 'up') return t`Connected`
    if (value === 'down') return t`Unavailable`
    return t`Not configured`
  }

  return (
    <main className="bg-muted/30 min-h-svh p-4 sm:p-6">
      <div className="mx-auto flex max-w-xl flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/login"
            className="text-sm underline underline-offset-4"
          >
            {t`Sign in`}
          </Link>
          <LanguageSwitcher />
        </div>
        <Card>
          <CardHeader>
            <h1 className="text-2xl font-semibold">{t`Service status`}</h1>
            <p className="text-muted-foreground text-sm">
              {t`Connection checks refresh every 30 seconds.`}
            </p>
            <p className="text-muted-foreground text-sm">
              {t`The database check verifies connectivity, not schema setup.`}
            </p>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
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
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
