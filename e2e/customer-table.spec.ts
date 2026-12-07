import { expect, test, type Page } from '@playwright/test'

import { CatalogFactory } from '@/test/factory/catalog'
import { CustomerFactory } from '@/test/factory/customer'
import {
  createCustomerHandlers,
  createCustomerWorld,
  type CustomerWorld,
} from '@/test/msw/handlers'

import { API_URL, installMswRoutes, pinEnglishLocale } from './support/msw'

function createWorld(): CustomerWorld {
  const drinks = CatalogFactory.createCategory()
  const food = CatalogFactory.createCategory()
  return createCustomerWorld({
    menu: [
      CustomerFactory.createMenuProduct({ category: drinks }),
      CustomerFactory.createMenuProduct({ category: food }),
    ],
  })
}

async function installCustomerTable(page: Page, world: CustomerWorld) {
  await pinEnglishLocale(page)
  await installMswRoutes(page, createCustomerHandlers(API_URL, world))
}

async function unlockTable(page: Page, world: CustomerWorld) {
  await page.getByLabel('Table PIN').fill(world.pin)
  await page.getByRole('button', { name: 'Unlock table' }).click()
}

test('shows the menu grouped by category with the unlock form', async ({ page }) => {
  const world = createWorld()
  await installCustomerTable(page, world)

  await page.goto('/customer/table/5')

  await expect(page.getByRole('heading', { name: 'Explore the menu' })).toBeVisible()
  await expect(page.getByRole('heading', { name: world.menu[0].categoryName })).toBeVisible()
  await expect(page.getByRole('heading', { name: world.menu[1].categoryName })).toBeVisible()
  await expect(page.getByRole('heading', { name: world.menu[0].name })).toBeVisible()
  await expect(page.getByRole('heading', { name: world.menu[1].name })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your table' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Unlock table' })).toBeVisible()
})

test('unlocks the table with the PIN and shows the live session', async ({ page }) => {
  const world = createWorld()
  await installCustomerTable(page, world)

  await page.goto('/customer/table/5')
  await unlockTable(page, world)

  await expect(page.getByRole('heading', { name: 'Ordered' })).toBeVisible()
  await expect(page.getByText('No approved items yet.')).toBeVisible()
})

test('shows an error when the PIN is wrong', async ({ page }) => {
  const world = createWorld()
  await installCustomerTable(page, world)

  await page.goto('/customer/table/5')
  await page.getByLabel('Table PIN').fill('000000')
  await page.getByRole('button', { name: 'Unlock table' }).click()

  await expect(page.getByText('Could not unlock the table: Invalid PIN')).toBeVisible()
})

test('requests a menu item after unlocking the table', async ({ page }) => {
  const world = createWorld()
  const [requested] = world.menu
  await installCustomerTable(page, world)

  await page.goto('/customer/table/5')
  await unlockTable(page, world)
  await expect(page.getByRole('heading', { name: 'Ordered' })).toBeVisible()

  await page
    .getByRole('article')
    .filter({ hasText: requested.name })
    .getByRole('button', { name: 'Request item' })
    .click()

  await expect(page.getByText('Request sent. Staff will confirm it shortly.')).toBeVisible()
  expect(world.requests).toHaveLength(1)
  expect(world.requests[0]).toMatchObject({
    productId: requested.id,
    quantity: 1,
    status: 'pending',
  })
})
