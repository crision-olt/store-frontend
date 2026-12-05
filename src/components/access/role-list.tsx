import { useLingui } from '@lingui/react/macro'
import { useState, type FormEvent } from 'react'

import { PermissionMultiSelect } from '@/components/access/permission-multiselect'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { hasHttpStatus } from '@/features/access/application/http-error'
import type { Permission, Role } from '@/features/access/domain/access'
import { useDeleteRole, useUpdateRole } from '@/features/access/hooks'
import { isNil } from '@/utils/is-nil'
import { isNotBlankString } from '@/utils/is-not-blank-string'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

type Draft = { name: string; permissionIds: number[] }

function RoleRow({ role, permissions }: { role: Role; permissions: Permission[] }) {
  const { t } = useLingui()
  const [draft, setDraft] = useState<Draft | null>(null)
  const update = useUpdateRole({
    onSuccess: () => {
      setDraft(null)
    },
  })
  const remove = useDeleteRole()
  const error = update.error ?? remove.error
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (draft?.name.trim()) update.mutate({ id: role.id, ...draft, name: draft.name.trim() })
  }

  return (
    <li className="flex flex-col gap-2">
      {isNil(draft) ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium break-all">{role.name}</span>
            <div className="flex shrink-0 gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={t`Edit role ${role.name}`}
                onClick={() => {
                  update.reset()
                  remove.reset()
                  setDraft({
                    name: role.name,
                    permissionIds: role.permissions.map(permission => permission.id),
                  })
                }}
              >
                {t`Edit`}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={t`Delete role ${role.name}`}
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm(t`Delete role ${role.name}?`)) remove.mutate(role.id)
                }}
              >
                {t`Delete`}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {!isNotEmptyArray(role.permissions) ? (
              <span className="text-muted-foreground text-sm">{t`No permissions assigned.`}</span>
            ) : (
              role.permissions.map(permission => (
                <Badge
                  key={permission.id}
                  variant="secondary"
                >
                  {permission.name}
                </Badge>
              ))
            )}
          </div>
        </>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={submit}
        >
          <Input
            aria-label={t`Role name`}
            value={draft.name}
            maxLength={100}
            required
            onChange={event => setDraft({ ...draft, name: event.target.value })}
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t`Permissions`}</legend>
            <PermissionMultiSelect
              permissions={permissions}
              selected={draft.permissionIds}
              onChange={permissionIds => setDraft({ ...draft, permissionIds })}
            />
          </fieldset>
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={!isNotBlankString(draft.name) || update.isPending}
            >{t`Save`}</Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDraft(null)}
            >{t`Cancel`}</Button>
          </div>
        </form>
      )}
      {error && (
        <p
          role="alert"
          className="text-destructive text-sm"
        >
          {hasHttpStatus(error, 409)
            ? t`This role is protected, already exists, or is assigned to users.`
            : t`Could not update role. Please try again.`}
        </p>
      )}
    </li>
  )
}

export function RoleList({ roles, permissions }: { roles: Role[]; permissions: Permission[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {roles.map(role => (
        <RoleRow
          key={role.id}
          role={role}
          permissions={permissions}
        />
      ))}
    </ul>
  )
}
