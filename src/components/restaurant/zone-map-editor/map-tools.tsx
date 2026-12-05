import { useLingui } from '@lingui/react/macro'
import { Accessibility, BrickWall, Sun, Users, Wine } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { MapItem, RestaurantTable } from '@/features/restaurant/domain/restaurant'
import type { MapSize } from '@/features/restaurant/domain/zone-map'
import { MAX_MAP_SIZE, MIN_MAP_SIZE } from '@/features/restaurant/domain/zone-map'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

import { DimensionInput } from './dimension-input'

export function MapTools({
  size,
  items,
  eligible,
  unplaced,
  busy,
  onAdd,
  onResize,
}: {
  size: MapSize
  items: MapItem[]
  eligible: RestaurantTable[]
  unplaced: RestaurantTable[]
  busy: boolean
  onAdd: (kind: MapItem['kind'], tableNumber?: number) => void
  onResize: (field: 'width' | 'height', value: number) => void
}) {
  const { t } = useLingui()
  return (
    <aside
      aria-label={t`Map tools`}
      className="bg-card space-y-5 rounded-xl border p-4 lg:col-start-1 lg:row-start-1"
    >
      <section className="space-y-2">
        <h2 className="font-semibold">{t`Map size`}</h2>
        {(
          [
            ['width', t`Map width`],
            ['height', t`Map height`],
          ] as const
        ).map(([field, label]) => (
          <DimensionInput
            key={`${field}-${size[field]}`}
            label={label}
            value={size[field]}
            minimum={Math.max(
              MIN_MAP_SIZE,
              ...items.map(item =>
                field === 'width' ? item.x + item.width : item.y + item.height,
              ),
            )}
            maximum={MAX_MAP_SIZE}
            busy={busy}
            onCommit={value => onResize(field, value)}
          />
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">{t`Unplaced tables`}</h2>
        <p className="text-muted-foreground text-sm">{t`Only tables assigned to this zone are available.`}</p>
        {!isNotEmptyArray(eligible) && (
          <p className="text-sm">{t`Assign tables on the Zones page first.`}</p>
        )}
        {isNotEmptyArray(eligible) && !isNotEmptyArray(unplaced) && (
          <p className="text-sm">{t`All tables placed.`}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {unplaced.map(table => (
            <Button
              key={table.number}
              variant="outline"
              className="min-h-11"
              disabled={busy}
              aria-label={t`Place table ${table.number}`}
              onClick={() => onAdd('table', table.number)}
            >
              <span
                aria-hidden="true"
                className="flex items-center gap-1.5"
              >
                <strong>{table.number}</strong>
                <Users className="size-4" />
                {table.capacity}
                {table.isOutside && <Sun className="size-4" />}
                {table.isAccessible && <Accessibility className="size-4" />}
              </span>
            </Button>
          ))}
        </div>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">{t`Room features`}</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            className="min-h-11"
            variant="outline"
            disabled={busy}
            onClick={() => onAdd('bar')}
          >
            <Wine />
            {t`Add bar`}
          </Button>
          <Button
            className="min-h-11"
            variant="outline"
            disabled={busy}
            onClick={() => onAdd('wall')}
          >
            <BrickWall />
            {t`Add wall`}
          </Button>
        </div>
      </section>
    </aside>
  )
}
