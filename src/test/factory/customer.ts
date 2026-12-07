import { faker } from '@faker-js/faker'

import type {
  CustomerRequest,
  CustomerSession,
  MenuProduct,
} from '@/features/customer/customer-api'
import type { Category } from '@/features/products/domain/catalog-types'
import { CatalogFactory } from '@/test/factory/catalog'

export type CustomerSessionItem = CustomerSession['items'][number]

let nextMenuProductId = 1
let nextSessionItemId = 1
let nextRequestId = 1

const unique = (base: string, id: number) => `${base} ${id}`

export const CustomerFactory = {
  /** Pass `category` to group several menu products under the same category. */
  createMenuProduct: (
    overrides: Partial<MenuProduct> & { category?: Category } = {},
  ): MenuProduct => {
    const { category, ...product } = overrides
    const id = product.id ?? nextMenuProductId++
    const resolvedCategory = category ?? CatalogFactory.createCategory()
    return {
      id,
      name: unique(faker.commerce.productName(), id),
      nameEs: null,
      description: faker.commerce.productDescription(),
      imageUrl: null,
      categoryId: resolvedCategory.id,
      categoryName: resolvedCategory.name,
      categoryNameEs: resolvedCategory.nameEs,
      subcategoryId: null,
      subcategoryName: null,
      subcategoryNameEs: null,
      price: faker.number.float({ min: 1, max: 50, fractionDigits: 2 }),
      ...product,
    }
  },

  createSessionItem: (
    overrides: Partial<CustomerSessionItem> & { product?: MenuProduct } = {},
  ): CustomerSessionItem => {
    const { product, ...item } = overrides
    const id = item.id ?? nextSessionItemId++
    return {
      id,
      productId: product?.id ?? nextMenuProductId++,
      name: product?.name ?? unique(faker.commerce.productName(), id),
      nameEs: product?.nameEs ?? null,
      unitPriceCents: Math.round((product?.price ?? faker.number.float({ min: 1, max: 50 })) * 100),
      quantity: 1,
      paidQuantity: 0,
      ...item,
    }
  },

  /** Totals derive from `items` unless explicitly overridden. */
  createSession: (overrides: Partial<CustomerSession> = {}): CustomerSession => {
    const items = overrides.items ?? []
    const totalCents = items.reduce((total, item) => total + item.quantity * item.unitPriceCents, 0)
    const tableNumber = overrides.tableNumber ?? faker.number.int({ min: 1, max: 50 })
    return {
      tableNumber,
      tableName: `Table ${tableNumber}`,
      openedAt: faker.date.recent().toISOString(),
      state: 'open',
      items,
      totalCents,
      paidCents: 0,
      balanceCents: totalCents,
      ...overrides,
    }
  },

  createRequest: (
    overrides: Partial<CustomerRequest> & { product?: MenuProduct } = {},
  ): CustomerRequest => {
    const { product, ...request } = overrides
    const id = request.id ?? nextRequestId++
    return {
      id,
      tableNumber: faker.number.int({ min: 1, max: 50 }),
      productId: product?.id ?? nextMenuProductId++,
      name: product?.name ?? unique(faker.commerce.productName(), id),
      nameEs: product?.nameEs ?? null,
      unitPriceCents: Math.round((product?.price ?? faker.number.float({ min: 1, max: 50 })) * 100),
      quantity: 1,
      status: 'pending',
      createdAt: faker.date.recent().toISOString(),
      ...request,
    }
  },
}
