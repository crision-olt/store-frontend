import { useLingui } from '@lingui/react/macro'
import { useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function CatalogGroupButton({
  label,
  imageUrl,
  selected,
  onClick,
  price,
  actionLabel,
  disabled,
}: {
  label: string
  imageUrl?: string | null
  selected?: boolean
  onClick: () => void
  price?: string
  actionLabel?: string
  disabled?: boolean
}) {
  const { t } = useLingui()
  const errorId = useId()
  const [failedUrl, setFailedUrl] = useState<string>()
  const failed = Boolean(imageUrl && failedUrl === imageUrl)

  return (
    <Button
      type="button"
      variant="outline"
      aria-label={actionLabel ?? label}
      aria-pressed={selected}
      disabled={disabled}
      aria-describedby={failed ? errorId : undefined}
      onClick={onClick}
      className={cn(
        'relative isolate h-auto min-h-24 w-full min-w-0 flex-col overflow-hidden whitespace-normal border-slate-700 bg-slate-950 p-3 text-white hover:bg-slate-900 hover:text-white focus-visible:ring-0 dark:bg-slate-950 dark:hover:bg-slate-900',
      )}
    >
      {imageUrl && !failed && (
        <img
          src={imageUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(imageUrl)}
        />
      )}
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-black/65"
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-1 z-10 rounded-[calc(var(--radius-lg)-4px)] border-2 border-transparent group-focus-visible/button:border-white',
          selected && 'border-white',
        )}
      />
      <span className="relative flex w-full min-w-0 items-center justify-center gap-2">
        <span className="min-w-0 wrap-anywhere">{label}</span>
      </span>
      {price && <span className="relative tabular-nums">{price}</span>}
      {failed && (
        <span
          id={errorId}
          className="relative text-xs"
        >{t`Image unavailable`}</span>
      )}
    </Button>
  )
}
