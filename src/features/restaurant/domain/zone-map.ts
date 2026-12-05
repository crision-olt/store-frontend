import type { MapItem, ZoneMap } from '@/features/restaurant/domain/restaurant'

export const MAP_WIDTH = 2000
export const MAP_HEIGHT = 1400
export const MIN_MAP_SIZE = 320
export const MAX_MAP_SIZE = 10000
export type MapSize = { width: number; height: number }

export function getMapSize(map: Pick<ZoneMap, 'width' | 'height'>): MapSize {
  return { width: map.width ?? MAP_WIDTH, height: map.height ?? MAP_HEIGHT }
}

export function overlaps(a: MapItem, b: MapItem) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

export function constrainItem(
  item: MapItem,
  size: MapSize = { width: MAP_WIDTH, height: MAP_HEIGHT },
): MapItem {
  const minimum = item.kind === 'wall' ? 12 : 72
  const width = Math.min(size.width, Math.max(minimum, Math.round(item.width)))
  const height = Math.min(size.height, Math.max(minimum, Math.round(item.height)))
  return {
    ...item,
    width,
    height,
    x: Math.max(0, Math.min(size.width - width, Math.round(item.x))),
    y: Math.max(0, Math.min(size.height - height, Math.round(item.y))),
  }
}

export function findSpace(
  item: MapItem,
  items: MapItem[],
  size: MapSize = { width: MAP_WIDTH, height: MAP_HEIGHT },
): MapItem | undefined {
  for (let y = 20; y + item.height <= size.height; y += 20) {
    for (let x = 20; x + item.width <= size.width; x += 20) {
      const candidate = { ...item, x, y }
      if (items.every(existing => !overlaps(candidate, existing))) return candidate
    }
  }
}
