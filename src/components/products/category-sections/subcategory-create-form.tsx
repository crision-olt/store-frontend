import { useLingui } from '@lingui/react/macro'
import type { Dispatch, FormEvent, SetStateAction } from 'react'

import { CatalogImageField } from '@/components/products/catalog-image-field'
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
import { getProductErrorStatus } from '@/features/products/application/error-status'
import type { Category } from '@/features/products/domain/catalog-types'
import { localizedName } from '@/lib/localized-name'
import { isNotBlankString } from '@/utils/is-not-blank-string'

type SubcategoryCreateFormProps = {
  categories?: Category[]
  categoryId: string
  setCategoryId: Dispatch<SetStateAction<string>>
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

export function SubcategoryCreateForm({
  categories,
  categoryId,
  setCategoryId,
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
}: SubcategoryCreateFormProps) {
  const { t, i18n } = useLingui()
  const selectedCategory = categories?.find(category => String(category.id) === categoryId)

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Create subcategory`}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-3"
          onSubmit={onSubmit}
        >
          <Label htmlFor="subcategory-category">{t`Category`}</Label>
          <Select
            value={categoryId || null}
            onValueChange={value => setCategoryId(value ?? '')}
          >
            <SelectTrigger
              id="subcategory-category"
              className="w-full"
            >
              <SelectValue>
                {selectedCategory
                  ? localizedName(selectedCategory.name, selectedCategory.nameEs, i18n.locale)
                  : t`Select a category`}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {categories?.map(category => (
                <SelectItem
                  key={category.id}
                  value={String(category.id)}
                >
                  {localizedName(category.name, category.nameEs, i18n.locale)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Label htmlFor="subcategory-name">{t`Subcategory name (English)`}</Label>
          <Input
            id="subcategory-name"
            value={name}
            onChange={event => setName(event.target.value)}
            maxLength={100}
            required
          />
          <Label htmlFor="subcategory-name-es">{t`Subcategory name (Spanish)`}</Label>
          <Input
            id="subcategory-name-es"
            value={nameEs}
            onChange={event => setNameEs(event.target.value)}
            maxLength={100}
            required
          />
          <CatalogImageField
            id="subcategory-image"
            label={t`Subcategory image URL (optional)`}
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
                  ? t`This subcategory already exists in the selected category.`
                  : getProductErrorStatus(error) === 400
                    ? t`Check the names and use an HTTP or HTTPS image URL without credentials.`
                    : t`Could not create subcategory. Please try again.`}
            </p>
          )}
          <Button
            type="submit"
            disabled={
              !isNotBlankString(name) || !isNotBlankString(nameEs) || !categoryId || isPending
            }
          >{t`Create subcategory`}</Button>
        </form>
      </CardContent>
    </Card>
  )
}
