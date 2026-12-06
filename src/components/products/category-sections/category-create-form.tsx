import { useLingui } from '@lingui/react/macro'
import type { Dispatch, FormEvent, SetStateAction } from 'react'

import { CatalogImageField } from '@/components/products/catalog-image-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getProductErrorStatus } from '@/features/products/application/error-status'
import { isNotBlankString } from '@/utils/is-not-blank-string'

type CategoryCreateFormProps = {
  name: string
  setName: Dispatch<SetStateAction<string>>
  nameEs: string
  setNameEs: Dispatch<SetStateAction<string>>
  imageUrl: string
  setImageUrl: Dispatch<SetStateAction<string>>
  error: unknown
  isError: boolean
  isPending: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export function CategoryCreateForm({
  name,
  setName,
  nameEs,
  setNameEs,
  imageUrl,
  setImageUrl,
  error,
  isError,
  isPending,
  onSubmit,
}: CategoryCreateFormProps) {
  const { t } = useLingui()

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Create category`}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-3"
          onSubmit={onSubmit}
        >
          <Label htmlFor="category-name">{t`Category name (English)`}</Label>
          <Input
            id="category-name"
            value={name}
            onChange={event => setName(event.target.value)}
            maxLength={100}
            required
          />
          <Label htmlFor="category-name-es">{t`Category name (Spanish)`}</Label>
          <Input
            id="category-name-es"
            value={nameEs}
            onChange={event => setNameEs(event.target.value)}
            maxLength={100}
            required
          />
          <CatalogImageField
            id="category-image"
            label={t`Category image URL (optional)`}
            value={imageUrl}
            onChange={setImageUrl}
            disabled={isPending}
          />
          {isError && (
            <p
              role="alert"
              className="text-destructive text-sm"
            >
              {getProductErrorStatus(error) === 422
                ? t`This image was removed to free storage. Upload it again.`
                : getProductErrorStatus(error) === 409
                  ? t`This category already exists.`
                  : getProductErrorStatus(error) === 400
                    ? t`Check the names and use an HTTP or HTTPS image URL without credentials.`
                    : t`Could not create category. Please try again.`}
            </p>
          )}
          <Button
            type="submit"
            disabled={!isNotBlankString(name) || !isNotBlankString(nameEs) || isPending}
          >{t`Create category`}</Button>
        </form>
      </CardContent>
    </Card>
  )
}
