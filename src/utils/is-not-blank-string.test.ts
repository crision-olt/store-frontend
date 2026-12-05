import { isNotBlankString } from '@/utils/is-not-blank-string'

describe('isNotBlankString', () => {
  it('should return true for strings with non-whitespace characters', () => {
    expect(isNotBlankString('Store')).toBe(true)
    expect(isNotBlankString(' Store ')).toBe(true)
  })

  it('should return false for empty and whitespace-only strings', () => {
    expect(isNotBlankString('')).toBe(false)
    expect(isNotBlankString(' \t\n')).toBe(false)
  })
})
