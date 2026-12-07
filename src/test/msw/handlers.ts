import { HttpResponse, http } from 'msw'
import type { HttpHandler } from 'msw'

import type { Allergen } from '@/features/allergens/domain/allergen'
import type {
  CustomerRequest,
  CustomerSession,
  MenuProduct,
} from '@/features/customer/customer-api'
import type { Category, Subcategory } from '@/features/products/domain/catalog-types'
import type { Product } from '@/features/products/domain/product'
import type { StaffUser } from '@/test/factory/auth'
import { AuthFactory } from '@/test/factory/auth'
import { CatalogFactory } from '@/test/factory/catalog'

export function createHealthHandlers(baseUrl: string): HttpHandler[] {
  return [
    http.get(`${baseUrl}/health/status`, () =>
      HttpResponse.json({ service: 'up', database: 'up', redis: 'not-configured' }),
    ),
  ]
}

/** Everything an authenticated staff page needs: session, health, and the SSE guard. */
export function createStaffSessionHandlers(
  baseUrl: string,
  options: { user?: StaffUser } = {},
): HttpHandler[] {
  const user = options.user ?? AuthFactory.createUser()
  return [
    ...createHealthHandlers(baseUrl),
    http.get(`${baseUrl}/auth/me`, () => HttpResponse.json(user)),
    http.get(
      `${baseUrl}/auth/events`,
      () =>
        new HttpResponse(': connected\n\n', {
          headers: { 'Content-Type': 'text/event-stream' },
        }),
    ),
    http.post(`${baseUrl}/auth/logout`, () => HttpResponse.json({})),
  ]
}

export type CatalogState = {
  products: Product[]
  categories: Category[]
  subcategories: Subcategory[]
  allergens: Allergen[]
  /** Raw bodies received by POST /products, for payload assertions. */
  createdPayloads: Record<string, unknown>[]
}

export function createCatalogState(init: Partial<CatalogState> = {}): CatalogState {
  return {
    products: [],
    categories: [],
    subcategories: [],
    allergens: [],
    createdPayloads: [],
    ...init,
  }
}

/** Stateful catalog: products created through POST /products appear in later listings. */
export function createCatalogHandlers(baseUrl: string, state: CatalogState): HttpHandler[] {
  return [
    http.get(`${baseUrl}/products/categories`, () => HttpResponse.json(state.categories)),
    http.get(`${baseUrl}/products/subcategories`, () => HttpResponse.json(state.subcategories)),
    http.get(`${baseUrl}/allergens`, () => HttpResponse.json(state.allergens)),
    http.get(`${baseUrl}/products`, () =>
      HttpResponse.json(CatalogFactory.createProductsPage(state.products)),
    ),
    http.post(`${baseUrl}/products`, async ({ request }) => {
      const input = (await request.json()) as Record<string, unknown>
      state.createdPayloads.push(input)
      const category = state.categories.find(entry => entry.id === Number(input.categoryId))
      const created = CatalogFactory.createProduct({
        ...(category ? { category } : { categoryId: Number(input.categoryId) }),
        name: String(input.name),
        nameEs: String(input.nameEs),
        sku: String(input.sku),
        description: (input.description as string | null) ?? null,
        price: Number(input.price),
        allergenIds: (input.allergenIds as number[]) ?? [],
      })
      state.products.unshift(created)
      return HttpResponse.json(created, { status: 201 })
    }),
  ]
}

export type CustomerWorld = {
  pin: string
  token: string
  customerEmail: string
  menu: MenuProduct[]
  requests: CustomerRequest[]
  sessionItems: CustomerSession['items']
}

export function createCustomerWorld(init: Partial<CustomerWorld> = {}): CustomerWorld {
  return {
    pin: '123456',
    token: 'test-table-token',
    customerEmail: 'guest@store.test',
    menu: [],
    requests: [],
    sessionItems: [],
    ...init,
  }
}

/** Mocked customer-facing API for /customer/table/:number. */
export function createCustomerHandlers(baseUrl: string, world: CustomerWorld): HttpHandler[] {
  return [
    ...createHealthHandlers(baseUrl),
    http.get(`${baseUrl}/customer/auth/me`, () =>
      HttpResponse.json({ email: world.customerEmail }),
    ),
    http.get(`${baseUrl}/customer/menu`, () =>
      HttpResponse.json({ data: world.menu, total: world.menu.length }),
    ),
    http.post(`${baseUrl}/customer/tables/:number/access`, async ({ request }) => {
      const body = (await request.json()) as { code: string }
      if (body.code !== world.pin) {
        return HttpResponse.json({ error: 'Invalid PIN' }, { status: 403 })
      }
      return HttpResponse.json({ token: world.token })
    }),
    http.get(`${baseUrl}/customer/tables/:number/session`, ({ params }) => {
      const tableNumber = Number(params.number)
      const totalCents = world.sessionItems.reduce(
        (total, item) => total + item.quantity * item.unitPriceCents,
        0,
      )
      return HttpResponse.json({
        tableNumber,
        tableName: `Table ${tableNumber}`,
        openedAt: '2024-01-01T12:00:00.000Z',
        state: 'open',
        items: world.sessionItems,
        totalCents,
        paidCents: 0,
        balanceCents: totalCents,
      })
    }),
    http.get(`${baseUrl}/customer/tables/:number/requests`, () =>
      HttpResponse.json(world.requests),
    ),
    http.post(`${baseUrl}/customer/tables/:number/requests`, async ({ request, params }) => {
      const body = (await request.json()) as { productId: number; quantity: number }
      const product = world.menu.find(entry => entry.id === body.productId)
      const created: CustomerRequest = {
        id: world.requests.length + 1,
        tableNumber: Number(params.number),
        productId: body.productId,
        name: product?.name ?? 'Unknown',
        nameEs: product?.nameEs ?? null,
        unitPriceCents: Math.round((product?.price ?? 0) * 100),
        quantity: body.quantity,
        status: 'pending',
        createdAt: '2024-01-01T12:05:00.000Z',
      }
      world.requests.push(created)
      return HttpResponse.json(created, { status: 201 })
    }),
    http.get(`${baseUrl}/customer/tables/:number/reviews/eligibility`, () =>
      HttpResponse.json({ eligible: false }),
    ),
  ]
}
