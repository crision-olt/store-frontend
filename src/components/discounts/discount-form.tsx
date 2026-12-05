import { useLingui } from '@lingui/react/macro'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Discount, DiscountInput, DiscountRole } from '@/features/discounts/domain/discount'
import { isDiscountAmountValid } from '@/features/discounts/domain/discount-rules'
import { isNotBlankString } from '@/utils/is-not-blank-string'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

export function DiscountForm({
  discount,
  roles,
  saving,
  error,
  onCancel,
  onSave,
}: {
  discount?: Discount
  roles: DiscountRole[]
  saving: boolean
  error: unknown
  onCancel: () => void
  onSave: (input: DiscountInput) => void
}) {
  const { t } = useLingui()
  const [name, setName] = useState(discount?.name ?? '')
  const [nameEs, setNameEs] = useState(discount?.nameEs ?? '')
  const [kind, setKind] = useState<DiscountInput['kind']>(discount?.kind ?? 'percentage')
  const [amount, setAmount] = useState(discount ? String(discount.amount) : '')
  const [roleIds, setRoleIds] = useState<number[]>(discount?.roleIds ?? [])
  const value = Number(amount)
  const validAmount = isDiscountAmountValid(kind, amount)
  const roleSet = new Set(roles.map(role => role.id))
  const valid =
    isNotBlankString(name) &&
    isNotBlankString(nameEs) &&
    validAmount &&
    isNotEmptyArray(roleIds) &&
    roleIds.every(id => roleSet.has(id))

  const toggleRole = (id: number) =>
    setRoleIds(previous =>
      previous.includes(id) ? previous.filter(selectedId => selectedId !== id) : [...previous, id],
    )

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (valid && !saving)
      onSave({
        name: name.trim(),
        nameEs: nameEs.trim(),
        kind,
        amount: value,
        roleIds,
      })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{discount ? t`Edit discount` : t`Create discount`}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit}>
          <fieldset
            disabled={saving}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="discount-name">{t`Name (English)`}</Label>
              <Input
                id="discount-name"
                required
                maxLength={100}
                value={name}
                onChange={event => setName(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="discount-name-es">{t`Name (Spanish)`}</Label>
              <Input
                id="discount-name-es"
                required
                maxLength={100}
                value={nameEs}
                onChange={event => setNameEs(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="discount-kind">{t`Discount type`}</Label>
              <Select
                value={kind}
                disabled={saving}
                onValueChange={next => {
                  if (isNotNil(next) && next !== kind) {
                    setKind(next)
                    setAmount('')
                  }
                }}
              >
                <SelectTrigger
                  id="discount-kind"
                  className="w-full"
                >
                  <SelectValue>
                    {kind === 'percentage' ? t`Percentage` : t`Fixed amount`}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">{t`Percentage`}</SelectItem>
                  <SelectItem value="fixed_amount">{t`Fixed amount`}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="discount-amount">
                {kind === 'percentage' ? t`Discount (%)` : t`Discount amount (€)`}
              </Label>
              <Input
                id="discount-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={kind === 'percentage' ? 100 : 99999999.99}
                required
                value={amount}
                onChange={event => setAmount(event.target.value)}
              />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">{t`Roles allowed to use this discount`}</legend>
              {!isNotEmptyArray(roles) ? (
                <p className="text-muted-foreground text-sm">
                  {t`No roles exist yet.`}{' '}
                  <Link
                    className="underline underline-offset-4"
                    to="/access"
                  >{t`Create a role`}</Link>
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {roles.map(role => (
                    <label
                      key={role.id}
                      className="flex min-h-9 items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        className="accent-primary size-4"
                        checked={roleIds.includes(role.id)}
                        onChange={() => toggleRole(role.id)}
                      />
                      {role.name}
                    </label>
                  ))}
                </div>
              )}
              {!isNotEmptyArray(roleIds) && isNotEmptyArray(roles) && (
                <p className="text-muted-foreground text-sm">{t`Select at least one role.`}</p>
              )}
            </fieldset>
            <p className="text-muted-foreground text-sm">{t`This discount applies to the invoice total, regardless of purchased products.`}</p>
            {error ? (
              <p
                role="alert"
                className="text-destructive text-sm"
              >{t`Could not save this discount. Check the amount and selected roles, then try again.`}</p>
            ) : null}
            <div className="flex justify-end gap-2">
              {discount && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCancel}
                >{t`Cancel`}</Button>
              )}
              <Button
                type="submit"
                disabled={!valid || saving}
              >
                {saving ? t`Saving…` : discount ? t`Save` : t`Create discount`}
              </Button>
            </div>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  )
}
