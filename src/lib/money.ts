import { formatCurrency } from './dateUtils'

/**
 * What a hidden monetary value looks like.
 *
 * This had been declared once per screen — 25 copies — and had already drifted:
 * one chart masked with four bullets while everything else used six, so the
 * same figure hidden on two screens did not look like the same figure. It is a
 * single constant now because "all screens with monetary values must respect
 * hideValues" is only enforceable if there is one thing to respect.
 */
export const HIDDEN_VALUE = '••••••'

/**
 * The narrow mask, for axis ticks and inline percentages.
 *
 * Chart axes and a `+12,4%` badge cannot carry the full mask without blowing
 * out their layout, which is why four of them had been typed inline — at two,
 * four and six bullets, each decided by whoever wrote that line. The narrow
 * case is real; what was missing was a name for it.
 */
export const HIDDEN_SHORT = '••••'

/**
 * A currency value, or the mask when values are hidden.
 *
 * Pure, so presentational components that take `hideValues` as a prop can use
 * it without reaching for the store. Components that read the store directly
 * should use `useMoney()` instead.
 */
export function maskMoney(value: number, hideValues: boolean): string {
  return hideValues ? HIDDEN_VALUE : formatCurrency(value)
}
