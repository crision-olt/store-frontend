import type { I18n } from '@lingui/core'
import { t } from '@lingui/core/macro'
import { z } from 'zod'

// Schema factories: pass the i18n instance so messages follow the active locale.
export const getLoginSchema = (i18n: I18n) =>
  z.object({
    email: z.email(t(i18n)`Enter a valid email`),
    password: z.string().min(1, t(i18n)`Password is required`),
  })

export const getRegisterSchema = (i18n: I18n) =>
  z
    .object({
      firstName: z
        .string()
        .trim()
        .min(1, t(i18n)`First name is required`)
        .max(100, t(i18n)`First name must be at most 100 characters`),
      email: z.email(t(i18n)`Enter a valid email`),
      password: z.string().min(8, t(i18n)`Password must be at least 8 characters`),
      confirmPassword: z.string().min(1, t(i18n)`Confirm your password`),
    })
    .refine(v => v.password === v.confirmPassword, {
      path: ['confirmPassword'],
      message: t(i18n)`Passwords do not match`,
    })

export type LoginValues = z.infer<ReturnType<typeof getLoginSchema>>
export type RegisterValues = z.infer<ReturnType<typeof getRegisterSchema>>
