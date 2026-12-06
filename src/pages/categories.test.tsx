import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'

import '@/test/setup-dom'
import {
  createCategory,
  createSubcategory,
  listCategories,
  listSubcategories,
  updateCategory,
  updateSubcategory,
} from '@/lib/products-api'
import { queryKeys } from '@/lib/query-keys'
import { CategoriesPage } from '@/pages/categories'
import { AppWrapper } from '@/test/utils'

vi.mock('@/components/auth/require-auth', () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/hooks/use-session-guard', () => ({ useSessionGuard: vi.fn() }))
vi.mock('@/lib/products-api', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/products-api')>()),
  createCategory: vi.fn(),
  createSubcategory: vi.fn(),
  updateCategory: vi.fn(),
  updateSubcategory: vi.fn(),
  listCategories: vi.fn().mockResolvedValue([{ id: 1, name: 'Kitchen', nameEs: 'Cocina' }]),
  listSubcategories: vi.fn().mockResolvedValue([]),
}))

test('disables category image uploads while creation is pending', async () => {
  let finish: ((category: { id: number; name: string; nameEs: string }) => void) | undefined
  vi.mocked(createCategory).mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve
      }),
  )
  const user = userEvent.setup()
  render(
    <AppWrapper>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/categories']}>
          <CategoriesPage />
        </MemoryRouter>
      </QueryClientProvider>
    </AppWrapper>,
  )
  await user.type(await screen.findByLabelText('Category name (English)'), 'Office')
  await user.type(screen.getByLabelText('Category name (Spanish)'), 'Oficina')
  await user.click(screen.getByRole('button', { name: 'Create category' }))
  const form = screen.getByRole('button', { name: 'Create category' }).closest('form')!
  expect(within(form).getByLabelText('Upload image')).toBeDisabled()
  finish?.({ id: 2, name: 'Office', nameEs: 'Oficina' })
  await waitFor(() => expect(within(form).getByLabelText('Upload image')).toBeEnabled())
})

test('creates categories and subcategories with both language names', async () => {
  vi.mocked(createCategory).mockResolvedValue({ id: 2, name: 'Office', nameEs: 'Oficina' })
  vi.mocked(createSubcategory).mockResolvedValue({
    id: 3,
    name: 'Mugs',
    nameEs: 'Tazas',
    categoryId: 1,
  })
  const user = userEvent.setup()
  const client = new QueryClient()
  render(
    <AppWrapper>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/categories']}>
          <CategoriesPage />
        </MemoryRouter>
      </QueryClientProvider>
    </AppWrapper>,
  )

  await user.type(await screen.findByLabelText('Category name (English)'), 'Office')
  await user.type(screen.getByLabelText('Category name (Spanish)'), 'Oficina')
  await user.type(
    screen.getByLabelText('Category image URL (optional)'),
    'https://images.example.test/office.webp',
  )
  await user.click(screen.getByRole('button', { name: 'Create category' }))
  expect(createCategory).toHaveBeenCalledWith({
    name: 'Office',
    nameEs: 'Oficina',
    imageUrl: 'https://images.example.test/office.webp',
  })

  await user.click(screen.getByRole('combobox', { name: 'Category' }))
  await user.click(await screen.findByRole('option', { name: 'Kitchen' }))
  await user.type(screen.getByLabelText('Subcategory name (English)'), 'Mugs')
  await user.type(screen.getByLabelText('Subcategory name (Spanish)'), 'Tazas')
  await user.click(screen.getByRole('button', { name: 'Create subcategory' }))
  expect(createSubcategory).toHaveBeenCalledWith({
    name: 'Mugs',
    nameEs: 'Tazas',
    categoryId: 1,
    imageUrl: null,
  })
  expect(listCategories).toHaveBeenCalled()
  expect(listSubcategories).toHaveBeenCalled()
  expect(
    client
      .getQueryCache()
      .getAll()
      .map(({ queryKey }) => queryKey),
  ).toEqual(expect.arrayContaining([queryKeys.categories, queryKeys.subcategories]))
})

test('edits both image URLs, removes an existing image, and reports a failed preview', async () => {
  vi.mocked(listCategories).mockResolvedValue([
    {
      id: 1,
      name: 'Kitchen',
      nameEs: 'Cocina',
      imageUrl: 'https://images.example.test/kitchen.webp',
    },
  ])
  vi.mocked(listSubcategories).mockResolvedValue([
    { id: 2, name: 'Mugs', nameEs: 'Tazas', categoryId: 1, imageUrl: null },
  ])
  vi.mocked(updateCategory).mockResolvedValue({
    id: 1,
    name: 'Kitchen',
    nameEs: 'Cocina',
    imageUrl: null,
  })
  vi.mocked(updateSubcategory).mockResolvedValue({
    id: 2,
    name: 'Mugs',
    nameEs: 'Tazas',
    categoryId: 1,
    imageUrl: 'https://images.example.test/mugs.webp',
  })
  const user = userEvent.setup()
  render(
    <AppWrapper>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/categories']}>
          <CategoriesPage />
        </MemoryRouter>
      </QueryClientProvider>
    </AppWrapper>,
  )
  await user.click((await screen.findAllByRole('button', { name: 'Edit' }))[0])
  const categoryImage = screen.getAllByLabelText('Category image URL (optional)')[1]
  expect(categoryImage).toHaveValue('https://images.example.test/kitchen.webp')
  fireEvent.error(screen.getByAltText('Image preview'))
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Could not load this image. Check that the URL is public and points to an image.',
  )
  await user.clear(categoryImage)
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(updateCategory).toHaveBeenCalledWith(1, {
      name: 'Kitchen',
      nameEs: 'Cocina',
      imageUrl: null,
    }),
  )
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument(),
  )
  await user.click(screen.getAllByRole('button', { name: 'Edit' })[1])
  await user.type(
    screen.getAllByLabelText('Subcategory image URL (optional)')[1],
    'https://images.example.test/mugs.webp',
  )
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(updateSubcategory).toHaveBeenCalledWith(2, {
      name: 'Mugs',
      nameEs: 'Tazas',
      imageUrl: 'https://images.example.test/mugs.webp',
    }),
  )
})
