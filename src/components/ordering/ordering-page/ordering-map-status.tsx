import { useLingui } from '@lingui/react/macro'
import { Link } from 'react-router-dom'

import type { TableSession } from '@/features/ordering/domain/ordering'

export function OrderingMapStatus({
  receipt,
  showEmptyZoneMessage,
}: {
  receipt?: TableSession
  showEmptyZoneMessage: boolean
}) {
  const { t } = useLingui()
  return (
    <>
      {receipt && (
        <p
          role="status"
          className="bg-card shrink-0 border-t p-3 text-sm"
        >
          {t`Table ${receipt.tableNumber} closed. Invoice #${receipt.id} saved.`}{' '}
          <Link
            to="/invoices"
            className="underline"
          >{t`View invoices`}</Link>
        </p>
      )}
      {showEmptyZoneMessage && (
        <p className="text-sm">{t`No tables placed in this zone. Configure its zone map first.`}</p>
      )}
      <ul
        className="flex shrink-0 flex-wrap gap-4 border-t px-3 py-2 text-xs"
        aria-label={t`Table states`}
      >
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-3 rounded-full bg-emerald-500"
          />
          {t`Empty`}
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-3 rounded-full bg-amber-500"
          />
          {t`Open`}
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-3 rounded-full bg-sky-500"
          />
          {t`Partially paid`}
        </li>
      </ul>
    </>
  )
}
