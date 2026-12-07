import { useLingui } from '@lingui/react/macro'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { PermissionList } from '@/components/access/permission-list'
import { PermissionMultiSelect } from '@/components/access/permission-multiselect'
import { RoleList } from '@/components/access/role-list'
import { RequireAuth } from '@/components/auth/require-auth'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoadingStatus } from '@/components/ui/loading-status'
import { Skeleton } from '@/components/ui/skeleton'
import { hasHttpStatus } from '@/features/access/application/http-error'
import {
  useCreatePermission,
  useCreateRole,
  usePermissions,
  useRoles,
} from '@/features/access/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotBlankString } from '@/utils/is-not-blank-string'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

function AccessListSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <LoadingStatus
      label={label}
      className="space-y-3"
    >
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton
          key={index}
          className="h-8 w-full"
        />
      ))}
    </LoadingStatus>
  )
}

function AccessContent() {
  const { t } = useLingui()
  const location = useLocation()
  const [permissionName, setPermissionName] = useState('')
  const [roleName, setRoleName] = useState('')
  const [permissionIds, setPermissionIds] = useState<number[]>([])
  const permissions = usePermissions()
  const roles = useRoles()
  const permissionMutation = useCreatePermission({
    onSuccess: () => {
      setPermissionName('')
    },
  })
  const roleMutation = useCreateRole({
    onSuccess: () => {
      setRoleName('')
      setPermissionIds([])
    },
  })

  const errors = [permissions.error, roles.error, permissionMutation.error, roleMutation.error]
  if (errors.some(error => hasHttpStatus(error, 401))) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }

  const submitPermission = (event: FormEvent) => {
    event.preventDefault()
    if (permissionName.trim()) permissionMutation.mutate(permissionName.trim())
  }
  const submitRole = (event: FormEvent) => {
    event.preventDefault()
    if (roleName.trim() && permissions.isSuccess) {
      roleMutation.mutate({ name: roleName.trim(), permissionIds })
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t`Roles and permissions`}</h1>
        <p className="text-muted-foreground text-sm">{t`Create, edit and delete roles and permissions.`}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t`Create permission`}</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-col gap-3"
              onSubmit={submitPermission}
            >
              <Label htmlFor="permission-name">{t`Permission name`}</Label>
              <Input
                id="permission-name"
                value={permissionName}
                onChange={event => setPermissionName(event.target.value)}
                maxLength={100}
                required
                placeholder="products:read"
              />
              {permissionMutation.isError && (
                <p
                  role="alert"
                  className="text-destructive text-sm"
                >
                  {hasHttpStatus(permissionMutation.error, 409)
                    ? t`This permission already exists.`
                    : t`Could not create permission. Please try again.`}
                </p>
              )}
              <Button
                type="submit"
                disabled={!isNotBlankString(permissionName) || permissionMutation.isPending}
              >{t`Create permission`}</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t`Create role`}</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-col gap-3"
              onSubmit={submitRole}
            >
              <Label htmlFor="role-name">{t`Role name`}</Label>
              <Input
                id="role-name"
                value={roleName}
                onChange={event => setRoleName(event.target.value)}
                maxLength={100}
                required
              />
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">{t`Permissions`}</legend>
                {permissions.isPending && (
                  <div
                    aria-hidden="true"
                    className="space-y-3"
                  >
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                )}
                {permissions.isError && (
                  <p
                    role="alert"
                    className="text-destructive text-sm"
                  >{t`Could not load permissions. Please try again.`}</p>
                )}
                {permissions.isError && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => permissions.refetch()}
                  >{t`Try again`}</Button>
                )}
                {permissions.isSuccess && !isNotEmptyArray(permissions.data) && (
                  <p className="text-muted-foreground text-sm">{t`No permissions yet.`}</p>
                )}
                {permissions.data && (
                  <PermissionMultiSelect
                    permissions={permissions.data}
                    selected={permissionIds}
                    onChange={setPermissionIds}
                  />
                )}
              </fieldset>
              {roleMutation.isError && (
                <p
                  role="alert"
                  className="text-destructive text-sm"
                >
                  {hasHttpStatus(roleMutation.error, 409)
                    ? t`This role already exists.`
                    : t`Could not create role. Please try again.`}
                </p>
              )}
              <Button
                type="submit"
                disabled={
                  !isNotBlankString(roleName) || roleMutation.isPending || !permissions.isSuccess
                }
              >{t`Create role`}</Button>
            </form>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t`Permissions`}</CardTitle>
          </CardHeader>
          <CardContent>
            {permissions.isPending ? (
              <AccessListSkeleton label={t`Loading permissions…`} />
            ) : permissions.isError ? null : !isNotEmptyArray(permissions.data) ? (
              <p className="text-muted-foreground text-sm">{t`No permissions yet.`}</p>
            ) : (
              <PermissionList permissions={permissions.data} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t`Roles`}</CardTitle>
          </CardHeader>
          <CardContent>
            {roles.isPending ? (
              <AccessListSkeleton label={t`Loading roles…`} />
            ) : roles.isError ? (
              <div className="flex flex-col items-start gap-2">
                <p
                  role="alert"
                  className="text-destructive text-sm"
                >{t`Could not load roles. Please try again.`}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => roles.refetch()}
                >{t`Try again`}</Button>
              </div>
            ) : !isNotEmptyArray(roles.data) ? (
              <p className="text-muted-foreground text-sm">{t`No roles yet.`}</p>
            ) : (
              <RoleList
                roles={roles.data}
                permissions={permissions.data ?? []}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export function AccessPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <AccessContent />
      </StoreLayout>
    </RequireAuth>
  )
}
