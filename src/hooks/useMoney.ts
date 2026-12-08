import { useCallback } from 'react'
import { maskMoney } from '@/lib/money'
import { useHideValuesStore } from '@/stores/hideValuesStore'

/**
 * Formats a monetary value, masked when the user has values hidden.
 *
 * Every screen with money on it used to carry its own `HIDDEN_VALUE` constant
 * and its own `money()` closure — 25 of the first and some 55 of the second,
 * with nothing to catch a new screen that forgot. This is the one place that
 * decides, so respecting `hideValues` is a matter of calling it rather than of
 * remembering a convention.
 *
 * Dialogs are the deliberate exception: they exist to edit values, so they
 * show them. Use `formatCurrency` directly there.
 */
export function useMoney() {
  const { hideValues } = useHideValuesStore()
  return useCallback((value: number) => maskMoney(value, hideValues), [hideValues])
}
