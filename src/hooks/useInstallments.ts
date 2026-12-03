import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ActiveInstallmentGroup, Card, RichInstallment } from '@/domain'
import { installmentService } from '@/services/installments'
import { invoiceService } from '@/services/invoices'
import { transactionService } from '@/services/transactions'
import { cardService } from '@/services/cards'
import { useAuthStore } from '@/stores/authStore'
import { useFiltersStore } from '@/stores/filtersStore'
import { useToast } from '@/stores/toastStore'
import { addMonths, formatMonth, todayISO } from '@/lib/dateUtils'
import { computeHybridByCategory, computeHybridTotal } from '@/lib/invoiceUtils'
import { generateInstallmentsRange } from '@/lib/installmentUtils'
import { queryKeys } from './queryKeys'
import { useInvoicesQuery } from './useInvoices'

export function useInstallmentsByMonth(month: string) {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.installmentsByMonth(userId, month),
    queryFn: () => installmentService.listByMonth(userId, month),
    enabled: !!userId,
  })
}

export function useTogglePaid() {
  const userId = useAuthStore((s) => s.user!.id)
  const { selectedMonth } = useFiltersStore()
  const queryClient = useQueryClient()
  const key = queryKeys.installmentsByMonth(userId, selectedMonth)

  return useMutation({
    mutationFn: ({ id, paid }: { id: string; paid: boolean }) =>
      installmentService.togglePaid(id, paid),
    onMutate: async ({ id, paid }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData(key)
      queryClient.setQueryData(key, (old: RichInstallment[] | undefined) =>
        old?.map((i) => (i.id === id ? { ...i, paid } : i))
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(key, context?.previous)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key })
      queryClient.invalidateQueries({ queryKey: queryKeys.installmentsUpcoming(userId) })
    },
  })
}

export function useUpcomingInstallments(limit: number) {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.installmentsUpcoming(userId),
    queryFn: () => installmentService.listUpcoming(userId, limit),
    enabled: !!userId,
  })
}

export function useSpendingTrend() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.installmentsTrend(userId),
    queryFn: async () => {
      const today = new Date()
      const fromMonth = formatMonth(addMonths(today, -5))
      const toMonth = formatMonth(today)

      const [items, invoices] = await Promise.all([
        installmentService.listByDateRange(userId, fromMonth, toMonth),
        invoiceService.list(userId),
      ])

      const months: string[] = []
      for (let i = -5; i <= 0; i++) {
        months.push(formatMonth(addMonths(today, i)))
      }

      return months.map((month) => ({
        month,
        total: computeHybridTotal(items, invoices, month),
      }))
    },
    enabled: !!userId,
  })
}

export function useActiveInstallmentGroups() {
  const userId = useAuthStore((s) => s.user!.id)
  const { selectedMonth } = useFiltersStore()
  const today = todayISO()
  const fromDate = selectedMonth > today.slice(0, 7) ? `${selectedMonth}-01` : today
  return useQuery({
    queryKey: [...queryKeys.activeInstallments(userId), fromDate],
    queryFn: () => installmentService.listActiveInstallmentGroups(userId, fromDate),
    enabled: !!userId,
  })
}

export function useDeleteFromDateOnward() {
  const userId = useAuthStore((s) => s.user!.id)
  const { toast } = useToast()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ transactionId, fromDueDate }: { transactionId: string; fromDueDate: string }) =>
      installmentService.deleteFromDateOnward(transactionId, fromDueDate),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.installmentsAll() })
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions(userId) })
      toast({ title: 'Lançamento excluído a partir deste mês.' })
    },
    onError: (err: Error) => {
      toast({ title: 'Erro ao excluir lançamento', description: err.message, variant: 'destructive' })
    },
  })
}

export function useMarkCardPaid() {
  const userId = useAuthStore((s) => s.user!.id)
  const { selectedMonth } = useFiltersStore()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ installmentIds, paid }: { installmentIds: string[]; paid: boolean }) =>
      installmentService.setPaidBulk(installmentIds, paid),
    onSuccess: (_data, { paid }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.installmentsByMonth(userId, selectedMonth) })
      queryClient.invalidateQueries({ queryKey: queryKeys.installmentsUpcoming(userId) })
      toast({ title: paid ? 'Fatura marcada como paga.' : 'Fatura marcada como pendente.' })
    },
    onError: (err: Error, { paid }) => {
      toast({
        title: paid ? 'Erro ao pagar fatura' : 'Erro ao reabrir fatura',
        description: err.message,
        variant: 'destructive',
      })
    },
  })
}

export function useDeleteInstallment() {
  const userId = useAuthStore((s) => s.user!.id)
  const { toast } = useToast()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (installmentId: string) => installmentService.deleteOne(installmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.installmentsAll() })
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions(userId) })
      toast({ title: 'Parcela excluída.' })
    },
    onError: (err: Error) => {
      toast({ title: 'Erro ao excluir parcela', description: err.message, variant: 'destructive' })
    },
  })
}

/** Which installments a value change applies to. */
export type AmountScope = 'one' | 'forward'

export interface UpdateInstallmentInput {
  item: RichInstallment
  description: string
  categoryId: string
  amount: number
  scope: AmountScope
}

