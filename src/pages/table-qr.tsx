import { useLingui } from '@lingui/react/macro'
import { Printer } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Navigate, useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { useTables } from '@/features/restaurant/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

import './table-qr.css'

function TableQrContent() {
  const { t } = useLingui()
  const location = useLocation()
  const tables = useTables()
  if (hasHttpStatus(tables.error, 401)) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  const canPrint = !tables.isError && !tables.isFetching && isNotEmptyArray(tables.data)

  return (
    <div className="table-qr-page mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <header className="table-qr-screen-only flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{t`Table QR codes`}</h1>
          <p className="text-muted-foreground text-sm">{t`Print a permanent customer ordering QR code for every existing table.`}</p>
          <p className="text-muted-foreground text-sm">{t`Choose Save as PDF in the print dialog. Use A4 paper, 100% scale, and turn off browser headers and footers.`}</p>
          <p className="text-muted-foreground text-sm">{t`Open this page from the public address your customers will use before printing. QR codes use this website’s address.`}</p>
        </div>
        <Button
          disabled={!canPrint}
          onClick={() => window.print()}
        >
          <Printer aria-hidden="true" />
          {t`Print / Save as PDF`}
        </Button>
      </header>
      {tables.isError ? (
        <div className="table-qr-screen-only space-y-3">
          <p
            role="alert"
            className="text-destructive text-sm"
          >{t`Could not load tables.`}</p>
          <Button
            variant="outline"
            onClick={() => void tables.refetch()}
          >{t`Try again`}</Button>
        </div>
      ) : !tables.data ? (
        <p
          role="status"
          className="table-qr-screen-only"
        >{t`Loading tables…`}</p>
      ) : !isNotEmptyArray(tables.data) ? (
        <p className="table-qr-screen-only">{t`No tables configured yet.`}</p>
      ) : (
        <div className="table-qr-sheet">
          {tables.data.map(({ number }) => {
            const url = new URL(`/customer/table/${number}`, window.location.origin).href
            return (
              <article
                className="table-qr-card"
                key={number}
              >
                <h2 className="text-xl font-semibold">{t`Table ${number}`}</h2>
                <QRCodeSVG
                  value={url}
                  size={192}
                  level="M"
                  marginSize={4}
                  title={t`Customer menu QR for table ${number}`}
                />
                <p>{t`Scan to view the menu and order`}</p>
                <a
                  href={url}
                  className="table-qr-screen-only table-qr-url underline underline-offset-4"
                >
                  {url}
                </a>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function TableQrPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <TableQrContent />
      </StoreLayout>
    </RequireAuth>
  )
}
