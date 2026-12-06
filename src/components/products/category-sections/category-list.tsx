import { useLingui } from '@lingui/react/macro'
import type { FormEvent } from 'react'

import { CatalogImageField } from '@/components/products/catalog-image-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getProductErrorStatus } from '@/features/products/application/error-status'
import type { Category, Subcategory } from '@/features/products/domain/catalog-types'
import { localizedName } from '@/lib/localized-name'
import { isNotBlankString } from '@/utils/is-not-blank-string'

type CategoryListProps = {
  categories?: Category[]
  subcategories?: Subcategory[]
  isPending: boolean
  editingCategory?: Category
  editingCategoryName: string
  setEditingCategoryName: (value: string) => void
  editingCategoryNameEs: string
  setEditingCategoryNameEs: (value: string) => void
  editingCategoryImageUrl: string
  setEditingCategoryImageUrl: (value: string) => void
  categoryUpdateError: unknown
  isCategoryUpdateError: boolean
  isCategoryUpdatePending: boolean
  onStartEditingCategory: (category: Category) => void
  onSubmitCategoryUpdate: (event: FormEvent<HTMLFormElement>) => void
  onCancelCategoryEdit: () => void
  editingSubcategory?: Subcategory
  editingSubcategoryName: string
  setEditingSubcategoryName: (value: string) => void
  editingSubcategoryNameEs: string
  setEditingSubcategoryNameEs: (value: string) => void
  editingSubcategoryImageUrl: string
  setEditingSubcategoryImageUrl: (value: string) => void
  subcategoryUpdateError: unknown
  isSubcategoryUpdateError: boolean
  isSubcategoryUpdatePending: boolean
  onStartEditingSubcategory: (subcategory: Subcategory) => void
  onSubmitSubcategoryUpdate: (event: FormEvent<HTMLFormElement>) => void
  onCancelSubcategoryEdit: () => void
}

