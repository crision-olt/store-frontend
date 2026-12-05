import { useLingui } from '@lingui/react/macro'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { MapItem } from '@/features/restaurant/domain/restaurant'
import type { MapSize } from '@/features/restaurant/domain/zone-map'

import { DimensionInput } from './dimension-input'

export function MapItemProperties({
  item,
  size,
  busy,
  onChange,
  onRemove,
}: {
  item: MapItem
  size: MapSize
  busy: boolean
  onChange: (item: MapItem) => void
  onRemove: () => void
}) {
  const { t } = useLingui()
  return (
    <section className="bg-card space-y-3 rounded-xl border p-4 lg:col-start-1 lg:row-start-2">
      <h2 className="font-semibold">
        {item.kind === 'table'
          ? t`Table ${item.tableNumber}`
          : item.kind === 'bar'
            ? t`Bar`
            : t`Wall`}
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['x', t`X position`],
            ['y', t`Y position`],
            ['width', t`Width`],
            ['height', t`Height`],
          ] as const
        ).map(([field, label]) =>
          field === 'width' || field === 'height' ? (
            <DimensionInput
              key={`${item.id}-${field}-${item[field]}`}
              label={label}
              value={item[field]}
              minimum={item.kind === 'wall' ? 12 : 72}
              maximum={field === 'width' ? size.width - item.x : size.height - item.y}
              busy={busy}
              onCommit={value => onChange({ ...item, [field]: value })}
            />
          ) : (
            <label
              key={field}
              className="space-y-1 text-sm"
            >
              <span>{label}</span>
              <Input
                type="number"
                className="min-h-11 text-base"
                value={item[field]}
                disabled={busy}
                min={0}
                step="1"
                onChange={event => {
                  if (event.target.value !== '' && Number.isFinite(event.target.valueAsNumber)) {
                    onChange({ ...item, [field]: event.target.valueAsNumber })
                  }
                }}
              />
            </label>
          ),
        )}
      </div>
      <Button
        className="min-h-11"
        variant="outline"
        disabled={busy}
        onClick={() => onChange({ ...item, width: item.height, height: item.width })}
      >{t`Rotate`}</Button>
      <Button
        className="min-h-11"
        variant="outline"
        disabled={busy}
        onClick={onRemove}
      >{t`Remove from map`}</Button>
      <p className="text-muted-foreground text-xs">{t`Removing a table here does not delete it or change its zone.`}</p>
    </section>
  )
}
