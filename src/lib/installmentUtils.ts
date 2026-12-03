import type { Installment, Transaction } from '@/domain'
import type { Card } from '@/domain/card'
import { addMonths, formatMonth, isoDate, monthOf, shiftMonths } from './dateUtils'

// Only the billing-cycle fields are needed to schedule a due date.
export type CardCycle = Pick<Card, 'due_day'> & Partial<Pick<Card, 'closing_day'>>

/**
 * How many months after the purchase the first invoice is due.
 * A purchase made on or before the closing day lands on the invoice that
 * closes this month (due next month); a purchase made after it lands on the
 * following invoice. Falls back to 1 when the closing day is unknown.
 */
export function invoiceMonthOffset(purchaseDay: number, closingDay?: number): number {
  if (closingDay == null) return 1
  return purchaseDay > closingDay ? 2 : 1
}

export function dueDate(purchaseDate: string, card: CardCycle, monthOffset: number): string {
  const [y, m, d] = purchaseDate.split('-').map(Number)
  const offset = invoiceMonthOffset(d, card.closing_day) + monthOffset
  return isoDate(y, m, card.due_day, offset)
}

export function generateInstallments(
  transactionId: string,
  tx: Pick<Transaction, 'total_amount' | 'total_installments' | 'purchase_date' | 'type' | 'is_recurring'>,
  card?: CardCycle,
  paidUpTo?: number,
): Omit<Installment, 'id'>[] {
  if (tx.is_recurring) {
    return generateRecurringExtension(
      transactionId,
      tx.total_amount,
      tx.purchase_date,
      monthOf(tx.purchase_date),
      1,
      12,
      card,
    )
  }

  const count = tx.total_installments
  const base = Math.floor((tx.total_amount / count) * 100) / 100
  const last = Math.round((tx.total_amount - base * (count - 1)) * 100) / 100

  return Array.from({ length: count }, (_, i) => ({
    transaction_id: transactionId,
    number: i + 1,
    amount: i === count - 1 ? last : base,
    due_date:
      tx.type === 'credit_card' && card
        ? dueDate(tx.purchase_date, card, i)
        : shiftMonths(tx.purchase_date, i),
    paid: paidUpTo != null && i + 1 <= paidUpTo,
  }))
}

// Generates `count` recurring installments starting from `startMonth`, numbered from `startNumber`.
// Each installment equals the monthly amount (total_amount on the transaction).
// When the charge sits on a card, it falls on the card's due day so it lines up
// with the invoice it belongs to; otherwise it keeps the purchase day.
export function generateRecurringExtension(
  transactionId: string,
  monthlyAmount: number,
  purchaseDate: string,
  startMonth: string,
  startNumber: number,
  count: number,
  card?: CardCycle,
): Omit<Installment, 'id'>[] {
  const [sy, sm] = startMonth.split('-').map(Number)
  const [, , purchaseDay] = purchaseDate.split('-').map(Number)
  const day = card ? card.due_day : purchaseDay

  return Array.from({ length: count }, (_, i) => ({
    transaction_id: transactionId,
    number: startNumber + i,
    amount: monthlyAmount,
    due_date: isoDate(sy, sm, day, i),
    paid: false,
  }))
}

// Generates installments for numbers startNum..endNum (1-based), each with the given fixed amount.
// Used when extending an existing parcelamento to more installments.
export function generateInstallmentsRange(
  transactionId: string,
  startNum: number,
  endNum: number,
  purchaseDate: string,
  amount: number,
  card?: CardCycle,
): Omit<Installment, 'id'>[] {
  return Array.from({ length: endNum - startNum + 1 }, (_, i) => {
    const idx = startNum - 1 + i // 0-based month offset
    return {
      transaction_id: transactionId,
      number: startNum + i,
      amount,
      due_date: card ? dueDate(purchaseDate, card, idx) : shiftMonths(purchaseDate, idx),
      paid: false,
    }
  })
}

// Returns YYYY-MM that is `months` months ahead of the current month.
export function futureMonth(months: number): string {
  const now = new Date()
  return formatMonth(addMonths(new Date(now.getFullYear(), now.getMonth(), 1), months))
}
