import { expect, test, type Page } from '@playwright/test'
import { HttpResponse, http } from 'msw'
import type { HttpHandler } from 'msw'

import type { Category } from '@/features/products/domain/catalog-types'
import { CatalogFactory } from '@/test/factory/catalog'
import {
  createCatalogHandlers,
  createCatalogState,
  createStaffSessionHandlers,
  type CatalogState,
} from '@/test/msw/handlers'

import { API_URL, installMswRoutes, pinEnglishLocale } from './support/msw'

function createState(): { state: CatalogState; categories: Category[] } {
  const drinks = CatalogFactory.createCategory()
  const food = CatalogFactory.createCategory()
  const state = createCatalogState({
    categories: [drinks, food],
    products: [
      CatalogFactory.createProduct({ category: drinks }),
      CatalogFactory.createProduct({ category: food }),
    ],
  })
  return { state, categories: [drinks, food] }
}

async function installCatalog(page: Page, state: CatalogState, extraHandlers: HttpHandler[] = []) {
  await pinEnglishLocale(page)
  await installMswRoutes(page, [
    ...extraHandlers,
    ...createStaffSessionHandlers(API_URL),
    ...createCatalogHandlers(API_URL, state),
  ])
}

test('lists the product catalog', async ({ page }) => {
  const { state } = createState()
  await installCatalog(page, state)

  await page.goto('/products')

  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible()
  await expect(page.getByText(state.products[0].name)).toBeVisible()
  await expect(page.getByText(state.products[1].name)).toBeVisible()
})

test('creates a product through the dialog', async ({ page }) => {
  const { state, categories } = createState()
  const [drinks] = categories
  await installCatalog(page, state)

  await page.goto('/products')
  await page.getByRole('button', { name: 'Create product' }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Add a new product to your catalog.')).toBeVisible()

  await dialog.getByLabel('Name (English)').fill('Flat White')
  await dialog.getByLabel('Name (Spanish)').fill('Cafe con leche')
  await dialog.getByLabel('SKU').fill('FW-001')
  await dialog.getByLabel('Category', { exact: true }).click()
  await page.getByRole('option', { name: drinks.name }).click()
  await dialog.getByLabel('Price').fill('3.5')
  await dialog.getByRole('button', { name: 'Create product' }).click()

  // The dialog closes optimistically and the list refetch includes the new product.
  await expect(page.getByText('Flat White')).toBeVisible()
  expect(state.createdPayloads).toHaveLength(1)
  expect(state.createdPayloads[0]).toMatchObject({
    name: 'Flat White',
    nameEs: 'Cafe con leche',
    sku: 'FW-001',
    categoryId: drinks.id,
    price: 3.5,
  })
})

test('shows an error when products fail to load and recovers on retry', async ({ page }) => {
  const { state } = createState()
  // Keep failing until the test flips the flag: StrictMode in dev can fetch twice.
  let failing = true
  await installCatalog(page, state, [
    http.get(`${API_URL}/products`, () =>
      failing
        ? HttpResponse.json({ error: 'boom' }, { status: 500 })
        : HttpResponse.json(CatalogFactory.createProductsPage(state.products)),
    ),
  ])

  await page.goto('/products')

  await expect(page.getByText('Could not load products. Please try again.')).toBeVisible()
  failing = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText(state.products[0].name)).toBeVisible()
})
