export type RestaurantTable = {
  number: number
  capacity: 2 | 4 | 6 | 8
  isOutside: boolean
  isAccessible: boolean
}

export type TableInput = Omit<RestaurantTable, 'number'>

export type Zone = {
  id: number
  name: string
  hasOutside: boolean
  isBase: boolean
  tableNumbers: number[]
}

export type ZoneInput = Omit<Zone, 'id'>

export type MapItem = {
  id: string
  x: number
  y: number
  width: number
  height: number
} & ({ kind: 'table'; tableNumber: number } | { kind: 'wall' | 'bar' })

export type ZoneMap = { version: number; items: MapItem[]; width?: number; height?: number }

export interface RestaurantRepository {
  listTables(signal: AbortSignal): Promise<RestaurantTable[]>
  resizeTables(count: number, expectedCount: number): Promise<RestaurantTable[]>
  saveTable(number: number, input: TableInput): Promise<RestaurantTable>
  listZones(signal: AbortSignal): Promise<Zone[]>
  saveZone(id: number | undefined, input: ZoneInput): Promise<Zone>
  loadZoneMap(id: number, signal: AbortSignal): Promise<ZoneMap>
  saveZoneMap(id: number, input: ZoneMap): Promise<ZoneMap>
}
