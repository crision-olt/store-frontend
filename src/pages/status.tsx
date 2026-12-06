import { useLingui } from '@lingui/react/macro'
import { Link } from 'react-router-dom'

import { LanguageSwitcher } from '@/components/language-switcher'
import { ServiceStatus } from '@/components/service-status'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

export function StatusPage() {
  const { t } = useLingui()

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
          <CardContent>
            <ServiceStatus />
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
