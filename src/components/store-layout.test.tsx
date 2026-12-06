// @vitest-environment jsdom
import '@/test/setup-dom'
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import * as http from '@/lib/http'
import { SessionQueryProvider } from '@/providers/session-query-provider'

import { StoreLayout } from './store-layout'

vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: () => undefined }))

beforeEach(() => {
  vi.spyOn(http, 'resolveServiceUrl').mockReturnValue('https://store.example.test/health/status')
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(
      async () =>
        new Response(JSON.stringify({ service: 'up', database: 'up', redis: 'up' }), {
          status: 200,
        }),
    ),
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderLayout(path: string, fullscreenControl?: ReactNode) {
  i18n.loadAndActivate({ locale: 'en', messages: {} })
  return render(
    <I18nProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <SessionQueryProvider>
          <Routes>
            <Route
              path="/products"
              element={
                <StoreLayout>
                  <div>Products content</div>
                </StoreLayout>
              }
            />
            <Route
              path="/ordering"
              element={
                <StoreLayout
                  immersive
                  fullscreenControl={fullscreenControl}
                >
                  <div>Ordering content</div>
                </StoreLayout>
              }
            />
            <Route
              path="/categories"
              element={
                <StoreLayout>
                  <div>Categories content</div>
                </StoreLayout>
              }
            />
            <Route
              path="/allergens"
              element={
                <StoreLayout>
                  <div>Allergens content</div>
                </StoreLayout>
              }
            />
            <Route
              path="/discounts"
              element={
                <StoreLayout>
                  <div>Discounts content</div>
                </StoreLayout>
              }
            />
            <Route
              path="/users"
              element={
                <StoreLayout>
                  <div>Users content</div>
                </StoreLayout>
              }
            />
            <Route
              path="/access"
              element={
                <StoreLayout>
                  <div>Access content</div>
                </StoreLayout>
              }
            />
          </Routes>
        </SessionQueryProvider>
      </MemoryRouter>
    </I18nProvider>,
  )
}

describe('store navigation', () => {
  it('shows connection statuses inside the menu instead of a status page link', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ service: 'up', database: 'down', redis: 'not-configured' }), {
        status: 200,
      }),
    )
    vi.stubGlobal('fetch', fetchStatus)
    const user = userEvent.setup()
    renderLayout('/products')
    expect(fetchStatus).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    const drawer = within(screen.getByRole('dialog', { name: 'Store' }))
    expect(await drawer.findByText('Store service')).toBeVisible()
    const status = drawer.getByRole('region', { name: 'Service status' })
    const language = await drawer.findByRole('combobox', { name: 'Language' })
    expect(status.nextElementSibling).toBe(language)
    const service = drawer.getByText('Store service').closest('li')!
    const database = drawer.getByText('Database').closest('li')!
    const redis = drawer.getByText('Redis').closest('li')!
    expect(within(service).getByText('Connected')).toBeVisible()
    expect(within(database).getByText('Unavailable')).toBeVisible()
    expect(within(redis).getByText('Not configured')).toBeVisible()
    expect(service.querySelector('[aria-hidden="true"]')).toHaveClass('bg-blue-600')
    expect(database.querySelector('[aria-hidden="true"]')).toHaveClass('bg-red-600')
    expect(redis.querySelector('[aria-hidden="true"]')).not.toHaveClass('bg-red-600')
    expect(redis.querySelector('[aria-hidden="true"]')).not.toHaveClass('bg-blue-600')
    expect(drawer.queryByRole('button', { name: 'Check again' })).not.toBeInTheDocument()
    expect(drawer.queryByRole('link', { name: 'Service status' })).not.toBeInTheDocument()
  })

  it('shows an unreachable service inside the menu', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')))
    const user = userEvent.setup()
    renderLayout('/products')
    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    const drawer = within(screen.getByRole('dialog', { name: 'Store' }))
    const service = (await drawer.findByText('Store service')).closest('li')!
    expect(within(service).getByText('Unavailable')).toBeVisible()
    expect(service.querySelector('[aria-hidden="true"]')).toHaveClass('bg-red-600')
    expect(within(drawer.getByText('Database').closest('li')!).getByText('Unknown')).toBeVisible()
    expect(within(drawer.getByText('Redis').closest('li')!).getByText('Unknown')).toBeVisible()
  })

  it.each([
    ['/products', 'Products content'],
    ['/categories', 'Categories content'],
    ['/allergens', 'Allergens content'],
    ['/discounts', 'Discounts content'],
    ['/users', 'Users content'],
    ['/access', 'Access content'],
  ])('hides navigation until opened and marks %s as current', async (path, content) => {
    const user = userEvent.setup()
    renderLayout(path)
    expect(screen.getByText(content)).toBeVisible()
    expect(screen.queryByRole('navigation', { hidden: true })).not.toBeInTheDocument()
    const trigger = screen.getByRole('button', { name: 'Open navigation' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    const drawer = within(screen.getByRole('dialog', { name: 'Store' }))
    const links = drawer.getAllByRole('link')
    for (const href of [
      '/products',
      '/categories',
      '/allergens',
      '/discounts',
      '/users',
      '/access',
    ]) {
      expect(links.some(link => link.getAttribute('href') === href)).toBe(true)
    }
    expect(links.find(link => link.getAttribute('href') === path)).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(drawer.getByRole('button', { name: 'Sign out' })).toBeVisible()
    expect(drawer.getByRole('combobox', { name: 'Language' })).toBeVisible()
    await user.click(drawer.getByRole('button', { name: 'Close navigation' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText(content)).toBeVisible()
  })

  it('closes after following a link and supports reopening and Escape', async () => {
    const user = userEvent.setup()
    renderLayout('/products')
    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    await user.click(screen.getByRole('link', { name: 'Categories' }))
    expect(screen.getByText('Categories content')).toBeVisible()
    expect(screen.queryByRole('navigation', { hidden: true })).not.toBeInTheDocument()
    const trigger = screen.getByRole('button', { name: 'Open navigation' })
    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Store' })).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('requests browser fullscreen from the ordering navigation gesture', async () => {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'requestFullscreen')
    const request = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: request,
    })
    onTestFinished(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', original)
      else Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen')
    })
    const user = userEvent.setup()
    renderLayout('/products')
    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    await user.click(screen.getByRole('link', { name: 'Table ordering' }))
    expect(request).toHaveBeenCalledWith({ navigationUI: 'hide' })
    expect(screen.getByText('Ordering content')).toBeVisible()
  })

  it('places the immersive fullscreen control beside navigation', () => {
    renderLayout('/ordering', <button aria-label="Maximize">Maximize</button>)
    const maximize = screen.getByRole('button', { name: 'Maximize' })
    const navigation = screen.getByRole('button', { name: 'Open navigation' })
    expect(maximize.parentElement).toBe(navigation.parentElement)
    expect(maximize.parentElement).toHaveClass(
      'left-[max(0.75rem,env(safe-area-inset-left))]',
      'gap-2',
    )
  })
})
