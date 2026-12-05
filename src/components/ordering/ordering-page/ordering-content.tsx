import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { StaffMember } from '@/features/ordering/domain/ordering'
import { useOrderingStaff } from '@/features/ordering/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { useZones } from '@/features/restaurant/hooks'
import { useOrderingStaffSelection } from '@/hooks/use-ordering-staff'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNil } from '@/utils/is-nil'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

import { OrderingMap } from './ordering-map'
import { OrderingStaffPicker } from './ordering-staff-picker'

export function OrderingContent({
  onEnterFullscreen,
  fullscreenError,
}: {
  onEnterFullscreen: () => void
  fullscreenError?: string
}) {
  const { t } = useLingui()
  const location = useLocation()
  const staffQuery = useOrderingStaff()
  const zonesQuery = useZones()
  const { staff, selectStaff } = useOrderingStaffSelection()
  const [zoneId, setZoneId] = useState<number>()
  const zoneOptions =
    zonesQuery.data?.map(zone => ({ value: String(zone.id), label: zone.name })) ?? []
  if ([staffQuery.error, zonesQuery.error].some(error => hasHttpStatus(error, 401))) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  const zone =
    zonesQuery.data?.find(candidate => candidate.id === zoneId) ??
    zonesQuery.data?.find(candidate => candidate.isBase) ??
    (zonesQuery.data?.length === 1 ? zonesQuery.data[0] : undefined)
  const handleStaffSelect = (member: StaffMember) => {
    onEnterFullscreen()
    selectStaff(member)
  }
  return (
    <div className="h-full min-w-0">
      <h1 className="sr-only">{t`Table ordering`}</h1>
      {fullscreenError && (
        <p
          role="alert"
          className="bg-background text-destructive fixed top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] right-3 z-[80] max-w-sm rounded-md border p-3 text-sm"
        >
          {fullscreenError}
        </p>
      )}
      <OrderingStaffPicker
        staffMembers={staffQuery.data}
        isError={staffQuery.isError}
        onRetry={() => void staffQuery.refetch()}
        onSelect={handleStaffSelect}
        hasSelectedStaff={!!staff}
      />
      {staffQuery.isError || zonesQuery.isError ? (
        <div className="space-y-3">
          <p role="alert">{t`Could not load staff members or zones.`}</p>
          <Button
            variant="outline"
            onClick={() => {
              void staffQuery.refetch()
              void zonesQuery.refetch()
            }}
          >{t`Try again`}</Button>
        </div>
      ) : !staffQuery.data || !zonesQuery.data ? (
        <p>{t`Loading…`}</p>
      ) : !isNotEmptyArray(zonesQuery.data) ? (
        <p>{t`Create a zone and place its tables before taking orders.`}</p>
      ) : !zone ? (
        <div className="space-y-3">
          <p>{t`No primary zone is configured. Choose a zone to start.`}</p>
          <Label htmlFor="initial-ordering-zone">{t`Zone`}</Label>
          <Select
            items={zoneOptions}
            value={isNil(zoneId) ? null : String(zoneId)}
            onValueChange={value => {
              if (isNotNil(value)) setZoneId(Number(value))
            }}
          >
            <SelectTrigger
              id="initial-ordering-zone"
              className="w-full"
            >
              <SelectValue>{t`Select a zone`}</SelectValue>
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
        </div>
      ) : (
        <OrderingMap
          zone={zone}
          zones={zonesQuery.data}
          staff={staff}
          staffMembers={staffQuery.data}
          onZoneChange={setZoneId}
          onStaffChange={selectStaff}
        />
      )}
    </div>
  )
}
