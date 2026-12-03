import type { ActiveInstallmentGroup, Card, Category, Installment, RichInstallment, Transaction } from '@/domain'
import { supabase } from '@/lib/supabase'
import { todayISO, shiftMonths } from '@/lib/dateUtils'
import { dueDate, type CardCycle } from '@/lib/installmentUtils'

const RICH_SELECT = '*, transaction:transactions!inner(*, category:categories!inner(*), card:cards(*))'

interface RichRow {
  id: string
  transaction_id: string
  number: number
  amount: number
  due_date: string
  paid: boolean
  transaction: Transaction & { category: Category; card: Card | null }
}

// Flattens the PostgREST embedded select into the RichInstallment domain shape,
// stripping the nested joins off `transaction` so it stays a plain Transaction.
function toRich(row: unknown): RichInstallment {
  const r = row as RichRow
  const { category, card, ...transaction } = r.transaction
  return {
    id: r.id,
    transaction_id: r.transaction_id,
    number: r.number,
    amount: r.amount,
    due_date: r.due_date,
    paid: r.paid,
    transaction: transaction as Transaction,
    category,
    card: card ?? undefined,
  }
}

// First day of the month after `month` (YYYY-MM), as an exclusive upper bound.
function monthEndExclusive(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
}

export const installmentService = {
  async listByMonth(userId: string, month: string): Promise<RichInstallment[]> {
    const { data, error } = await supabase
      .from('installments')
      .select(RICH_SELECT)
      .eq('transaction.user_id', userId)
      .gte('due_date', `${month}-01`)
      .lt('due_date', monthEndExclusive(month))
      .order('due_date')
      .order('number')

    if (error) throw error
    return (data as unknown[]).map(toRich)
  },

  async createBatch(items: Omit<Installment, 'id'>[]): Promise<Installment[]> {
    const { data, error } = await supabase.from('installments').insert(items).select()
    if (error) throw error
    return data as Installment[]
  },

  async createBatchSafe(items: Omit<Installment, 'id'>[]): Promise<void> {
    const { error } = await supabase
      .from('installments')
      .upsert(items, { onConflict: 'transaction_id,number', ignoreDuplicates: true })
    if (error) throw error
  },

  async getLastByTransaction(transactionId: string): Promise<Installment | null> {
    const { data, error } = await supabase
      .from('installments')
      .select('*')
      .eq('transaction_id', transactionId)
      .order('number', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error) throw error
    return data as Installment | null
  },

  // Highest-numbered installment of each given transaction, in a single round
  // trip, so the recurring auto-extension check does not issue one query per
  // transaction on every mount.
  async listLastByTransaction(transactionIds: string[]): Promise<Map<string, Installment>> {
    if (transactionIds.length === 0) return new Map()

    const { data, error } = await supabase
      .from('installments')
      .select('*')
      .in('transaction_id', transactionIds)
      .order('number', { ascending: true })
    if (error) throw error

    const last = new Map<string, Installment>()
    // ascending order means the last write per transaction is its highest number
    for (const row of data as Installment[]) last.set(row.transaction_id, row)
    return last
  },

  async updateAmount(id: string, amount: number): Promise<Installment> {
    const { data, error } = await supabase
      .from('installments')
      .update({ amount })
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data as Installment
  },

  async updateDueDates(transactionId: string, purchaseDate: string, card?: CardCycle): Promise<void> {
    const calcDue = (number: number) =>
      card ? dueDate(purchaseDate, card, number - 1) : shiftMonths(purchaseDate, number - 1)

    const { data: rows, error: fetchErr } = await supabase
      .from('installments')
      .select('id, number')
      .eq('transaction_id', transactionId)
      .eq('paid', false)
    if (fetchErr) throw fetchErr

    const results = await Promise.all(
      (rows as { id: string; number: number }[]).map(({ id, number }) =>
        supabase.from('installments').update({ due_date: calcDue(number) }).eq('id', id)
      )
    )
    const failed = results.find((r) => r.error)
    if (failed?.error) throw failed.error
  },

  async deleteUnpaidAfter(transactionId: string, keepCount: number): Promise<void> {
    const { error } = await supabase
      .from('installments')
      .delete()
      .eq('transaction_id', transactionId)
      .eq('paid', false)
      .gt('number', keepCount)
    if (error) throw error
  },

  async updateAllUnpaid(transactionId: string, amount: number): Promise<void> {
    const { error } = await supabase
      .from('installments')
      .update({ amount })
      .eq('transaction_id', transactionId)
      .eq('paid', false)
    if (error) throw error
  },

  // Updates every unpaid installment from `fromDueDate` onward, so a recurring
  // charge can change "from this month on" without rewriting settled history.
  async updateUnpaidFrom(transactionId: string, fromDueDate: string, amount: number): Promise<void> {
    const { error } = await supabase
      .from('installments')
      .update({ amount })
      .eq('transaction_id', transactionId)
      .eq('paid', false)
      .gte('due_date', fromDueDate)
    if (error) throw error
  },

  async togglePaid(id: string, paid: boolean): Promise<Installment> {
    const { data, error } = await supabase
      .from('installments')
      .update({ paid })
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data as Installment
  },

  // Unpaid installments ordered by due date. Overdue ones are INCLUDED, and sort
  // first, because an overdue bill is the most important thing to surface.
  async listUpcoming(userId: string, limit: number): Promise<RichInstallment[]> {
    const { data, error } = await supabase
      .from('installments')
      .select(RICH_SELECT)
      .eq('transaction.user_id', userId)
      .eq('paid', false)
      .order('due_date')
      .limit(limit)

    if (error) throw error
    return (data as unknown[]).map(toRich)
  },

  async listActiveInstallmentGroups(userId: string, fromDate?: string): Promise<ActiveInstallmentGroup[]> {
    const cutoff = fromDate ?? todayISO()

    const { data, error } = await supabase
      .from('installments')
      .select('number, amount, transaction_id, transaction:transactions!inner(id, description, category_id, card_id, purchase_date, total_installments)')
      .eq('transaction.user_id', userId)
      .eq('transaction.type', 'credit_card')
      .gt('transaction.total_installments', 1)
      .eq('paid', false)
      .gte('due_date', cutoff)
      .order('number')

    if (error) throw error

    const groupMap = new Map<string, ActiveInstallmentGroup>()
    for (const row of data as unknown as Array<{
      number: number
      amount: number
      transaction_id: string
      transaction: { id: string; description: string; category_id: string; card_id: string | null; purchase_date: string; total_installments: number }
    }>) {
      const tx = row.transaction
      if (!groupMap.has(tx.id)) {
        groupMap.set(tx.id, {
          transactionId: tx.id,
          description: tx.description,
          category_id: tx.category_id,
          card_id: tx.card_id,
          purchase_date: tx.purchase_date,
          // rows are ordered by number, so this is the earliest open installment:
          // the representative monthly amount, never the rounded final one
          monthlyAmount: row.amount,
          totalInstallments: tx.total_installments,
          remaining: 0,
        })
      }
      groupMap.get(tx.id)!.remaining++
    }

    return Array.from(groupMap.values())
  },

  async deleteOne(id: string): Promise<void> {
    const { error } = await supabase.from('installments').delete().eq('id', id)
    if (error) throw error
  },

  async deleteFromDateOnward(transactionId: string, fromDueDate: string): Promise<void> {
    const { error } = await supabase
      .from('installments')
      .delete()
      .eq('transaction_id', transactionId)
      .gte('due_date', fromDueDate)
    if (error) throw error

    const { data: remaining, error: checkErr } = await supabase
      .from('installments')
      .select('id')
      .eq('transaction_id', transactionId)
      .limit(1)
    if (checkErr) throw checkErr

    if (!remaining || remaining.length === 0) {
      const { error: delErr } = await supabase.from('transactions').delete().eq('id', transactionId)
      if (delErr) throw delErr
      return
    }

    // The preserved history still points at the transaction, so the row stays —
    // but the recurrence has to be recorded as ending here. Without this mark
    // `useEnsureRecurring` reads it as a recorrente running behind the horizon
    // and refills the very months that were just deleted, so the lançamento
    // reappears on the next mount. Only recurring rows carry an end: a
    // parcelamento has a finite tail and is never auto-extended.
    const { error: endErr } = await supabase
      .from('transactions')
      .update({ recurrence_ends_at: fromDueDate })
      .eq('id', transactionId)
      .eq('is_recurring', true)
    if (endErr) throw endErr
  },

  async setPaidBulk(ids: string[], paid: boolean): Promise<void> {
    if (ids.length === 0) return
    const { error } = await supabase.from('installments').update({ paid }).in('id', ids)
    if (error) throw error
  },

  async listByDateRange(userId: string, fromMonth: string, toMonth: string): Promise<RichInstallment[]> {
    const { data, error } = await supabase
      .from('installments')
      .select(RICH_SELECT)
      .eq('transaction.user_id', userId)
      .gte('due_date', `${fromMonth}-01`)
      .lt('due_date', monthEndExclusive(toMonth))
      .order('due_date')

    if (error) throw error
    return (data as unknown[]).map(toRich)
  },
}
