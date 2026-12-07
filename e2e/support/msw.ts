import type { Page } from '@playwright/test'
import { getResponse } from 'msw'
import type { HttpHandler } from 'msw'

/** Must match VITE_AUTH_SERVICE_URL in playwright.config.ts. */
export const API_URL = 'http://localhost:3000'

/**
 * Bridges Playwright network interception to MSW handlers: every request to
 * the mocked API origin is resolved through `getResponse()`. Handlers are
 * evaluated in order (msw uses the first match), so place per-test overrides
 * before shared handler sets. Unmatched requests get a 404 so missing mocks
 * fail loudly in tests.
 */
export async function installMswRoutes(page: Page, handlers: HttpHandler[]) {
  await page.route(`${API_URL}/**`, async route => {
    const request = route.request()
    const method = request.method()
    const body = method === 'GET' || method === 'HEAD' ? undefined : request.postDataBuffer()
    const fetchRequest = new Request(request.url(), {
      method,
      headers: await request.allHeaders(),
      ...(body ? { body } : {}),
    })

    const response = await getResponse(handlers, fetchRequest)
    if (!response) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ error: `No handler for ${method} ${request.url()}` }),
      })
      return
    }

    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      body: Buffer.from(await response.arrayBuffer()),
    })
  })
}

/** Pins the UI language so assertions can rely on English source strings. */
export async function pinEnglishLocale(page: Page) {
  await page.addInitScript(() => localStorage.setItem('locale', 'en'))
}
