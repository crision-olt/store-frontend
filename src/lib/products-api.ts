import { z } from 'zod'

import {
  SORTABLE_COLUMNS,
  type CategoryInput,
  type ProductsQuery,
} from '@/features/products/domain/catalog-types'
import type { Product, ProductInput } from '@/features/products/domain/product'
import { resolveServiceUrl } from '@/lib/http'
import { isImageUrl } from '@/lib/image-url'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

export type { Product, ProductInput } from '@/features/products/domain/product'
export type {
  Category,
  ProductsPage,
  ProductsQuery,
  SortableColumn,
  Subcategory,
} from '@/features/products/domain/catalog-types'

const productSchema = z.object({
  id: z.number(),
  name: z.string(),
  nameEs: z.string().nullable(),
  description: z.string().nullable(),
  imageUrl: z.string().refine(isImageUrl, 'Invalid image URL').nullable().optional(),
  sku: z.string(),
  categoryId: z.number().int().positive(),
  categoryName: z.string(),
  categoryNameEs: z.string().nullable(),
  subcategoryId: z.number().int().positive().nullable(),
  subcategoryName: z.string().nullable(),
  subcategoryNameEs: z.string().nullable(),
  price: z.number(),
  allergenIds: z.array(z.number().int().positive()),
  created_at: z.string(),
})

const productsPageSchema = z.object({
  data: z.array(productSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

const categorySchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  nameEs: z.string().nullable(),
  imageUrl: z.string().refine(isImageUrl, 'Invalid image URL').nullable().optional(),
})
const subcategorySchema = categorySchema.extend({ categoryId: z.number().int().positive() })

export { SORTABLE_COLUMNS }

export class ProductsApiError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`Products request failed with HTTP ${status}`)
    this.name = 'ProductsApiError'
    this.status = status
  }
}

export function createProductsApi(serviceUrl: string) {
  async function get(path: string, signal?: AbortSignal) {
    const response = await fetch(resolveServiceUrl(serviceUrl, path), {
      credentials: 'include',
      ...(signal ? { signal } : {}),
    })
    if (!response.ok) throw new ProductsApiError(response.status)
    return response.json()
  }

  async function write(method: 'POST' | 'PUT', path: string, body: object) {
    const hasImageUrl =
      'imageUrl' in body && typeof body.imageUrl === 'string' && body.imageUrl.trim()
    const response = await fetch(resolveServiceUrl(serviceUrl, path), {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(hasImageUrl
          ? { 'X-Catalog-Image-Origin': new URL(resolveServiceUrl(serviceUrl, '/images')).origin }
          : {}),
      },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new ProductsApiError(response.status)
    return response.status === 204 ? undefined : response.json()
  }

  async function listProducts(query: ProductsQuery = {}, signal?: AbortSignal) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        for (const item of value) params.append(key, item)
      } else if (isNotNil(value) && value !== '') {
        params.set(key, String(value))
      }
    }
    const suffix = params.size ? `?${params}` : ''
    return productsPageSchema.parse(await get(`/products${suffix}`, signal))
  }

  return {
    async uploadCatalogImage(file: File, signal?: AbortSignal) {
      const response = await fetch(resolveServiceUrl(serviceUrl, '/images'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': file.type,
          'X-Catalog-Image-Origin': new URL(resolveServiceUrl(serviceUrl, '/images')).origin,
        },
        body: file,
        ...(signal ? { signal } : {}),
      })
      if (!response.ok) throw new ProductsApiError(response.status)
      const { path } = z
        .object({
          path: z
            .string()
            .regex(
              /^\/images\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
            ),
        })
        .parse(await response.json())
      return resolveServiceUrl(serviceUrl, path)
    },
    async archiveProduct(id: number) {
      await write('POST', `/products/${id}/archive`, {})
    },
    async createProduct(input: ProductInput) {
      return productSchema.parse(await write('POST', '/products', input))
    },
    async updateProduct(id: number, input: ProductInput) {
      return productSchema.parse(await write('PUT', `/products/${id}`, input))
    },
    listProducts,
    async listAllProducts(
      query: Omit<ProductsQuery, 'page' | 'pageSize'> = {},
      signal?: AbortSignal,
    ) {
      const products: Product[] = []
      let page = 1
      while (true) {
        const result = await listProducts({ ...query, page, pageSize: 100 }, signal)
        products.push(...result.data)
        if (products.length >= result.total) return products
        if (!isNotEmptyArray(result.data))
          throw new Error('Product listing ended before all products were returned')
        page += 1
      }
    },
    async listCategories() {
      return z.array(categorySchema).parse(await get('/products/categories'))
    },
    async listSubcategories(category?: string) {
      const suffix = category ? `?${new URLSearchParams({ category })}` : ''
      return z.array(subcategorySchema).parse(await get(`/products/subcategories${suffix}`))
    },
    async createCategory(input: CategoryInput) {
      return categorySchema.parse(await write('POST', '/products/categories', input))
    },
    async updateCategory(id: number, input: CategoryInput) {
      return categorySchema.parse(await write('PUT', `/products/categories/${id}`, input))
    },
    async createSubcategory(input: CategoryInput & { categoryId: number }) {
      return subcategorySchema.parse(await write('POST', '/products/subcategories', input))
    },
    async updateSubcategory(id: number, input: CategoryInput) {
      return subcategorySchema.parse(await write('PUT', `/products/subcategories/${id}`, input))
    },
  }
}

export const {
  uploadCatalogImage,
  archiveProduct,
  createProduct,
  updateProduct,
  listProducts,
  listAllProducts,
  listCategories,
  listSubcategories,
  createCategory,
  updateCategory,
  createSubcategory,
  updateSubcategory,
} = createProductsApi(import.meta.env.VITE_AUTH_SERVICE_URL)
