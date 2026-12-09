import { useEffect, useRef, useState } from 'react'
import { clsx } from 'clsx'

type Currency = 'BRL' | 'USD'

interface CurrencyInputProps {
  value: number
  onChange: (value: number) => void
  currency?: Currency
  id?: string
  className?: string
  hasError?: boolean
  placeholder?: string
  disabled?: boolean
  /** Draws the filled container. Off inside a `Field`, which is the box. */
  boxed?: boolean
}

const CURRENCY_CONFIG: Record<Currency, { locale: string; prefix: string; placeholder: string }> = {
  BRL: { locale: 'pt-BR', prefix: 'R$', placeholder: '0,00' },
  USD: { locale: 'en-US', prefix: '$',  placeholder: '0.00' },
}

function toRawDigits(n: number): string {
  if (!n || n <= 0) return ''
  return String(Math.round(n * 100))
}

function formatDisplay(digits: string, locale: string): string {
  if (!digits) return ''
  const cents = parseInt(digits, 10)
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export function CurrencyInput({
  value,
  onChange,
  currency = 'BRL',
  id,
  className,
  hasError,
  placeholder,
  disabled,
  boxed,
}: CurrencyInputProps) {
  const [rawDigits, setRawDigits] = useState(() => toRawDigits(value))
  const prevValueRef = useRef(value)
  const prevCurrencyRef = useRef(currency)

  // Sync when the parent resets the value (e.g. form reset)
  useEffect(() => {
    if (value !== prevValueRef.current) {
      prevValueRef.current = value
      setRawDigits(toRawDigits(value))
    }
  }, [value])

  // Reset digits when currency changes to avoid confusing display
  useEffect(() => {
    if (currency !== prevCurrencyRef.current) {
      prevCurrencyRef.current = currency
      setRawDigits('')
      prevValueRef.current = 0
      onChange(0)
    }
  }, [currency, onChange])

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, '')
    setRawDigits(digits)
    const floatValue = digits ? parseInt(digits, 10) / 100 : 0
    prevValueRef.current = floatValue
    onChange(floatValue)
  }

  const config = CURRENCY_CONFIG[currency]
  const displayPlaceholder = placeholder ?? config.placeholder

  return (
    // Inside a `Field` the amount is the row's right-hand value, so the
    // currency sign and the figure sit together at the right edge with no
    // container of their own. `boxed` puts it back in a filled rounded input
    // for the few places that are not a grouped row.
    <div
      className={clsx(
        'flex items-baseline justify-end gap-1',
        boxed && 'rounded-lg bg-fill px-3 py-2 focus-within:ring-[3px] focus-within:ring-primary/35',
        hasError && 'ring-[3px] ring-danger/35',
        disabled && 'opacity-40',
        className
      )}
    >
      <span className="flex-shrink-0 text-base text-label-3">{config.prefix}</span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={formatDisplay(rawDigits, config.locale)}
        onChange={handleChange}
        placeholder={displayPlaceholder}
        disabled={disabled}
        className={clsx(
          'tabular w-full min-w-0 bg-transparent text-right text-base text-foreground',
          'placeholder:text-label-4 focus:outline-none disabled:cursor-not-allowed'
        )}
      />
    </div>
  )
}
