import { Dialog } from '@base-ui/react/dialog'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { UserForm } from '@/components/users/user-form'
import type { Role } from '@/features/access/domain/access'
import { hasHttpStatus } from '@/features/users/application/http-error'
import type { User } from '@/features/users/domain/user'
import { useBlockUser, useUnblockUser, useUpdateUser } from '@/features/users/hooks'

export function UserActions({ user, roles }: { user: User; roles: Role[] }) {
  const { t } = useLingui()
  const [editing, setEditing] = useState(false)
  const update = useUpdateUser({
    onSuccess: () => {
      setEditing(false)
    },
  })
  const block = useBlockUser()
  const unblock = useUnblockUser()
  const toggleBlock = user.blocked ? unblock : block
  const confirmBlock = () => {
    if (
      user.blocked ||
      window.confirm(
        t`Block ${user.email}? Their session will be closed immediately and they will not be able to sign in.`,
      )
    ) {
      toggleBlock.mutate(user.id)
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-end gap-2">
        <Dialog.Root
          open={editing}
          onOpenChange={open => {
            if (update.isPending) return
            if (open) {
              update.reset()
              block.reset()
              unblock.reset()
            }
            setEditing(open)
          }}
        >
          <Dialog.Trigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
              />
            }
            aria-label={t`Edit user ${user.email}`}
          >
            {t`Edit`}
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
            <Dialog.Popup className="bg-background text-foreground fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-xl border p-6 shadow-lg outline-none">
              <Dialog.Title className="text-lg font-semibold">{t`Edit user`}</Dialog.Title>
              <UserForm
                idPrefix={`user-${user.id}`}
                roles={roles}
                initial={{ ...user, roleId: user.role.id }}
                passwordRequired={false}
                submitLabel={t`Save`}
                pending={update.isPending}
                error={update.error}
                onSubmit={input => update.mutate({ id: user.id, input })}
                onCancel={() => setEditing(false)}
              />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={toggleBlock.isPending}
          aria-label={user.blocked ? t`Unblock user ${user.email}` : t`Block user ${user.email}`}
          onClick={confirmBlock}
        >
          {user.blocked ? t`Unblock` : t`Block`}
        </Button>
      </div>
      {toggleBlock.isError && (
        <p
          role="alert"
          className="text-destructive text-sm"
        >
          {hasHttpStatus(toggleBlock.error, 409)
            ? t`You cannot block your own account.`
            : t`Could not change the user status. Please try again.`}
        </p>
      )}
    </div>
  )
}
