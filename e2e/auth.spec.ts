import { expect, test } from '@playwright/test'
import { HttpResponse, http } from 'msw'

import { AuthFactory } from '@/test/factory/auth'
import { CatalogFactory } from '@/test/factory/catalog'
import {
  createCatalogHandlers,
  createCatalogState,
  createHealthHandlers,
  createStaffSessionHandlers,
} from '@/test/msw/handlers'

import { API_URL, installMswRoutes, pinEnglishLocale } from './support/msw'

const unauthenticatedAuthMe = http.get(`${API_URL}/auth/me`, () =>
  HttpResponse.json({ error: 'unauthorized' }, { status: 401 }),
)

test.beforeEach(async ({ page }) => {
  await pinEnglishLocale(page)
})

test('redirects unauthenticated visitors from a protected page to login', async ({ page }) => {
  await installMswRoutes(page, [unauthenticatedAuthMe, ...createHealthHandlers(API_URL)])

  await page.goto('/products')

  await expect(page).toHaveURL(/\/login\?redirect=%2Fproducts/)
  await expect(page.getByText('Welcome back')).toBeVisible()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByLabel('Password')).toBeVisible()
})

test('signs in and lands on the requested protected page', async ({ page }) => {
  const user = AuthFactory.createUser()
  const category = CatalogFactory.createCategory()
  const product = CatalogFactory.createProduct({ category })
  const state = createCatalogState({ categories: [category], products: [product] })
  let authenticated = false

  await installMswRoutes(page, [
    // /auth/me stays 401 until POST /auth/login flips the flag.
    http.get(`${API_URL}/auth/me`, () =>
      authenticated
        ? HttpResponse.json(user)
        : HttpResponse.json({ error: 'unauthorized' }, { status: 401 }),
    ),
    http.post(`${API_URL}/auth/login`, () => {
      authenticated = true
      return HttpResponse.json(user)
    }),
    ...createStaffSessionHandlers(API_URL, { user }),
    ...createCatalogHandlers(API_URL, state),
  ])

  await page.goto('/login?redirect=%2Fproducts')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill('super-secret-password')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/products/)
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible()
  await expect(page.getByText(product.name)).toBeVisible()
})

test('shows an error message when credentials are invalid', async ({ page }) => {
  await installMswRoutes(page, [
    unauthenticatedAuthMe,
    http.post(`${API_URL}/auth/login`, () =>
      HttpResponse.json({ error: 'invalid credentials' }, { status: 401 }),
    ),
    ...createHealthHandlers(API_URL),
  ])

  await page.goto('/login')
  await page.getByLabel('Email').fill('admin@store.test')
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page.getByText('Invalid email or password')).toBeVisible()
  await expect(page).toHaveURL(/\/login/)
})

test('shows a blocked-account message when the account is blocked', async ({ page }) => {
  await installMswRoutes(page, [
    unauthenticatedAuthMe,
    http.post(`${API_URL}/auth/login`, () =>
      HttpResponse.json({ error: 'blocked' }, { status: 403 }),
    ),
    ...createHealthHandlers(API_URL),
  ])

  await page.goto('/login')
  await page.getByLabel('Email').fill('blocked@store.test')
  await page.getByLabel('Password').fill('super-secret-password')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page.getByText('This account is blocked. Contact an administrator.')).toBeVisible()
})
