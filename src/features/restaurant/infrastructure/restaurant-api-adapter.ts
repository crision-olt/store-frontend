import type {
  RestaurantRepository,
  TableInput,
  ZoneInput,
  ZoneMap,
} from '@/features/restaurant/domain/restaurant'
import { listTables, resizeTables, saveTable } from '@/lib/tables-api'
import { loadZoneMap, saveZoneMap } from '@/lib/zone-maps-api'
import { listZones, saveZone } from '@/lib/zones-api'

export class RestaurantApiAdapter implements RestaurantRepository {
  listTables(signal: AbortSignal) {
    return listTables(signal)
  }

  resizeTables(count: number, expectedCount: number) {
    return resizeTables(count, expectedCount)
  }

  saveTable(number: number, input: TableInput) {
    return saveTable(number, input)
  }

  listZones(signal: AbortSignal) {
    return listZones(signal)
  }

  saveZone(id: number | undefined, input: ZoneInput) {
    return saveZone(id, input)
  }

  loadZoneMap(id: number, signal: AbortSignal) {
    return loadZoneMap(id, signal)
  }

  saveZoneMap(id: number, input: ZoneMap) {
    return saveZoneMap(id, input)
  }
}
