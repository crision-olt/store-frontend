import type { MapItem } from '@/features/restaurant/domain/restaurant'

export const MAP_WIDTH = 2000
export const MAP_HEIGHT = 1400

export function overlaps(a: MapItem, b: MapItem) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
    a.y < b.y + b.height && a.y + a.height > b.y
}

export function constrainItem(item: MapItem): MapItem {
  const minimum = item.kind === 'wall' ? 12 : 72
  const width = Math.min(MAP_WIDTH, Math.max(minimum, Math.round(item.width)))
  const height = Math.min(MAP_HEIGHT, Math.max(minimum, Math.round(item.height)))
  return {
    ...item, width, height,
    x: Math.max(0, Math.min(MAP_WIDTH - width, Math.round(item.x))),
    y: Math.max(0, Math.min(MAP_HEIGHT - height, Math.round(item.y))),
  }
}

export function findSpace(item: MapItem, items: MapItem[]): MapItem | undefined {
  for (let y = 20; y + item.height <= MAP_HEIGHT; y += 20) {
    for (let x = 20; x + item.width <= MAP_WIDTH; x += 20) {
      const candidate = { ...item, x, y }
      if (items.every((existing) => !overlaps(candidate, existing))) return candidate
    }
  }
}
