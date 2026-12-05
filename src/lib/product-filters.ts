import type { ColumnFiltersState } from '@tanstack/react-table'

import type { ProductsQuery } from '@/lib/products-api'
import { isNil } from '@/utils/is-nil'
import { isNotBlankString } from '@/utils/is-not-blank-string'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

export type ProductFilterValues = {
  search: string
  category: string[]
  subcategory: string[]
  minPrice: string
  maxPrice: string
}

export const emptyFilters: ProductFilterValues = {
  search: '',
  category: [],
  subcategory: [],
  minPrice: '',
  maxPrice: '',
}

function getStringValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function getStringValues(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

export function columnFiltersToProductFilters(
  columnFilters: ColumnFiltersState,
): ProductFilterValues {
  const getValue = (id: string) => columnFilters.find(filter => filter.id === id)?.value
  const price = getValue('price')
  const minPrice =
    typeof price === 'object' && isNotNil(price) && 'minPrice' in price
      ? getStringValue(price.minPrice)
      : ''
  const maxPrice =
    typeof price === 'object' && isNotNil(price) && 'maxPrice' in price
      ? getStringValue(price.maxPrice)
      : ''

  return {
    search: getStringValue(getValue('name')),
    category: getStringValues(getValue('category')),
    subcategory: getStringValues(getValue('subcategory')),
    minPrice,
    maxPrice,
  }
}

function parsePrice(raw: string): number | undefined {
  if (raw.trim() === '') return undefined
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : undefined
}

export function hasInvalidPrice(raw: string): boolean {
  return isNotBlankString(raw) && isNil(parsePrice(raw))
}

export function hasInvalidPriceRange(filters: ProductFilterValues): boolean {
  const min = parsePrice(filters.minPrice)
  const max = parsePrice(filters.maxPrice)
  return (
    hasInvalidPrice(filters.minPrice) ||
    hasInvalidPrice(filters.maxPrice) ||
    (isNotNil(min) && isNotNil(max) && min > max)
  )
}

export function hasActiveFilters(filters: ProductFilterValues): boolean {
  return (
    filters.search !== '' ||
    isNotEmptyArray(filters.category) ||
    isNotEmptyArray(filters.subcategory) ||
    filters.minPrice !== '' ||
    filters.maxPrice !== ''
  )
}

export function toProductsQuery(filters: ProductFilterValues): ProductsQuery {
  return {
    search: filters.search.trim() || undefined,
    category: isNotEmptyArray(filters.category) ? filters.category : undefined,
    subcategory: isNotEmptyArray(filters.subcategory) ? filters.subcategory : undefined,
    minPrice: parsePrice(filters.minPrice),
    maxPrice: parsePrice(filters.maxPrice),
  }
}
