import { faker } from '@faker-js/faker'

import type { Allergen } from '@/features/allergens/domain/allergen'
import type { Category, ProductsPage, Subcategory } from '@/features/products/domain/catalog-types'
import type { Product } from '@/features/products/domain/product'

let nextProductId = 1
let nextCategoryId = 1
let nextSubcategoryId = 1
let nextAllergenId = 1

// Faker values can repeat; the id suffix keeps names unique so strict-mode
// Playwright locators and findByText queries never match twice.
const unique = (base: string, id: number) => `${base} ${id}`

export const CatalogFactory = {
  createCategory: (overrides: Partial<Category> = {}): Category => {
    const id = overrides.id ?? nextCategoryId++
    return {
      id,
      name: unique(faker.commerce.department(), id),
      nameEs: null,
      imageUrl: null,
      ...overrides,
    }
  },

  createSubcategory: (category: Category, overrides: Partial<Subcategory> = {}): Subcategory => {
    const id = overrides.id ?? nextSubcategoryId++
    return {
      id,
      name: unique(faker.commerce.productAdjective(), id),
      nameEs: null,
      imageUrl: null,
      categoryId: category.id,
      ...overrides,
    }
  },

  createAllergen: (overrides: Partial<Allergen> = {}): Allergen => {
    const id = overrides.id ?? nextAllergenId++
    const name = unique(faker.word.noun(), id)
    return {
      id,
      code: `allergen-${id}`,
      name,
      nameEs: `${name} ES`,
      ...overrides,
    }
  },

  /** Pass `category` (and optionally `subcategory`) to keep relational fields consistent. */
  createProduct: (
    overrides: Partial<Product> & { category?: Category; subcategory?: Subcategory } = {},
  ): Product => {
    const { category, subcategory, ...product } = overrides
    const id = product.id ?? nextProductId++
    const resolvedCategory = category ?? CatalogFactory.createCategory()
    return {
      id,
      name: unique(faker.commerce.productName(), id),
      nameEs: null,
      description: null,
      imageUrl: null,
      sku: `SKU-${id}`,
      categoryId: resolvedCategory.id,
      categoryName: resolvedCategory.name,
      categoryNameEs: resolvedCategory.nameEs,
      subcategoryId: subcategory?.id ?? null,
      subcategoryName: subcategory?.name ?? null,
      subcategoryNameEs: subcategory?.nameEs ?? null,
      price: faker.number.float({ min: 1, max: 50, fractionDigits: 2 }),
      allergenIds: [],
      created_at: faker.date.past().toISOString(),
      ...product,
    }
  },

  createProductsPage: (
    products: Product[],
    overrides: Partial<ProductsPage> = {},
  ): ProductsPage => ({
    data: products,
    total: products.length,
    page: 1,
    pageSize: 100,
    ...overrides,
  }),
}
