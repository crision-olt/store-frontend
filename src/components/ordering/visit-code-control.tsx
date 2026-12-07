import { useLingui } from '@lingui/react/macro'
import { useMutation } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { customerApi } from '@/features/customer/customer-api'
import type { TableSession } from '@/features/ordering/domain/ordering'

export function VisitCodeControl({
  number,
  staffId,
  session,
}: {
  number: number
  staffId: number
  session?: TableSession
}) {
  const { t } = useLingui()
  const [confirming, setConfirming] = useState(false)
  const menuUrl = new URL(`/customer/table/${number}`, window.location.origin).href
  const reset = useMutation({
    mutationFn: () => customerApi.resetVisit(number, staffId),
    onSuccess: () => setConfirming(false),
  })

  return (
    <div className="bg-muted/30 rounded-xl border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{t`Customer visit`}</p>
          <p className="text-muted-foreground">{t`Customers choose and share their own PIN.`}</p>
        </div>
        {session && !confirming && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              reset.reset()
              setConfirming(true)
            }}
          >
            {t`Reset table PIN`}
          </Button>
        )}
      </div>
      {confirming && (
        <div className="mt-3 space-y-2">
          <p>{t`Resetting signs out all customers. The next customer chooses a new PIN.`}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => reset.mutate()}
              disabled={reset.isPending}
            >{t`Confirm reset`}</Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirming(false)}
              disabled={reset.isPending}
            >{t`Cancel`}</Button>
          </div>
        </div>
      )}
      <a
        className="mt-2 inline-block underline underline-offset-4"
        href={menuUrl}
        target="_blank"
        rel="noreferrer"
      >
        {t`Open permanent customer menu link`}
      </a>
      <details className="mt-2">
        <summary className="cursor-pointer font-medium">{t`Show permanent table QR`}</summary>
        <div className="mt-2 inline-block rounded-lg bg-white p-3">
          <QRCodeSVG
            value={menuUrl}
            size={160}
            title={t`Customer menu QR for table ${number}`}
          />
        </div>
      </details>
      {reset.isSuccess && (
        <p
          role="status"
          className="mt-2"
        >{t`PIN reset. The next customer can choose a new PIN.`}</p>
      )}
      {reset.error && (
        <p
          role="alert"
          className="text-destructive mt-2"
        >
          {t`Could not reset the table PIN:`} {reset.error.message}
        </p>
      )}
    </div>
  )
}
