import { isNil } from '@/utils/is-nil'
export function getDiscountErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || isNil(error) || !('status' in error)) return undefined
  return typeof error.status === 'number' ? error.status : undefined
}
