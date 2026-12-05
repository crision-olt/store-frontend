import { z } from 'zod'

import { userColors } from '@/features/users/domain/user-profile'

export const userProfileSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().max(100),
  color: z.enum(userColors),
})
