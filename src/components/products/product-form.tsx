import { Dialog } from '@base-ui/react/dialog'
import { useLingui } from '@lingui/react/macro'
import { useState, type FormEvent } from 'react'

import { CatalogImageField } from '@/components/products/catalog-image-field'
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
import type { Allergen } from '@/features/allergens/domain/allergen'
import { getProductErrorStatus } from '@/features/products/application/error-status'
import type { Category, Subcategory } from '@/features/products/domain/catalog-types'
import type { Product, ProductInput } from '@/features/products/domain/product'
import { localizedName } from '@/lib/localized-name'
import { isNil } from '@/utils/is-nil'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

export function ProductForm({
  categories,
  subcategories,
  allergens,
  initial,
  editing,
  pending,
  error,
  onSubmit,
}: {
  categories: Category[]
  subcategories: Subcategory[]
  allergens: Allergen[]
  initial: Product | ProductInput | undefined
  editing: boolean
  pending: boolean
  error: unknown
  onSubmit: (input: ProductInput) => void
}) {
  const { t, i18n } = useLingui()
  const [categoryId, setCategoryId] = useState<number | null>(initial?.categoryId ?? null)
  const [subcategoryId, setSubcategoryId] = useState<number | null>(initial?.subcategoryId ?? null)
  const [allergenIds, setAllergenIds] = useState(initial?.allergenIds ?? [])
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '')
  const allergenName = (allergen: Allergen) =>
    localizedName(allergen.name, allergen.nameEs, i18n.locale)
  const selectedCategory = categories.find(category => category.id === categoryId)
  const selectedSubcategory = subcategories.find(subcategory => subcategory.id === subcategoryId)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending || isNil(categoryId)) return
    const data = new FormData(event.currentTarget)
    onSubmit({
      name: String(data.get('name')).trim(),
      nameEs: String(data.get('nameEs')).trim(),
      sku: String(data.get('sku')).trim(),
      description: String(data.get('description')).trim() || null,
      categoryId,
      subcategoryId,
      price: Number(data.get('price')),
      allergenIds,
      ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : editing ? { imageUrl: null } : {}),
    })
  }

  return (
    <form
      onSubmit={submit}
      className="mt-5"
    >
      <fieldset
        disabled={pending}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="product-name">{t`Name (English)`}</Label>
          <Input
            id="product-name"
            name="name"
            defaultValue={initial?.name}
            required
            maxLength={255}
            pattern={'.*\\S.*'}
            autoComplete="off"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="product-name-es">{t`Name (Spanish)`}</Label>
          <Input
            id="product-name-es"
            name="nameEs"
            defaultValue={initial?.nameEs ?? ''}
            required
            maxLength={255}
            pattern={'.*\\S.*'}
            autoComplete="off"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="product-sku">{t`SKU`}</Label>
          <Input
            id="product-sku"
            name="sku"
            defaultValue={initial?.sku}
            required
            maxLength={64}
            pattern={'.*\\S.*'}
            autoComplete="off"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="product-description">{t`Description (optional)`}</Label>
          <textarea
            id="product-description"
            name="description"
            defaultValue={initial?.description ?? ''}
            maxLength={2000}
            rows={3}
            className="border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 w-full resize-y rounded-lg border bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:ring-3"
          />
        </div>
        <CatalogImageField
          id="product-image"
          label={t`Product image URL (optional)`}
          value={imageUrl}
          onChange={setImageUrl}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="product-category">{t`Category`}</Label>
            <Select
              value={isNil(categoryId) ? null : String(categoryId)}
              disabled={pending}
              onValueChange={value => {
                setCategoryId(value ? Number(value) : null)
                setSubcategoryId(null)
              }}
            >
              <SelectTrigger
                id="product-category"
                className="w-full"
              >
                <SelectValue>
                  {selectedCategory
                    ? localizedName(selectedCategory.name, selectedCategory.nameEs, i18n.locale)
                    : t`Select a category`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {categories.map(category => (
                  <SelectItem
                    key={category.id}
                    value={String(category.id)}
                  >
                    {localizedName(category.name, category.nameEs, i18n.locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="product-subcategory">{t`Subcategory (optional)`}</Label>
            <Select
              value={isNil(subcategoryId) ? '' : String(subcategoryId)}
              disabled={pending || isNil(categoryId)}
              onValueChange={value => setSubcategoryId(value ? Number(value) : null)}
            >
              <SelectTrigger
                id="product-subcategory"
                className="w-full"
              >
                <SelectValue>
                  {selectedSubcategory
                    ? localizedName(
                        selectedSubcategory.name,
                        selectedSubcategory.nameEs,
                        i18n.locale,
                      )
                    : t`None`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t`None`}</SelectItem>
                {subcategories
                  .filter(subcategory => subcategory.categoryId === categoryId)
                  .map(subcategory => (
                    <SelectItem
                      key={subcategory.id}
                      value={String(subcategory.id)}
                    >
                      {localizedName(subcategory.name, subcategory.nameEs, i18n.locale)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="product-price">{t`Price`}</Label>
            <Input
              id="product-price"
              name="price"
              type="number"
              defaultValue={initial?.price}
              min={0}
              max={99999999.99}
              step="0.01"
              required
            />
          </div>
        </div>
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">{t`Allergens (optional)`}</legend>
          <div className="grid gap-x-4 sm:grid-cols-2">
            {allergens.map(allergen => (
              <label
                key={allergen.id}
                className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  name="allergenIds"
                  value={allergen.id}
                  className="accent-primary size-4 shrink-0"
                  checked={allergenIds.includes(allergen.id)}
                  onChange={event =>
                    setAllergenIds(ids =>
                      event.target.checked
                        ? [...ids, allergen.id]
                        : ids.filter(id => id !== allergen.id),
                    )
                  }
                />
                {allergenName(allergen)}
              </label>
            ))}
          </div>
        </fieldset>
        {!isNotEmptyArray(categories) && (
          <p
            role="alert"
            className="text-muted-foreground text-sm"
          >{t`Create a category on the Categories page before adding products.`}</p>
        )}
        {error ? (
          <p
            role="alert"
            className="text-destructive text-sm"
          >
            {getProductErrorStatus(error) === 422
              ? t`This image was removed to free storage. Upload it again.`
              : getProductErrorStatus(error) === 409
                ? t`A product with this SKU already exists.`
                : getProductErrorStatus(error) === 400
                  ? t`Check the product details, category, and allergens, then try again.`
                  : editing && getProductErrorStatus(error) === 404
                    ? t`This product no longer exists.`
                    : editing
                      ? t`Could not save the product. Please try again.`
                      : t`Could not create the product. Please try again.`}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Dialog.Close
            render={
              <Button
                type="button"
                variant="outline"
              />
            }
          >{t`Cancel`}</Dialog.Close>
          <Button
            type="submit"
            disabled={pending || isNil(categoryId)}
          >
            {editing
              ? pending
                ? t`Saving…`
                : t`Save`
              : pending
                ? t`Creating product…`
                : t`Create product`}
          </Button>
        </div>
      </fieldset>
    </form>
  )
}
