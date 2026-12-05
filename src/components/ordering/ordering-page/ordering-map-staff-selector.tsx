import { useLingui } from '@lingui/react/macro'
import { Check } from 'lucide-react'
import { useCallback } from 'react'
import { Button } from '@/components/ui/button'
import type { StaffMember } from '@/features/ordering/domain/ordering'
import { UserAvatar } from '@/components/users/user-avatar'
import { getUserName } from '@/features/users/domain/user-profile'

export function OrderingMapStaffSelector({ staff, staffMembers, onStaffChange }: {
  staff?: StaffMember
  staffMembers: StaffMember[]
  onStaffChange: (member: StaffMember) => void
}) {
  const { t } = useLingui()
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
  return <div role="group" aria-label={t`Staff members`}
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
}
