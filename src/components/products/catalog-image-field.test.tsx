// @vitest-environment jsdom
import '@/test/setup-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { CatalogImageField } from '@/components/products/catalog-image-field'
import { uploadCatalogImage } from '@/lib/products-api'
import { AppWrapper } from '@/test/utils'

vi.mock('@/lib/products-api', () => ({ uploadCatalogImage: vi.fn() }))

function TestForm() {
  const [url, setUrl] = useState('')
  return (
    <AppWrapper>
      <form onSubmit={event => event.preventDefault()}>
        <CatalogImageField
          id="image"
          label="Image URL"
          value={url}
          onChange={setUrl}
        />
        <button type="submit">Save</button>
      </form>
    </AppWrapper>
  )
}

test('uploads a selected image and sets its server URL', async () => {
  vi.mocked(uploadCatalogImage).mockResolvedValue('https://api.example.test/images/123')
  const user = userEvent.setup()
  render(<TestForm />)
  await user.upload(
    screen.getByLabelText('Upload image'),
    new File(['image'], 'photo.png', { type: 'image/png' }),
  )
  await waitFor(() =>
    expect(screen.getByLabelText('Image URL')).toHaveValue('https://api.example.test/images/123'),
  )
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('reports an upload error and prevents saving the previous URL as a successful upload', async () => {
  vi.mocked(uploadCatalogImage).mockRejectedValue(new Error('unavailable'))
  const user = userEvent.setup()
  render(<TestForm />)
  await user.upload(
    screen.getByLabelText('Upload image'),
    new File(['image'], 'photo.png', { type: 'image/png' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not upload image')
  expect(screen.getByLabelText('Image URL')).toBeInvalid()
  fireEvent.change(screen.getByLabelText('Image URL'), {
    target: { value: 'https://example.test/image.png' },
  })
  expect(screen.getByLabelText('Image URL')).toBeValid()
})

test('prevents submission while uploading and ignores a canceled upload', async () => {
  let finish: ((url: string) => void) | undefined
  vi.mocked(uploadCatalogImage).mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve
      }),
  )
  const user = userEvent.setup()
  render(<TestForm />)
  await user.upload(
    screen.getByLabelText('Upload image'),
    new File(['image'], 'photo.png', { type: 'image/png' }),
  )
  expect(screen.getByLabelText('Image URL')).toBeInvalid()
  fireEvent.change(screen.getByLabelText('Image URL'), {
    target: { value: 'https://example.test/other.png' },
  })
  finish?.('https://api.example.test/images/123')
  await waitFor(() =>
    expect(screen.getByLabelText('Image URL')).toHaveValue('https://example.test/other.png'),
  )
  expect(screen.getByLabelText('Image URL')).toBeValid()
})

test('reports when image storage is full', async () => {
  vi.mocked(uploadCatalogImage).mockRejectedValue({ status: 507 })
  const user = userEvent.setup()
  render(<TestForm />)
  await user.upload(
    screen.getByLabelText('Upload image'),
    new File(['image'], 'photo.png', { type: 'image/png' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent('Image storage is full')
  expect(screen.getByLabelText('Image URL')).toBeInvalid()
})
