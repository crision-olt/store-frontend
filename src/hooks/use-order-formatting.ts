import { useLingui } from '@lingui/react/macro'
import { useMemo } from 'react'

export function useOrderFormatting() {
  const { i18n } = useLingui()
  return useMemo(() => {
    const money = new Intl.NumberFormat(i18n.locale, { style: 'currency', currency: 'EUR' })
    const date = new Intl.DateTimeFormat(i18n.locale, { dateStyle: 'medium', timeStyle: 'short' })
    return {
      money: (cents: number) => money.format(cents / 100),
      date: (value: string) => date.format(new Date(value)),
    }
  }, [i18n.locale])
}
