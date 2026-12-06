import { useLingui } from '@lingui/react/macro'
import { useCallback, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { TableOrderPanel } from '@/components/ordering/table-order-panel'
import { StaffPendingRequestInbox } from '@/components/ordering/staff-pending-request-inbox'
import { StaffCustomerReviews } from '@/components/ordering/staff-customer-reviews'
import { ZoneMapCanvas } from '@/components/restaurant/zone-map-canvas'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { StaffMember, TableSession, TableState } from '@/features/ordering/domain/ordering'
import { useTableSessions } from '@/features/ordering/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import type { Zone } from '@/features/restaurant/domain/restaurant'
import { useTables, useZoneMap } from '@/features/restaurant/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNil } from '@/utils/is-nil'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

import { OrderingMapStaffSelector } from './ordering-map-staff-selector'
import { OrderingMapStatus } from './ordering-map-status'

const ignoreMapChange = () => {}

export function OrderingMap({
  zone,
  zones,
  staff,
  staffMembers,
  onZoneChange,
  onStaffChange,
}: {
  zone: Zone
  zones: Zone[]
  staff?: StaffMember
  staffMembers: StaffMember[]
  onZoneChange: (id: number) => void
  onStaffChange: (member: StaffMember) => void
}) {
  const { t } = useLingui()
  const location = useLocation()
  const map = useZoneMap(zone.id)
  const tables = useTables()
  const sessions = useTableSessions()
  const [selected, setSelected] = useState<string>()
  const [receipt, setReceipt] = useState<TableSession>()
  const zoneOptions = useMemo(
    () => zones.map(item => ({ value: String(item.id), label: item.name })),
    [zones],
  )
  const eligible = useMemo(
    () => tables.data?.filter(table => zone.tableNumbers.includes(table.number)) ?? [],
    [tables.data, zone.tableNumbers],
  )
  const items = useMemo(
    () =>
      map.data?.items.filter(
        item => item.kind !== 'table' || eligible.some(table => table.number === item.tableNumber),
      ) ?? [],
    [map.data, eligible],
  )
  const states = useMemo(() => {
    const result: Record<number, TableState> = {}
    for (const table of eligible) {
      const session = sessions.data?.find(candidate => candidate.tableNumber === table.number)
      result[table.number] =
        session?.state === 'partially_paid' ? 'partially_paid' : session ? 'open' : 'empty'
    }
    return result
  }, [eligible, sessions.data])
  const selectTable = useCallback((id: string) => {
    setSelected(id)
    setReceipt(undefined)
  }, [])
  if ([map.error, tables.error, sessions.error].some(error => hasHttpStatus(error, 401))) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  if (tables.isError || sessions.isError)
    return (
      <div className="space-y-3">
        <p role="alert">{t`Could not load the ordering map. Orders are disabled until it can be refreshed.`}</p>
        <Button
          variant="outline"
          onClick={() => {
            void map.refetch()
            void tables.refetch()
            void sessions.refetch()
          }}
        >{t`Try again`}</Button>
      </div>
    )
  if (!tables.data || !sessions.data) return <p>{t`Loading ordering map…`}</p>
  const current = items.find(item => item.id === selected)
  const tableNumber = current?.kind === 'table' ? current.tableNumber : undefined
  const session = sessions.data.find(candidate => candidate.tableNumber === tableNumber)
  return (
    <div className="flex h-full min-w-0 flex-col">
      {map.isError && (
        <div className="space-y-2">
          <p role="alert">{t`Could not load the ordering map. Orders are disabled until it can be refreshed.`}</p>
          <Button
            variant="outline"
            onClick={() => void map.refetch()}
          >{t`Try again`}</Button>
        </div>
      )}
      {!map.data && !map.isError && <p>{t`Loading ordering map…`}</p>}
      <ZoneMapCanvas
        fillViewport
        items={items}
        tables={eligible}
        selected={selected}
        tableStates={states}
        width={map.data?.width}
        height={map.data?.height}
        disabled={!staff || !map.data || map.isError}
        onSelect={selectTable}
        onChange={ignoreMapChange}
        toolbar={
          <>
            {zones.length > 1 && (
              <>
                <Label
                  htmlFor="ordering-zone"
                  className="sr-only sm:not-sr-only"
                >{t`Zone`}</Label>
                <Select
                  items={zoneOptions}
                  value={String(zone.id)}
                  disabled={!staff || isNotNil(tableNumber)}
                  onValueChange={value => {
                    if (isNil(value)) return
                    setSelected(undefined)
                    setReceipt(undefined)
                    onZoneChange(Number(value))
                  }}
                >
                  <SelectTrigger
                    id="ordering-zone"
                    className="w-full max-w-full min-w-0 sm:w-auto sm:max-w-64"
                  >
                    <SelectValue className="min-w-0" />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    {zoneOptions.map(option => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}
            {staff && <StaffPendingRequestInbox staffId={staff.id} />}
            {staff && <StaffCustomerReviews />}
            <OrderingMapStaffSelector
              staff={staff}
              staffMembers={staffMembers}
              onStaffChange={onStaffChange}
            />
          </>
        }
        sidebar={
          isNotNil(tableNumber) && staff ? (
            <TableOrderPanel
              key={`${staff.id}-${tableNumber}`}
              number={tableNumber}
              staff={staff}
              session={session}
              onClose={() => setSelected(undefined)}
              onClosed={closed => {
                setReceipt(closed)
                setSelected(currentSelected =>
                  currentSelected === selected ? undefined : currentSelected,
                )
              }}
            />
          ) : undefined
        }
      />
      <OrderingMapStatus
        receipt={receipt}
        showEmptyZoneMessage={!!map.data && !isNotEmptyArray(items)}
      />
    </div>
  )
}
