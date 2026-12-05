import { useLingui } from '@lingui/react/macro'
import { useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Role } from '@/features/access/domain/access'
import { hasHttpStatus } from '@/features/users/application/http-error'
import type { UserInput } from '@/features/users/domain/user'
import { userColors, type UserProfile } from '@/features/users/domain/user-profile'
import { isNil } from '@/utils/is-nil'
import { isNotBlankString } from '@/utils/is-not-blank-string'

type Props = {
  idPrefix: string
  roles: Role[]
  initial?: { email: string; roleId: number } & UserProfile
  passwordRequired: boolean
  submitLabel: string
  pending: boolean
  error: unknown
  onSubmit: (input: UserInput) => void
  onCancel?: () => void
}

export function UserForm({
  idPrefix,
  roles,
  initial,
  passwordRequired,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const { t } = useLingui()
  const [email, setEmail] = useState(initial?.email ?? '')
  const [firstName, setFirstName] = useState(initial?.firstName ?? '')
  const [lastName, setLastName] = useState(initial?.lastName ?? '')
  const [color, setColor] = useState<UserProfile['color']>(initial?.color ?? userColors.black)
  const [password, setPassword] = useState('')
  const [roleId, setRoleId] = useState<number | null>(initial?.roleId ?? null)
  const selectedRole = roles.find(role => role.id === roleId)
  const colors = [
    { value: userColors.black, label: t`Black` },
    { value: userColors.slate, label: t`Slate` },
    { value: userColors.blue, label: t`Blue` },
    { value: userColors.teal, label: t`Teal` },
    { value: userColors.green, label: t`Green` },
    { value: userColors.amber, label: t`Amber` },
    { value: userColors.rose, label: t`Rose` },
    { value: userColors.purple, label: t`Purple` },
    { value: userColors.terracotta, label: t`Terracotta` },
  ]
  const selectedColor = colors.find(option => option.value === color)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isNil(roleId) || !isNotBlankString(firstName)) return
    onSubmit({
      email: email.trim(),
      roleId,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      color,
      ...(password ? { password } : {}),
    })
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={submit}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-first-name`}>{t`First name`}</Label>
          <Input
            id={`${idPrefix}-first-name`}
            value={firstName}
            maxLength={100}
            required
            autoComplete="given-name"
            onChange={event => setFirstName(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-last-name`}>{t`Last name`}</Label>
          <Input
            id={`${idPrefix}-last-name`}
            value={lastName}
            maxLength={100}
            autoComplete="family-name"
            onChange={event => setLastName(event.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-color`}>{t`Color`}</Label>
        <Select
          value={color}
          onValueChange={value => {
            if (value) setColor(value)
          }}
        >
          <SelectTrigger
            id={`${idPrefix}-color`}
            className="w-full"
          >
            <SelectValue>
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-full border"
                style={{ backgroundColor: color }}
              />
              {selectedColor?.label}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {colors.map(option => (
              <SelectItem
                key={option.value}
                value={option.value}
              >
                <span
                  aria-hidden="true"
                  className="size-4 shrink-0 rounded-full border"
                  style={{ backgroundColor: option.value }}
                />
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-email`}>{t`Email`}</Label>
        <Input
          id={`${idPrefix}-email`}
          type="email"
          value={email}
          maxLength={255}
          required
          autoComplete="off"
          onChange={event => setEmail(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-password`}>
          {passwordRequired ? t`Password` : t`New password (optional)`}
        </Label>
        <Input
          id={`${idPrefix}-password`}
          type="password"
          value={password}
          minLength={8}
          maxLength={72}
          required={passwordRequired}
          autoComplete="new-password"
          onChange={event => setPassword(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-role`}>{t`Role`}</Label>
        <Select
          value={isNil(roleId) ? null : String(roleId)}
          onValueChange={value => setRoleId(value ? Number(value) : null)}
        >
          <SelectTrigger
            id={`${idPrefix}-role`}
            className="w-full"
          >
            <SelectValue>{selectedRole?.name ?? t`Select a role`}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {roles.map(role => (
              <SelectItem
                key={role.id}
                value={String(role.id)}
              >
                {role.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {error ? (
        <p
          role="alert"
          className="text-destructive text-sm"
        >
          {hasHttpStatus(error, 409)
            ? t`A user with this email already exists.`
            : hasHttpStatus(error, 400)
              ? t`Check the name, surname, color, email, password (8 to 72 characters) and role.`
              : t`Could not save the user. Please try again.`}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={
            pending || isNil(roleId) || !isNotBlankString(email) || !isNotBlankString(firstName)
          }
        >
          {submitLabel}
        </Button>
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
          >{t`Cancel`}</Button>
        )}
      </div>
    </form>
  )
}