/**
 * Edits a lançamento from one of its installments.
 *
 * Description and category live on the transaction, so they always apply to
 * every month. The value is scoped: `one` touches just this installment,
 * `forward` rewrites every unpaid installment from this due date on — and, for
 * recurring charges, also updates `total_amount` so the auto-extension keeps
 * generating the new value instead of silently reverting to the old one.
 */
export function useUpdateInstallment() {
  const { toast } = useToast()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ item, description, categoryId, amount, scope }: UpdateInstallmentInput) => {
      const txChanged =
        description !== item.transaction.description || categoryId !== item.transaction.category_id
      const amountChanged = amount !== item.amount
      const propagates = amountChanged && scope === 'forward'
      const syncsMonthly = propagates && item.transaction.is_recurring

      if (txChanged || syncsMonthly) {
        await transactionService.update(item.transaction_id, {
          ...(txChanged ? { description, category_id: categoryId } : {}),
          ...(syncsMonthly ? { total_amount: amount } : {}),
        })
      }

      if (amountChanged) {
        if (propagates) {
          await installmentService.updateUnpaidFrom(item.transaction_id, item.due_date, amount)
        } else {
          await installmentService.updateAmount(item.id, amount)
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.installmentsAll() })
      toast({ title: 'Lançamento atualizado.' })
    },
    onError: (err: Error) => {
      toast({ title: 'Erro ao atualizar', description: err.message, variant: 'destructive' })
    },
  })
}

export interface UpdateInstallmentGroupInput {
  group: ActiveInstallmentGroup
  description: string
  categoryId: string
  amount: number
  totalInstallments: number
  purchaseDate: string
}

/**
 * Edits a whole parcelamento: description, category, per-installment value,
 * number of installments and purchase date. Growing the count generates the
 * missing installments, shrinking it drops the unpaid tail, and changing the
 * purchase date reschedules every unpaid due date against the card's cycle.
 */
export function useUpdateInstallmentGroup() {
  const userId = useAuthStore((s) => s.user!.id)
  const { toast } = useToast()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      group,
      description,
      categoryId,
      amount,
      totalInstallments,
      purchaseDate,
    }: UpdateInstallmentGroupInput) => {
      let card: Card | undefined
      if (group.card_id) {
        const cached = queryClient.getQueryData<Card[]>(queryKeys.cards(userId))
        const cards = cached ?? (await cardService.list(userId))
        card = cards.find((c) => c.id === group.card_id)
      }

      const txUpdate: Parameters<typeof transactionService.update>[1] = {
        description,
        category_id: categoryId,
      }

      if (amount !== group.monthlyAmount) {
        await installmentService.updateAllUnpaid(group.transactionId, amount)
      }

      if (totalInstallments !== group.totalInstallments) {
        txUpdate.total_installments = totalInstallments
        txUpdate.total_amount = totalInstallments * amount

        if (totalInstallments > group.totalInstallments) {
          await installmentService.createBatchSafe(
            generateInstallmentsRange(
              group.transactionId,
              group.totalInstallments + 1,
              totalInstallments,
              purchaseDate,
              amount,
              card,
            )
          )
        } else {
          await installmentService.deleteUnpaidAfter(group.transactionId, totalInstallments)
        }
      }

      if (purchaseDate !== group.purchase_date) {
        txUpdate.purchase_date = purchaseDate
        await installmentService.updateDueDates(group.transactionId, purchaseDate, card)
      }

      await transactionService.update(group.transactionId, txUpdate)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.installmentsAll() })
      toast({ title: 'Parcelamento atualizado.' })
    },
    onError: (err: Error) => {
      toast({ title: 'Erro ao atualizar', description: err.message, variant: 'destructive' })
    },
  })
}

export function useInstallmentsByMonthForDashboard(month: string) {
  const userId = useAuthStore((s) => s.user!.id)

  const { data: installments = [], isLoading: installmentsLoading } = useQuery({
    queryKey: queryKeys.installmentsByMonth(userId, month),
    queryFn: () => installmentService.listByMonth(userId, month),
    enabled: !!userId,
  })

  const { data: allInvoices = [], isLoading: invoicesLoading } = useInvoicesQuery()

  const data = useMemo(() => {
    const monthInvoices = allInvoices.filter((inv) => inv.month === month)
    const totalGasto = computeHybridTotal(installments, monthInvoices, month)
    const byCategory = computeHybridByCategory(installments, monthInvoices, month)

    const invoicedCardIds = new Set(monthInvoices.map((inv) => inv.card_id))
    const nonSupersededInstallments = installments.filter((i) => {
      const isCardBased = i.transaction.type === 'credit_card' || i.transaction.type === 'subscription'
      return !(isCardBased && i.transaction.card_id && invoicedCardIds.has(i.transaction.card_id))
    })
    const invoiceTotal = monthInvoices
      .filter((inv) => inv.paid)
      .reduce((s, inv) => s + inv.amount, 0)
    const totalPago = nonSupersededInstallments
      .filter((i) => i.paid)
      .reduce((s, i) => s + i.amount, 0) + invoiceTotal
    const totalPendente = Math.max(0, totalGasto - totalPago)

    return {
      data: installments,
      totalGasto,
      totalPago,
      totalPendente,
      byCategory: Object.values(byCategory),
    }
  }, [installments, allInvoices, month])

  return {
    data,
    isLoading: installmentsLoading || invoicesLoading,
  }
}
