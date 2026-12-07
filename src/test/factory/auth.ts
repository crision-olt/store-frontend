import { faker } from '@faker-js/faker'

/** Staff user as returned by /auth/me and /auth/login (see userSchema in @/lib/auth-api). */
export type StaffUser = {
  id: number
  email: string
  created_at: string
}

let nextUserId = 1

export const AuthFactory = {
  createUser: (overrides: Partial<StaffUser> = {}): StaffUser => {
    const id = overrides.id ?? nextUserId++
    return {
      id,
      email: faker.internet.email().toLowerCase(),
      created_at: faker.date.past().toISOString(),
      ...overrides,
    }
  },
}
