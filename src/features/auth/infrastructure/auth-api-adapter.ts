import type { AuthRepository, Credentials, Registration } from '@/features/auth/domain/auth'
import { getCurrentUser, login, logout, registerUser, watchSession } from '@/lib/auth-api'

export class AuthApiAdapter implements AuthRepository {
  login(credentials: Credentials) {
    return login(credentials)
  }

  registerUser(credentials: Registration) {
    return registerUser(credentials)
  }

  getCurrentUser() {
    return getCurrentUser()
  }

  watchSession(onBlocked: () => void) {
    return watchSession(onBlocked)
  }

  logout() {
    return logout()
  }
}
