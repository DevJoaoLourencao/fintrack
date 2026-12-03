import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Installment } from '@/domain'
import { useAuthStore } from '@/stores/authStore'
import { transactionService } from '@/services/transactions'
import { installmentService } from '@/services/installments'
import { cardService } from '@/services/cards'
import { generateRecurringExtension, futureMonth } from '@/lib/installmentUtils'
import { addMonths, formatMonth, monthOf, monthsBetween, parseMonth } from '@/lib/dateUtils'
import { queryKeys } from './queryKeys'

const HORIZON_MONTHS = 3  // ensure coverage at least this far ahead
const EXTEND_BY = 12      // minimum number of months to generate when extending

export function useEnsureRecurring() {
  const userId = useAuthStore((s) => s.user?.id)
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    const run = async () => {
      const recurringTxs = await transactionService.listRecurring(userId)
      if (cancelled || recurringTxs.length === 0) return

      // One round trip for every transaction's last installment, plus the cards
      // (only when some recurring charge actually sits on one).
      const needsCards = recurringTxs.some((tx) => tx.card_id)
      const [lastByTx, cards] = await Promise.all([
        installmentService.listLastByTransaction(recurringTxs.map((tx) => tx.id)),
        needsCards ? cardService.list(userId) : Promise.resolve([]),
      ])
      if (cancelled) return

      const cardById = new Map(cards.map((c) => [c.id, c]))
      const horizon = futureMonth(HORIZON_MONTHS)
      const batch: Omit<Installment, 'id'>[] = []

      for (const tx of recurringTxs) {
        const last = lastByTx.get(tx.id)
        if (!last) continue

        // A recurrence the user ended ("este e próximos") must never be refilled:
        // `recurrence_ends_at` is the first month it no longer covers, so the
        // last month it may still reach is the one before that.
        const endsAt = tx.recurrence_ends_at
          ? formatMonth(addMonths(parseMonth(monthOf(tx.recurrence_ends_at)), -1))
          : null
        const target = endsAt !== null && endsAt < horizon ? endsAt : horizon
        if (monthOf(last.due_date) >= target) continue

        const [ly, lm] = last.due_date.split('-').map(Number)
        const nextMonth = formatMonth(addMonths(new Date(ly, lm - 1, 1), 1))

        // Extend far enough to actually clear the horizon. A fixed 12 months is
        // not enough when the account sat unused for more than a year.
        const gap = monthsBetween(nextMonth, target)
        let count = Math.max(EXTEND_BY, gap + 1)
        // …but never past the end, not even by the 12-month minimum.
        if (endsAt !== null) count = Math.min(count, monthsBetween(nextMonth, endsAt) + 1)
        if (count <= 0) continue

        batch.push(
          ...generateRecurringExtension(
            tx.id,
            tx.total_amount,
            tx.purchase_date,
            nextMonth,
            last.number + 1,
            count,
            tx.card_id ? cardById.get(tx.card_id) : undefined,
          )
        )
      }

      if (cancelled || batch.length === 0) return

      await installmentService.createBatchSafe(batch)
      if (cancelled) return
      queryClient.invalidateQueries({ queryKey: queryKeys.installmentsAll() })
    }

    run().catch((err) => {
      // Background upkeep: never surface this as a user-facing failure, but do
      // not swallow it silently either.
      console.error('Falha ao estender lançamentos recorrentes:', err)
    })

    return () => {
      cancelled = true
    }
  }, [userId, queryClient])
}
