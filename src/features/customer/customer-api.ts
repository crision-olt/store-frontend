import type { TableSession } from '@/features/ordering/domain/ordering'
import { resolveServiceUrl } from '@/lib/http'

export type MenuProduct = {
  id: number
  name: string
  nameEs: string | null
  description: string | null
  imageUrl: string | null
  categoryId: number
  categoryName: string
  categoryNameEs: string | null
  subcategoryId: number | null
  subcategoryName: string | null
  subcategoryNameEs: string | null
  price: number
}

export type CustomerRequest = {
  id: number
  tableNumber: number
  productId: number
  name: string
  nameEs: string | null
  unitPriceCents: number
  quantity: number
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
  customerId?: number | null
  customerEmail?: string | null
}

export type CustomerAccount = { id: number; email: string; blocked: boolean }

export type CustomerSession = {
  tableNumber: number
  tableName: string
  openedAt: string
  state: string
  items: Array<{
    id: number
    productId: number
    name: string
    nameEs: string | null
    unitPriceCents: number
    quantity: number
    paidQuantity: number
  }>
  totalCents: number
  paidCents: number
  balanceCents: number
}

export type CustomerReview = {
  id: number
  tableNumber: number
  productId: number | null
  productName: string | null
  productNameEs: string | null
  stars: number
  reason: string
  updatedAt: string
}

export class CustomerApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'CustomerApiError'
    this.status = status
  }
}

async function request<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
    body?: object
    token?: string
    signal?: AbortSignal
  } = {},
): Promise<T> {
  const response = await fetch(resolveServiceUrl(import.meta.env.VITE_AUTH_SERVICE_URL, path), {
    method: options.method ?? 'GET',
    credentials: 'include',
    signal: options.signal,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    if (response.headers.get('content-type')?.includes('application/json')) {
      const body: { error?: unknown } = await response.json()
      if (typeof body.error === 'string') message = body.error
    }
    throw new CustomerApiError(response.status, message)
  }
  return response.json()
}

export async function loadCustomerMenu(signal?: AbortSignal): Promise<MenuProduct[]> {
  const products: MenuProduct[] = []
  for (let page = 1; ; page += 1) {
    const result = await request<{ data: MenuProduct[]; total: number }>(
      `/customer/menu?page=${page}&pageSize=100`,
      { signal },
    )
    products.push(...result.data)
    if (products.length >= result.total) return products
    if (result.data.length === 0) throw new Error('The menu could not be loaded completely')
  }
}

export const customerApi = {
  me: () => request<{ email: string }>('/customer/auth/me'),
  signIn: (credential: string) =>
    request<{ email: string }>('/customer/auth/google', { method: 'POST', body: { credential } }),
  signOut: () => request<{ signedOut: true }>('/customer/auth/logout', { method: 'POST' }),
  access: (number: number, code: string, deviceKey: string, previousToken?: string) =>
    request<{ token: string }>(`/customer/tables/${number}/access`, {
      method: 'POST',
      body: { code, deviceKey, ...(previousToken ? { previousToken } : {}) },
    }),
  session: (number: number, token: string, signal?: AbortSignal) =>
    request<CustomerSession>(`/customer/tables/${number}/session`, { token, signal }),
  requests: (number: number, token: string, signal?: AbortSignal) =>
    request<CustomerRequest[]>(`/customer/tables/${number}/requests`, { token, signal }),
  placeRequest: (number: number, token: string, productId: number, quantity: number) =>
    request<CustomerRequest>(`/customer/tables/${number}/requests`, {
      method: 'POST',
      token,
      body: { productId, quantity },
    }),
  eligibility: (number: number, token: string, signal?: AbortSignal) =>
    request<{ eligible: boolean }>(`/customer/tables/${number}/reviews/eligibility`, {
      token,
      signal,
    }),
  review: (
    number: number,
    token: string,
    productId: number | null,
    stars: number,
    reason: string,
  ) =>
    request(`/customer/tables/${number}/reviews`, {
      method: 'POST',
      token,
      body: { productId, stars, reason },
    }),
  resetVisit: (number: number, staffId: number) =>
    request<{ reset: boolean }>(`/ordering/tables/${number}/visit/reset`, {
      method: 'POST',
      body: { staffId },
    }),
  pending: (signal?: AbortSignal) =>
    request<CustomerRequest[]>('/ordering/customer-requests', { signal }),
  customers: (signal?: AbortSignal) =>
    request<CustomerAccount[]>('/ordering/customers', { signal }),
  setCustomerBlocked: (id: number, blocked: boolean) =>
    request<CustomerAccount>(`/ordering/customers/${id}/block`, {
      method: blocked ? 'PUT' : 'DELETE',
    }),
  reviews: (signal?: AbortSignal) =>
    request<CustomerReview[]>('/ordering/customer-reviews', { signal }),
  decide: (number: number, id: number, staffId: number, decision: 'approve' | 'reject') =>
    request<TableSession>(`/ordering/tables/${number}/requests/${id}/${decision}`, {
      method: 'POST',
      body: { staffId },
    }),
}
