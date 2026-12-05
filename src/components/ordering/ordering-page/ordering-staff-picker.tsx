import { Dialog } from '@base-ui/react/dialog'
import { useLingui } from '@lingui/react/macro'

import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/users/user-avatar'
import type { StaffMember } from '@/features/ordering/domain/ordering'
import { getUserName } from '@/features/users/domain/user-profile'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

export function OrderingStaffPicker({
  staffMembers,
  isError,
  onRetry,
  onSelect,
  hasSelectedStaff,
}: {
  staffMembers?: StaffMember[]
  isError: boolean
  onRetry: () => void
  onSelect: (member: StaffMember) => void
  hasSelectedStaff: boolean
}) {
  const { t } = useLingui()
  return (
    <Dialog.Root
      open={!hasSelectedStaff}
      disablePointerDismissal
      onOpenChange={(_, details) => details.cancel()}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm" />
        <Dialog.Popup className="bg-card fixed top-1/2 left-1/2 z-[70] max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-5 overflow-auto overscroll-contain rounded-2xl border p-6 shadow-xl outline-none">
          <Dialog.Title className="text-xl font-semibold">{t`Who is taking orders?`}</Dialog.Title>
          <Dialog.Description className="text-muted-foreground text-sm">
            {t`Select yourself to unlock this page. After one minute without activity, you must select a staff member again.`}
          </Dialog.Description>
          {isError ? (
            <div className="space-y-3">
              <p role="alert">{t`Could not load staff members or zones.`}</p>
              <Button
                variant="outline"
                onClick={onRetry}
              >{t`Try again`}</Button>
            </div>
          ) : !staffMembers ? (
            <p>{t`Loading…`}</p>
          ) : !isNotEmptyArray(staffMembers) ? (
            <p role="alert">{t`No active staff members are available.`}</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {staffMembers.map(member => (
                <li
                  key={member.id}
                  className="min-w-0"
                >
                  <Button
                    variant="outline"
                    className="h-auto min-h-32 w-full flex-col gap-3 rounded-2xl px-3 py-4 whitespace-normal"
                    aria-label={`${getUserName(member)} (${member.email})`}
                    onClick={() => onSelect(member)}
                  >
                    <UserAvatar
                      user={member}
                      className="size-14 text-xl"
                    />
                    <span className="w-full text-center text-sm wrap-anywhere">
                      {getUserName(member)}
                    </span>
                    <span className="text-muted-foreground w-full text-center text-xs wrap-anywhere">
                      {member.email}
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
