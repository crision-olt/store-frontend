import { useLingui } from '@lingui/react/macro'
import { Check } from 'lucide-react'
import { useCallback } from 'react'

import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/users/user-avatar'
import type { StaffMember } from '@/features/ordering/domain/ordering'
import { getUserName } from '@/features/users/domain/user-profile'

export function OrderingMapStaffSelector({
  staff,
  staffMembers,
  onStaffChange,
}: {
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
  return (
    <div
      role="group"
      aria-label={t`Staff members`}
      className="flex w-full max-w-full min-w-0 items-center gap-2 overflow-x-auto p-1 sm:w-auto sm:flex-1"
    >
      {staffMembers.map(member => (
        <Button
          key={member.id}
          type="button"
          variant="ghost"
          ref={staff?.id === member.id ? revealSelectedStaff : undefined}
          className="aria-pressed:bg-accent aria-pressed:text-accent-foreground size-11 shrink-0 rounded-full p-0 focus-visible:ring-inset"
          aria-label={`${getUserName(member)} (${member.email})`}
          aria-pressed={staff?.id === member.id}
          disabled={!staff}
          onClick={() => onStaffChange(member)}
        >
          <span className="relative">
            <UserAvatar
              user={member}
              className="size-8 text-sm"
            />
            {staff?.id === member.id && (
              <span className="bg-primary text-primary-foreground absolute -right-1 -bottom-1 rounded-full p-0.5">
                <Check
                  aria-hidden="true"
                  className="size-3"
                />
              </span>
            )}
          </span>
        </Button>
      ))}
    </div>
  )
}
