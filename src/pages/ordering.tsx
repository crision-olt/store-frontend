import { useLingui } from '@lingui/react/macro'
import { useCallback, useMemo, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { RequireAuth } from '@/components/auth/require-auth'
import { TableOrderPanel } from '@/components/ordering/table-order-panel'
import { ZoneMapCanvas } from '@/components/restaurant/zone-map-canvas'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import type { StaffMember, TableSession, TableState } from '@/features/ordering/domain/ordering'
import { useOrderingStaff, useTableSessions } from '@/features/ordering/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import type { Zone } from '@/features/restaurant/domain/restaurant'
import { useTables, useZoneMap, useZones } from '@/features/restaurant/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'

const ignoreMapChange = () => {}
const selectClass = 'min-h-11 rounded-md border bg-background px-3 text-base'

function OrderingMap({ zone, zones, staff, onZoneChange }: {
  zone: Zone
  zones: Zone[]
  staff: StaffMember
  onZoneChange: (id: number) => void
}) {
  const { t } = useLingui()
  const location = useLocation()
  const map = useZoneMap(zone.id)
  const tables = useTables()
  const sessions = useTableSessions()
  const [selected, setSelected] = useState<string>()
  const [receipt, setReceipt] = useState<TableSession>()
  const eligible = useMemo(() => tables.data?.filter((table) => zone.tableNumbers.includes(table.number)) ?? [], [tables.data, zone.tableNumbers])
  const items = useMemo(() => map.data?.items.filter((item) =>
    item.kind !== 'table' || eligible.some((table) => table.number === item.tableNumber)) ?? [], [map.data, eligible])
  const states = useMemo(() => {
    const result: Record<number, TableState> = {}
    for (const table of eligible) {
      const session = sessions.data?.find((candidate) => candidate.tableNumber === table.number)
      result[table.number] = session?.state === 'partially_paid' ? 'partially_paid' : session ? 'open' : 'empty'
    }
    return result
  }, [eligible, sessions.data])
  const selectTable = useCallback((id: string) => { setSelected(id); setReceipt(undefined) }, [])
  if ([map.error, tables.error, sessions.error].some((error) => hasHttpStatus(error, 401))) {
    return <Navigate to={buildLinkWithRedirect('/login', location.pathname + location.search)} replace />
  }
  if (tables.isError || sessions.isError) return <div className="space-y-3">
    <p role="alert">{t`Could not load the ordering map. Orders are disabled until it can be refreshed.`}</p>
    <Button variant="outline" onClick={() => {
      void map.refetch(); void tables.refetch(); void sessions.refetch()
    }}>{t`Try again`}</Button>
  </div>
  if (!tables.data || !sessions.data) return <p>{t`Loading ordering map…`}</p>
  const current = items.find((item) => item.id === selected)
  const tableNumber = current?.kind === 'table' ? current.tableNumber : undefined
  const session = sessions.data.find((candidate) => candidate.tableNumber === tableNumber)
  return <div className="min-w-0 space-y-3">
    {map.isError && <div className="space-y-2">
      <p role="alert">{t`Could not load the ordering map. Orders are disabled until it can be refreshed.`}</p>
      <Button variant="outline" onClick={() => void map.refetch()}>{t`Try again`}</Button>
    </div>}
    {!map.data && !map.isError && <p>{t`Loading ordering map…`}</p>}
    {receipt && <p role="status" className="rounded-lg border bg-card p-3">
      {t`Table ${receipt.tableNumber} paid and closed. Invoice #${receipt.id} saved.`} <Link to="/invoices" className="underline">{t`View invoices`}</Link>
    </p>}
    <ZoneMapCanvas items={items} tables={eligible} selected={selected} tableStates={states}
      width={map.data?.width} height={map.data?.height} disabled={!map.data || map.isError}
      onSelect={selectTable} onChange={ignoreMapChange}
      toolbar={<>
        <Label htmlFor="ordering-zone">{t`Zone`}</Label>
        <select id="ordering-zone" className={`${selectClass} min-w-0 max-w-full flex-1 sm:max-w-64`} value={zone.id}
          onChange={(event) => {
            setSelected(undefined); setReceipt(undefined); onZoneChange(Number(event.target.value))
          }}>
          {zones.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </>}
      sidebar={tableNumber === undefined ? undefined : <TableOrderPanel key={`${tableNumber}-${session?.id ?? 'empty'}`}
        number={tableNumber} staff={staff} session={session} onClose={() => setSelected(undefined)}
        onPaid={(paid) => { setReceipt(paid); setSelected(undefined) }} />} />
    {map.data && items.length === 0 && <p className="text-sm">{t`No tables placed in this zone. Configure its zone map first.`}</p>}
    <ul className="flex flex-wrap gap-4 text-sm" aria-label={t`Table states`}>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-full bg-emerald-500" />{t`Empty`}</li>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-full bg-amber-500" />{t`Open`}</li>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-full bg-sky-500" />{t`Partially paid`}</li>
    </ul>
    <p className="text-xs text-muted-foreground">{t`Table states refresh every 5 seconds. Fully paid tables close automatically.`}</p>
  </div>
}

function OrderingContent() {
  const { t } = useLingui()
  const location = useLocation()
  const staffQuery = useOrderingStaff()
  const zonesQuery = useZones()
  const [staffId, setStaffId] = useState('')
  const [staff, setStaff] = useState<StaffMember>()
  const [zoneId, setZoneId] = useState<number>()
  if ([staffQuery.error, zonesQuery.error].some((error) => hasHttpStatus(error, 401))) {
    return <Navigate to={buildLinkWithRedirect('/login', location.pathname + location.search)} replace />
  }
  const zone = zonesQuery.data?.find((candidate) => candidate.id === zoneId)
    ?? zonesQuery.data?.find((candidate) => candidate.isBase)
  return <div className="mx-auto flex max-w-[1600px] flex-col gap-6 p-4 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">{t`Table ordering`}</h1>
        <p className="text-sm text-muted-foreground">{t`Select a table, take orders and record payments.`}</p></div>
      {staff && <Button variant="outline" onClick={() => {
        setStaff(undefined); setStaffId(''); void staffQuery.refetch()
      }}>{t`Change staff member`}</Button>}
    </header>
    {staffQuery.isError || zonesQuery.isError ? <div className="space-y-3">
      <p role="alert">{t`Could not load staff members or zones.`}</p>
      <Button variant="outline" onClick={() => { void staffQuery.refetch(); void zonesQuery.refetch() }}>{t`Try again`}</Button>
    </div> : !staffQuery.data || !zonesQuery.data ? <p>{t`Loading…`}</p> : !staff ? (
      <form className="max-w-md space-y-4 rounded-xl border bg-card p-5" onSubmit={(event) => {
        event.preventDefault()
        const chosen = staffQuery.data.find((candidate) => candidate.id === Number(staffId))
        if (chosen) setStaff(chosen)
      }}>
        <h2 className="text-lg font-semibold">{t`Who is taking orders?`}</h2>
        <p className="text-sm text-muted-foreground">{t`Select yourself each time you enter this page. Each product addition records this staff member; your login does not change.`}</p>
        <Label htmlFor="ordering-staff">{t`Staff member`}</Label>
        <select id="ordering-staff" required className={`${selectClass} w-full`} value={staffId} onChange={(event) => setStaffId(event.target.value)}>
          <option value="">{t`Select a staff member`}</option>
          {staffQuery.data.map((member) => <option key={member.id} value={member.id}>{member.email}</option>)}
        </select>
        {staffQuery.data.length === 0 && <p role="alert">{t`No active staff members are available.`}</p>}
        <Button className="min-h-11" type="submit" disabled={!staffId}>{t`Start service`}</Button>
      </form>
    ) : zonesQuery.data.length === 0 ? <p>{t`Create a zone and place its tables before taking orders.`}</p>
      : !zone ? <div className="space-y-3">
        <p>{t`No primary zone is configured. Choose a zone to start.`}</p>
        <Label htmlFor="initial-ordering-zone">{t`Zone`}</Label>
        <select id="initial-ordering-zone" className={selectClass} defaultValue="" onChange={(event) => setZoneId(Number(event.target.value))}>
          <option disabled value="">{t`Select a zone`}</option>
          {zonesQuery.data.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
        </select>
      </div> : <OrderingMap key={staff.id} zone={zone} zones={zonesQuery.data} staff={staff} onZoneChange={setZoneId} />}
  </div>
}

export function OrderingPage() {
  const location = useLocation()
  return <RequireAuth><StoreLayout><OrderingContent key={location.key} /></StoreLayout></RequireAuth>
}
