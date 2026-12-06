import { msg } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { createColumnHelper } from '@tanstack/react-table'
import { useMemo } from 'react'

import { DateCell, PriceCell } from '@/components/products/products-table-cells'
import type { tableFeatureSet } from '@/components/table/features'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Category, Subcategory } from '@/features/products/domain/catalog-types'
import type { Product } from '@/features/products/domain/product'
import { localizedName } from '@/lib/localized-name'
import { isNil } from '@/utils/is-nil'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

export type ProductTableRow = Product & { isPending?: boolean }

const columnHelper = createColumnHelper<typeof tableFeatureSet, ProductTableRow>()

type PriceRange = { minPrice: string; maxPrice: string }

function getTextFilterValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function getTextFilterValues(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

function getPriceRange(value: unknown): PriceRange {
  if (typeof value !== 'object' || isNil(value)) return { minPrice: '', maxPrice: '' }

  return {
    minPrice: 'minPrice' in value && typeof value.minPrice === 'string' ? value.minPrice : '',
    maxPrice: 'maxPrice' in value && typeof value.maxPrice === 'string' ? value.maxPrice : '',
  }
}

type ProductColumnOptions = {
  categories: Category[]
  subcategories: Subcategory[]
  onCategoryChange: () => void
  onEditProduct: (product: Product) => void
  onArchiveProduct: (product: Product) => void
}

export function useProductColumns({
  categories,
  subcategories,
  onCategoryChange,
  onEditProduct,
  onArchiveProduct,
}: ProductColumnOptions) {
  const { i18n } = useLingui()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor('name', {
          header: () => <Trans>Name</Trans>,
          enableHiding: false,
          cell: ({ row }) => (
            <div className="flex min-w-0 flex-col">
              <span className="font-medium">
                {localizedName(row.original.name, row.original.nameEs, i18n.locale)}
              </span>
              {row.original.isPending && (
                <span
                  role="status"
                  className="text-muted-foreground text-xs"
                >
                  <Trans>Creating product…</Trans>
                </span>
              )}
              {row.original.description && (
                <span className="text-muted-foreground line-clamp-1 text-xs">
                  {row.original.description}
                </span>
              )}
            </div>
          ),
          meta: {
            showFilter: false,
            Filter: ({ header, inputRef }) => (
              <Input
                ref={inputRef}
                type="search"
                placeholder={i18n._(msg`Name, SKU or description`)}
                aria-label={i18n._(msg`Search products`)}
                value={getTextFilterValue(header.column.getFilterValue())}
                onChange={event =>
                  header.column.setFilterValue(event.currentTarget.value || undefined)
                }
              />
            ),
          },
        }),
        columnHelper.accessor('sku', {
          header: () => <Trans>SKU</Trans>,
          cell: ({ cell }) => <span className="font-mono text-xs">{cell.getValue()}</span>,
        }),
        columnHelper.accessor('categoryName', {
          id: 'category',
          header: () => <Trans>Category</Trans>,
          cell: ({ row }) => (
            <Badge variant="secondary">
              {localizedName(row.original.categoryName, row.original.categoryNameEs, i18n.locale)}
            </Badge>
          ),
          meta: {
            showFilter: false,
            Filter: ({ header }) => {
              const selected = getTextFilterValues(header.column.getFilterValue())
              const chosen = categories.filter(category => selected.includes(String(category.id)))
              return (
                <Select
                  multiple
                  value={selected}
                  onValueChange={values => {
                    header.column.setFilterValue(isNotEmptyArray(values) ? values : undefined)
                    onCategoryChange()
                  }}
                >
                  <SelectTrigger
                    className="w-full"
                    aria-label={i18n._(msg`Filter by category`)}
                  >
                    <SelectValue>
                      {!isNotEmptyArray(chosen) ? (
                        <span className="text-muted-foreground">{i18n._(msg`All`)}</span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {chosen.map(category => (
                            <Badge
                              key={category.id}
                              variant="secondary"
                            >
                              {localizedName(category.name, category.nameEs, i18n.locale)}
                            </Badge>
                          ))}
                        </span>
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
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
              )
            },
          },
        }),
        columnHelper.accessor('subcategoryName', {
          id: 'subcategory',
          header: () => <Trans>Subcategory</Trans>,
          cell: ({ row }) =>
            isNil(row.original.subcategoryName) ? (
              <span className="text-muted-foreground">—</span>
            ) : (
              localizedName(
                row.original.subcategoryName,
                row.original.subcategoryNameEs,
                i18n.locale,
              )
            ),
          meta: {
            showFilter: false,
            Filter: ({ header }) => {
              const selected = getTextFilterValues(header.column.getFilterValue())
              const selectedCategories = getTextFilterValues(
                header.column.table.getColumn('category')?.getFilterValue(),
              )
              const availableSubcategories = !isNotEmptyArray(selectedCategories)
                ? subcategories
                : subcategories.filter(subcategory =>
                    selectedCategories.includes(String(subcategory.categoryId)),
                  )
              const chosen = availableSubcategories.filter(subcategory =>
                selected.includes(String(subcategory.id)),
              )
              const subcategoryLabel = (subcategory: Subcategory) => {
                const category = categories.find(item => item.id === subcategory.categoryId)
                const name = localizedName(subcategory.name, subcategory.nameEs, i18n.locale)
                return !isNotEmptyArray(selectedCategories) && category
                  ? `${name} (${localizedName(category.name, category.nameEs, i18n.locale)})`
                  : name
              }

              return (
                <Select
                  multiple
                  value={selected}
                  onValueChange={values =>
                    header.column.setFilterValue(isNotEmptyArray(values) ? values : undefined)
                  }
                >
                  <SelectTrigger
                    className="w-full"
                    aria-label={i18n._(msg`Filter by subcategory`)}
                  >
                    <SelectValue>
                      {!isNotEmptyArray(chosen) ? (
                        <span className="text-muted-foreground">{i18n._(msg`All`)}</span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {chosen.map(subcategory => (
                            <Badge
                              key={subcategory.id}
                              variant="secondary"
                            >
                              {subcategoryLabel(subcategory)}
                            </Badge>
                          ))}
                        </span>
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    {availableSubcategories.map(subcategory => (
                      <SelectItem
                        key={subcategory.id}
                        value={String(subcategory.id)}
                      >
                        {subcategoryLabel(subcategory)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            },
          },
        }),
        columnHelper.accessor('price', {
          header: () => <Trans>Price</Trans>,
          cell: ({ cell }) => <PriceCell value={cell.getValue()} />,
          meta: {
            align: 'right',
            showFilter: false,
            Filter: ({ header }) => {
              const range = getPriceRange(header.column.getFilterValue())
              const update = (key: 'minPrice' | 'maxPrice', nextValue: string) => {
                const nextRange = { ...range, [key]: nextValue }
                header.column.setFilterValue(
                  nextRange.minPrice || nextRange.maxPrice ? nextRange : undefined,
                )
              }

              return (
                <div className="flex min-w-0 gap-1">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    placeholder={i18n._(msg`Min`)}
                    aria-label={i18n._(msg`Minimum price`)}
                    value={range.minPrice ?? ''}
                    onChange={event => update('minPrice', event.currentTarget.value)}
                  />
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    placeholder={i18n._(msg`Max`)}
                    aria-label={i18n._(msg`Maximum price`)}
                    value={range.maxPrice ?? ''}
                    onChange={event => update('maxPrice', event.currentTarget.value)}
                  />
                </div>
              )
            },
          },
        }),
        columnHelper.accessor('created_at', {
          header: () => <Trans>Created</Trans>,
          cell: ({ cell }) => <DateCell value={cell.getValue()} />,
        }),
        columnHelper.display({
          id: 'actions',
          header: () => <Trans>Actions</Trans>,
          size: 176,
          minSize: 176,
          meta: { fillRemainingWidth: true },
          enableHiding: false,
          enableSorting: false,
          enableColumnFilter: false,
          enableResizing: false,
          cell: ({ row }) => (
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={row.original.isPending}
                aria-label={i18n._(
                  msg`Edit product ${localizedName(row.original.name, row.original.nameEs, i18n.locale)}`,
                )}
                onClick={() => onEditProduct(row.original)}
              >
                <Trans>Edit</Trans>
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={row.original.isPending}
                aria-label={i18n._(
                  msg`Archive product ${localizedName(row.original.name, row.original.nameEs, i18n.locale)}`,
                )}
                onClick={() => onArchiveProduct(row.original)}
              >
                <Trans>Archive</Trans>
              </Button>
            </div>
          ),
        }),
      ]),
    [categories, subcategories, onCategoryChange, onEditProduct, onArchiveProduct, i18n],
  )
}
