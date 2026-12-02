import { useLingui } from '@lingui/react/macro'
import { Dialog } from '@base-ui/react/dialog'
import { Check, Maximize, Minimize } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { RequireAuth } from '@/components/auth/require-auth'
import { TableOrderPanel } from '@/components/ordering/table-order-panel'
import { ZoneMapCanvas } from '@/components/restaurant/zone-map-canvas'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { StaffMember, TableSession, TableState } from '@/features/ordering/domain/ordering'
import { useOrderingStaff, useTableSessions } from '@/features/ordering/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import type { Zone } from '@/features/restaurant/domain/restaurant'
import { useTables, useZoneMap, useZones } from '@/features/restaurant/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { useOrderingStaffSelection } from '@/hooks/use-ordering-staff'
import { UserAvatar } from '@/components/users/user-avatar'
import { getUserName } from '@/features/users/domain/user-profile'

const ignoreMapChange = () => {}

function OrderingMap({ zone, zones, staff, staffMembers, onZoneChange, onStaffChange }: {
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
  const zoneOptions = useMemo(() => zones.map((item) => ({ value: String(item.id), label: item.name })), [zones])
  const revealSelectedStaff = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return
    const reveal = () => button.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    reveal()
    const group = button.parentElement
    if (!group) return
    const observer = new ResizeObserver(reveal)
    observer.observe(group)
    return () => observer.disconnect()
  }, [])
  const eligible = useMemo(() => tables.data?.filter((table) => zone.tableNumbers.includes(table.number)) ?? [], [tables.data, zone.tableNumbers])
  const items = useMemo(() => map.data?.items.filter((item) =>
    item.kind !== 'table' || eligible.some((table) => table.number === item.tableNumber)) ?? [], [map.data, eligible])
  const staffControls = <div role="group" aria-label={t`Staff members`}
    className="flex w-full min-w-0 max-w-full items-center gap-2 overflow-x-auto p-1 sm:w-auto sm:flex-1">
    {staffMembers.map((member) => <Button key={member.id} type="button" variant="ghost"
      ref={staff?.id === member.id ? revealSelectedStaff : undefined}
      className="size-11 shrink-0 rounded-full p-0 aria-pressed:bg-accent aria-pressed:text-accent-foreground focus-visible:ring-inset"
      aria-label={`${getUserName(member)} (${member.email})`} aria-pressed={staff?.id === member.id}
      disabled={!staff} onClick={() => onStaffChange(member)}>
      <span className="relative">
        <UserAvatar user={member} className="size-8 text-sm" />
        {staff?.id === member.id && <span className="absolute -right-1 -bottom-1 rounded-full bg-primary p-0.5 text-primary-foreground">
          <Check aria-hidden="true" className="size-3" />
        </span>}
      </span>
    </Button>)}
  </div>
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
  return <div className="flex h-full min-w-0 flex-col">
    {map.isError && <div className="space-y-2">
      <p role="alert">{t`Could not load the ordering map. Orders are disabled until it can be refreshed.`}</p>
      <Button variant="outline" onClick={() => void map.refetch()}>{t`Try again`}</Button>
    </div>}
    {!map.data && !map.isError && <p>{t`Loading ordering map…`}</p>}
    <ZoneMapCanvas fillViewport items={items} tables={eligible} selected={selected} tableStates={states}
      width={map.data?.width} height={map.data?.height} disabled={!staff || !map.data || map.isError}
      onSelect={selectTable} onChange={ignoreMapChange}
      toolbar={<>
        {zones.length > 1 && <>
          <Label htmlFor="ordering-zone" className="sr-only sm:not-sr-only">{t`Zone`}</Label>
          <Select items={zoneOptions} value={String(zone.id)} disabled={!staff || tableNumber !== undefined}
            onValueChange={(value) => {
              if (value === null) return
              setSelected(undefined); setReceipt(undefined); onZoneChange(Number(value))
            }}>
            <SelectTrigger id="ordering-zone" className="w-full min-w-0 max-w-full sm:w-auto sm:max-w-64">
              <SelectValue className="min-w-0" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {zoneOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </>}
        {tableNumber === undefined && staffControls}
      </>}
    />
    {tableNumber !== undefined && staff && <Dialog.Root open modal={false} disablePointerDismissal
      onOpenChange={(_, details) => details.cancel()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="pointer-events-none fixed inset-0 z-[60] bg-black/40 backdrop-blur-md" />
        <Dialog.Popup className="fixed top-1/2 right-4 z-[70] max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] -translate-y-1/2 overflow-auto overscroll-contain rounded-2xl border bg-card p-4 shadow-2xl outline-none">
          <Dialog.Title className="sr-only">{t`Table order`}</Dialog.Title>
          <div className="py-2">{staffControls}</div>
          <TableOrderPanel key={`${staff.id}-${tableNumber}`} number={tableNumber} staff={staff} session={session}
            onClose={() => setSelected(undefined)}
            onClosed={(closed) => { setReceipt(closed); setSelected(undefined) }} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>}
    {receipt && <p role="status" className="shrink-0 border-t bg-card p-3 text-sm">
      {t`Table ${receipt.tableNumber} closed. Invoice #${receipt.id} saved.`} <Link to="/invoices" className="underline">{t`View invoices`}</Link>
    </p>}
    {map.data && items.length === 0 && <p className="text-sm">{t`No tables placed in this zone. Configure its zone map first.`}</p>}
    <ul className="flex shrink-0 flex-wrap gap-4 border-t px-3 py-2 text-xs" aria-label={t`Table states`}>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-full bg-emerald-500" />{t`Empty`}</li>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-full bg-amber-500" />{t`Open`}</li>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-full bg-sky-500" />{t`Partially paid`}</li>
    </ul>
  </div>
}

function OrderingContent({ onEnterFullscreen, fullscreenError }: {
  onEnterFullscreen: () => void
  fullscreenError?: string
}) {
  const { t } = useLingui()
  const location = useLocation()
  const staffQuery = useOrderingStaff()
  const zonesQuery = useZones()
  const { staff, selectStaff } = useOrderingStaffSelection()
  const [zoneId, setZoneId] = useState<number>()
  const zoneOptions = useMemo(() => zonesQuery.data?.map((zone) => ({ value: String(zone.id), label: zone.name })) ?? [], [zonesQuery.data])
  if ([staffQuery.error, zonesQuery.error].some((error) => hasHttpStatus(error, 401))) {
    return <Navigate to={buildLinkWithRedirect('/login', location.pathname + location.search)} replace />
  }
  const zone = zonesQuery.data?.find((candidate) => candidate.id === zoneId)
    ?? zonesQuery.data?.find((candidate) => candidate.isBase)
    ?? (zonesQuery.data?.length === 1 ? zonesQuery.data[0] : undefined)
  const handleStaffSelect = (member: StaffMember) => {
    onEnterFullscreen()
    selectStaff(member)
  }
  return <div className="h-full min-w-0">
    <h1 className="sr-only">{t`Table ordering`}</h1>
    {fullscreenError && <p role="alert"
      className="fixed top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] right-3 z-[80] max-w-sm rounded-md border bg-background p-3 text-sm text-destructive">
      {fullscreenError}
    </p>}
    <Dialog.Root open={!staff} disablePointerDismissal onOpenChange={(_, details) => details.cancel()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-[70] max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-5 overflow-auto overscroll-contain rounded-2xl border bg-card p-6 shadow-xl outline-none">
          <Dialog.Title className="text-xl font-semibold">{t`Who is taking orders?`}</Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground">
            {t`Select yourself to unlock this page. After one minute without activity, you must select a staff member again.`}
          </Dialog.Description>
          {staffQuery.isError ? <div className="space-y-3">
            <p role="alert">{t`Could not load staff members or zones.`}</p>
            <Button variant="outline" onClick={() => void staffQuery.refetch()}>{t`Try again`}</Button>
          </div> : !staffQuery.data ? <p>{t`Loading…`}</p> : staffQuery.data.length === 0
            ? <p role="alert">{t`No active staff members are available.`}</p>
            : <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {staffQuery.data.map((member) => <li key={member.id} className="min-w-0">
                <Button variant="outline" className="h-auto min-h-32 w-full flex-col gap-3 rounded-2xl px-3 py-4 whitespace-normal"
                  aria-label={`${getUserName(member)} (${member.email})`} onClick={() => handleStaffSelect(member)}>
                  <UserAvatar user={member} className="size-14 text-xl" />
                  <span className="w-full wrap-anywhere text-center text-sm">{getUserName(member)}</span>
                  <span className="w-full wrap-anywhere text-center text-xs text-muted-foreground">{member.email}</span>
                </Button>
              </li>)}
            </ul>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
    {staffQuery.isError || zonesQuery.isError ? <div className="space-y-3">
      <p role="alert">{t`Could not load staff members or zones.`}</p>
      <Button variant="outline" onClick={() => { void staffQuery.refetch(); void zonesQuery.refetch() }}>{t`Try again`}</Button>
    </div> : !staffQuery.data || !zonesQuery.data ? <p>{t`Loading…`}</p> : zonesQuery.data.length === 0 ? <p>{t`Create a zone and place its tables before taking orders.`}</p>
      : !zone ? <div className="space-y-3">
        <p>{t`No primary zone is configured. Choose a zone to start.`}</p>
        <Label htmlFor="initial-ordering-zone">{t`Zone`}</Label>
        <Select items={zoneOptions} value={zoneId === undefined ? null : String(zoneId)}
          onValueChange={(value) => { if (value !== null) setZoneId(Number(value)) }}>
          <SelectTrigger id="initial-ordering-zone" className="w-full">
            <SelectValue>{t`Select a zone`}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {zoneOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div> : <OrderingMap zone={zone} zones={zonesQuery.data} staff={staff} staffMembers={staffQuery.data}
        onZoneChange={setZoneId} onStaffChange={selectStaff} />}
  </div>
}

export function OrderingPage() {
  const { t } = useLingui()
  const location = useLocation()
  const [fullscreen, setFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState<string>()
  useEffect(() => {
    function syncFullscreen() {
      const active = document.fullscreenElement === document.documentElement
      setFullscreen(active)
      if (active) setFullscreenError(undefined)
    }
    syncFullscreen()
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])
  const enterFullscreen = useCallback(async () => {
    if (document.fullscreenElement === document.documentElement) return
    setFullscreenError(undefined)
    const root = document.documentElement
    if (!root.requestFullscreen) {
      setFullscreenError(t`Browser fullscreen is unavailable. The ordering page is still usable in this window.`)
      return
    }
    try {
      await root.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      setFullscreenError(t`Browser fullscreen is unavailable. The ordering page is still usable in this window.`)
    }
  }, [t])
  const toggleFullscreen = useCallback(async () => {
    setFullscreenError(undefined)
    if (document.fullscreenElement !== document.documentElement) {
      await enterFullscreen()
      return
    }
    try {
      await document.exitFullscreen()
    } catch {
      setFullscreenError(t`Could not exit browser fullscreen. Try again or press Escape.`)
    }
  }, [enterFullscreen, t])
  const fullscreenControl = <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11 bg-background"
    aria-label={fullscreen ? t`Exit fullscreen` : t`Enter fullscreen`}
    title={fullscreen ? t`Exit fullscreen` : t`Enter fullscreen`} onClick={() => void toggleFullscreen()}>
    {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
  </Button>
  return <RequireAuth><StoreLayout immersive fullscreenControl={fullscreenControl}>
    <OrderingContent key={location.key} onEnterFullscreen={() => { void enterFullscreen() }} fullscreenError={fullscreenError} />
  </StoreLayout></RequireAuth>
}
