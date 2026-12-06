// @vitest-environment jsdom
import '@/test/setup-dom'
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import { RegisterPage } from './register'

const { registerUser } = vi.hoisted(() => ({ registerUser: vi.fn() }))
vi.mock('@/features/auth/hooks', () => ({ useRegister: () => ({ mutateAsync: registerUser }) }))

test('requires a first name at registration without asking for surname or color', async () => {
  i18n.loadAndActivate({ locale: 'en', messages: {} })
  registerUser.mockResolvedValue({ id: 1, email: 'new@example.test', created_at: '2026-01-01' })
  render(
    <I18nProvider i18n={i18n}>
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    </I18nProvider>,
  )
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), 'new@example.test')
  await user.type(screen.getByLabelText('Password'), 'secret-pass')
  await user.type(screen.getByLabelText('Confirm password'), 'secret-pass')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(registerUser).not.toHaveBeenCalled()
  expect(await screen.findByText('First name is required')).toBeVisible()
  expect(screen.queryByLabelText('Last name')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Color')).not.toBeInTheDocument()
  await user.type(screen.getByLabelText('First name'), '  Alex  ')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await waitFor(() =>
    expect(registerUser).toHaveBeenCalledWith({
      email: 'new@example.test',
      password: 'secret-pass',
      firstName: 'Alex',
    }),
  )
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Your account is awaiting administrator approval. You can sign in once it has been approved.',
  )
})
