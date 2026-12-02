export type AuthUser = {
  id: number
  email: string
  created_at: string
}

export type Credentials = {
  email: string
  password: string
}

export type Registration = Credentials & { firstName?: string }

export interface AuthRepository {
  login(credentials: Credentials): Promise<AuthUser>
  registerUser(credentials: Registration): Promise<AuthUser>
  getCurrentUser(): Promise<AuthUser>
  watchSession(onBlocked: () => void): () => void
  logout(): Promise<void>
}
