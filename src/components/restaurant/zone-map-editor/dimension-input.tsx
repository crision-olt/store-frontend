import { useLingui } from '@lingui/react/macro'
import { useId, useState } from 'react'

import { Input } from '@/components/ui/input'

export function DimensionInput({
  label,
  value,
  minimum,
  maximum,
  busy,
  onCommit,
}: {
  label: string
  value: number
  minimum: number
  maximum: number
  busy: boolean
  onCommit: (value: number) => void
}) {
  const { t } = useLingui()
  const id = useId()
  const [text, setText] = useState(String(value))
  const [invalid, setInvalid] = useState(false)
  return (
    <div className="space-y-1 text-sm">
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        type="number"
        className="min-h-11 text-base"
        value={text}
        disabled={busy}
        min={minimum}
        max={maximum}
        step="1"
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onChange={event => {
          setText(event.target.value)
          setInvalid(false)
        }}
        onBlur={() => {
          const number = Number(text)
          const valid =
            text !== '' && Number.isInteger(number) && number >= minimum && number <= maximum
          setInvalid(!valid)
          setText(String(value))
          if (valid && number !== value) onCommit(number)
        }}
        onKeyDown={event => {
          if (
            event.key === 'Enter' &&
            !event.nativeEvent.isComposing &&
            event.nativeEvent.keyCode !== 229
          ) {
            event.preventDefault()
            event.currentTarget.blur()
          }
        }}
      />
      {invalid && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-destructive"
        >
          {t`Enter a whole-number size between ${minimum} and ${maximum}.`}
        </p>
      )}
    </div>
  )
}