export function CategoryList({
  categories,
  subcategories,
  isPending,
  editingCategory,
  editingCategoryName,
  setEditingCategoryName,
  editingCategoryNameEs,
  setEditingCategoryNameEs,
  editingCategoryImageUrl,
  setEditingCategoryImageUrl,
  categoryUpdateError,
  isCategoryUpdateError,
  isCategoryUpdatePending,
  onStartEditingCategory,
  onSubmitCategoryUpdate,
  onCancelCategoryEdit,
  editingSubcategory,
  editingSubcategoryName,
  setEditingSubcategoryName,
  editingSubcategoryNameEs,
  setEditingSubcategoryNameEs,
  editingSubcategoryImageUrl,
  setEditingSubcategoryImageUrl,
  subcategoryUpdateError,
  isSubcategoryUpdateError,
  isSubcategoryUpdatePending,
  onStartEditingSubcategory,
  onSubmitSubcategoryUpdate,
  onCancelSubcategoryEdit,
}: CategoryListProps) {
  const { t, i18n } = useLingui()

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Categories`}</CardTitle>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <p>{t`Loading categories…`}</p>
        ) : categories?.length === 0 ? (
          <p className="text-muted-foreground">{t`No categories yet.`}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {categories?.map(category => (
              <li key={category.id}>
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">
                    {localizedName(category.name, category.nameEs, i18n.locale)}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onStartEditingCategory(category)}
                  >{t`Edit`}</Button>
                </div>
                {editingCategory?.id === category.id && (
                  <form
                    className="my-3 flex flex-col gap-2"
                    onSubmit={onSubmitCategoryUpdate}
                  >
                    <Label
                      htmlFor={`edit-category-name-${category.id}`}
                    >{t`Category name (English)`}</Label>
                    <Input
                      id={`edit-category-name-${category.id}`}
                      value={editingCategoryName}
                      onChange={event => setEditingCategoryName(event.target.value)}
                      maxLength={100}
                      required
                    />
                    <Label
                      htmlFor={`edit-category-name-es-${category.id}`}
                    >{t`Category name (Spanish)`}</Label>
                    <Input
                      id={`edit-category-name-es-${category.id}`}
                      value={editingCategoryNameEs}
                      onChange={event => setEditingCategoryNameEs(event.target.value)}
                      maxLength={100}
                      required
                    />
                    <CatalogImageField
                      id={`edit-category-image-${category.id}`}
                      label={t`Category image URL (optional)`}
                      value={editingCategoryImageUrl}
                      onChange={setEditingCategoryImageUrl}
                      disabled={isCategoryUpdatePending}
                    />
                    {isCategoryUpdateError && (
                      <p
                        role="alert"
                        className="text-destructive text-sm"
                      >
                        {getProductErrorStatus(categoryUpdateError) === 422
                          ? t`This image was removed to free storage. Upload it again.`
                          : getProductErrorStatus(categoryUpdateError) === 400
                            ? t`Check the names and use an HTTP or HTTPS image URL without credentials.`
                            : t`Could not update category. Please try again.`}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        type="submit"
                        disabled={
                          !isNotBlankString(editingCategoryName) ||
                          !isNotBlankString(editingCategoryNameEs) ||
                          isCategoryUpdatePending
                        }
                      >{t`Save`}</Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={onCancelCategoryEdit}
                      >{t`Cancel`}</Button>
                    </div>
                  </form>
                )}
                <ul className="text-muted-foreground mt-2 flex flex-col gap-2 pl-4 text-sm">
                  {subcategories
                    ?.filter(item => item.categoryId === category.id)
                    .map(item => (
                      <li key={item.id}>
                        <div className="flex items-center justify-between gap-3">
                          <span>{localizedName(item.name, item.nameEs, i18n.locale)}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onStartEditingSubcategory(item)}
                          >{t`Edit`}</Button>
                        </div>
                        {editingSubcategory?.id === item.id && (
                          <form
                            className="my-3 flex flex-col gap-2"
                            onSubmit={onSubmitSubcategoryUpdate}
                          >
                            <Label
                              htmlFor={`edit-subcategory-name-${item.id}`}
                            >{t`Subcategory name (English)`}</Label>
                            <Input
                              id={`edit-subcategory-name-${item.id}`}
                              value={editingSubcategoryName}
                              onChange={event => setEditingSubcategoryName(event.target.value)}
                              maxLength={100}
                              required
                            />
                            <Label
                              htmlFor={`edit-subcategory-name-es-${item.id}`}
                            >{t`Subcategory name (Spanish)`}</Label>
                            <Input
                              id={`edit-subcategory-name-es-${item.id}`}
                              value={editingSubcategoryNameEs}
                              onChange={event => setEditingSubcategoryNameEs(event.target.value)}
                              maxLength={100}
                              required
                            />
                            <CatalogImageField
                              id={`edit-subcategory-image-${item.id}`}
                              label={t`Subcategory image URL (optional)`}
                              value={editingSubcategoryImageUrl}
                              onChange={setEditingSubcategoryImageUrl}
                              disabled={isSubcategoryUpdatePending}
                            />
                            {isSubcategoryUpdateError && (
                              <p
                                role="alert"
                                className="text-destructive text-sm"
                              >
                                {getProductErrorStatus(subcategoryUpdateError) === 422
                                  ? t`This image was removed to free storage. Upload it again.`
                                  : getProductErrorStatus(subcategoryUpdateError) === 400
                                    ? t`Check the names and use an HTTP or HTTPS image URL without credentials.`
                                    : t`Could not update subcategory. Please try again.`}
                              </p>
                            )}
                            <div className="flex gap-2">
                              <Button
                                type="submit"
                                disabled={
                                  !isNotBlankString(editingSubcategoryName) ||
                                  !isNotBlankString(editingSubcategoryNameEs) ||
                                  isSubcategoryUpdatePending
                                }
                              >{t`Save`}</Button>
                              <Button
                                type="button"
                                variant="outline"
                                onClick={onCancelSubcategoryEdit}
                              >{t`Cancel`}</Button>
                            </div>
                          </form>
                        )}
                      </li>
                    ))}
                  {subcategories?.every(item => item.categoryId !== category.id) && (
                    <li>{t`No subcategories yet.`}</li>
                  )}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
