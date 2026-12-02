import type { AuthRepository, Credentials, Registration } from '@/features/auth/domain/auth'

export function createAuthUseCases(repository: AuthRepository) {
  return {
    login: (credentials: Credentials) => repository.login(credentials),
    registerUser: (credentials: Registration) => repository.registerUser(credentials),
    getCurrentUser: () => repository.getCurrentUser(),
    watchSession: (onBlocked: () => void) => repository.watchSession(onBlocked),
    logout: () => repository.logout(),
  }
}
