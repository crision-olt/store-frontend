import { useLingui } from '@lingui/react/macro'
import { Loader2Icon } from 'lucide-react'
import type { FC } from 'react'

export type TableLoadingProps = {
  testId?: string
}

export const TableLoading: FC<TableLoadingProps> = ({ testId = 'table-loading' }) => {
  const { t } = useLingui()
  return (
    <div
      data-slot="table-loading"
      data-testid={testId}
      className="bg-card/70 absolute inset-0 z-10 flex items-center justify-center"
    >
      <Loader2Icon
        role="status"
        aria-label={t`Loading`}
        className="text-muted-foreground size-6 animate-spin"
      />
    </div>
  )
}
