import type {
  AmortizationEffect,
  Financing,
  FinancingAmortization,
  FinancingBalanceUpdate,
  FinancingCreate,
  FinancingEdit,
  FinancingInstallment,
  FinancingInstallmentCreate,
} from '@/domain'
import { supabase } from '@/lib/supabase'
import {
  balanceBefore,
  buildSchedule,
  rebuildAfterAmortization,
  rebuildFromBalance,
  type ScheduleRow,
} from '@/lib/financingUtils'

function toRows(
  userId: string,
  financingId: string,
  schedule: ScheduleRow[],
): FinancingInstallmentCreate[] {
  return schedule.map((row) => ({
    user_id: userId,
    financing_id: financingId,
    number: row.number,
    due_date: row.due_date,
    amount: row.amount,
    interest: row.interest,
    principal: row.principal,
    balance_after: row.balance_after,
    paid: false,
    paid_at: null,
    paid_amount: null,
  }))
}

// Writes a tail of schedule rows, updating the ones that already sit on those
// numbers. The unique constraint on (financing_id, number) is what makes this
// an in-place rewrite rather than a pile of duplicates.
async function upsertRows(rows: FinancingInstallmentCreate[]): Promise<void> {
  if (rows.length === 0) return
  const { error } = await supabase
    .from('financing_installments')
    .upsert(rows, { onConflict: 'financing_id,number' })
  if (error) throw error
}

// Drops open installments past `lastNumber`. Reducing the term leaves a tail of
// rows the rebuilt schedule no longer reaches, and they would otherwise keep
// showing up as owed. Paid rows are never touched — history stays put.
async function deleteOpenAfter(financingId: string, lastNumber: number): Promise<void> {
  const { error } = await supabase
    .from('financing_installments')
    .delete()
    .eq('financing_id', financingId)
    .eq('paid', false)
    .gt('number', lastNumber)
  if (error) throw error
}

export const financingService = {
  async list(userId: string): Promise<Financing[]> {
    const { data, error } = await supabase
      .from('financings')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return data as Financing[]
  },

  /**
   * Creates the contract and its whole schedule. A financing with no
   * installments is unreadable in every screen, so a failed schedule insert
   * takes the contract down with it instead of leaving an orphan row.
   */
  async create(userId: string, data: FinancingCreate): Promise<Financing> {
    const { data: row, error } = await supabase
      .from('financings')
      .insert({ ...data, user_id: userId })
      .select()
      .single()
    if (error) throw error
    const financing = row as Financing

    const schedule = buildSchedule({
      balance: data.principal,
      ratePct: data.monthly_rate,
      installments: data.total_installments,
      system: data.system,
      firstDueDate: data.first_due_date,
    })

    try {
      await upsertRows(toRows(userId, financing.id, schedule))
    } catch (err) {
      await supabase.from('financings').delete().eq('id', financing.id)
      throw err
    }

    return financing
  },

  // Only the labels. Changing principal, rate, term or first due date would
  // invalidate every generated row, including the paid ones, so that is a new
  // financing rather than an edit.
  async update(id: string, data: Partial<FinancingEdit>): Promise<Financing> {
    const { data: row, error } = await supabase
      .from('financings')
      .update(data)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return row as Financing
  },

  // Installments and amortisations cascade away in the database.
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('financings').delete().eq('id', id)
    if (error) throw error
  },
}

export const financingInstallmentService = {
  /** Every installment the user owns, so the list page costs one round trip. */
  async listByUser(userId: string): Promise<FinancingInstallment[]> {
    const { data, error } = await supabase
      .from('financing_installments')
      .select('*')
      .eq('user_id', userId)
      .order('number', { ascending: true })
    if (error) throw error
    return data as FinancingInstallment[]
  },

  async pay(
    id: string,
    { paidAt, paidAmount }: { paidAt: string; paidAmount: number },
  ): Promise<FinancingInstallment> {
    const { data, error } = await supabase
      .from('financing_installments')
      .update({ paid: true, paid_at: paidAt, paid_amount: paidAmount })
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data as FinancingInstallment
  },

  async unpay(id: string): Promise<FinancingInstallment> {
    const { data, error } = await supabase
      .from('financing_installments')
      .update({ paid: false, paid_at: null, paid_amount: null })
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data as FinancingInstallment
  },
}

// Puts a tail back exactly as it was: the original rows return to their
// numbers and anything the rebuild created beyond them goes away. Used to undo
// a schedule rewrite whose bookkeeping row failed to land.
async function restoreTail(original: FinancingInstallment[]): Promise<void> {
  if (original.length === 0) return
  await upsertRows(
    original.map((row) => ({
      user_id: row.user_id,
      financing_id: row.financing_id,
      number: row.number,
      due_date: row.due_date,
      amount: row.amount,
      interest: row.interest,
      principal: row.principal,
      balance_after: row.balance_after,
      paid: false,
      paid_at: null,
      paid_amount: null,
    })),
  ).catch(() => {
    // Nothing else to undo — the original failure is what matters.
  })
  await deleteOpenAfter(original[0].financing_id, original[original.length - 1].number).catch(() => {})
}

export interface SyncBalanceInput {
  financing: Financing
  /** The open tail, in installment order. */
  unpaid: FinancingInstallment[]
  /** Saldo devedor as the statement reports it. */
  balance: number
  /** "Meses restantes" from the statement. */
  termMonths: number
  appliedAt: string
  notes: string | null
}

export const financingBalanceService = {
  async listByUser(userId: string): Promise<FinancingBalanceUpdate[]> {
    const { data, error } = await supabase
      .from('financing_balance_updates')
      .select('*')
      .eq('user_id', userId)
      .order('applied_at', { ascending: false })
    if (error) throw error
    return data as FinancingBalanceUpdate[]
  },

  /**
   * Re-anchors the schedule on the balance the bank reports. Same write order
   * as an amortisation — schedule first, bookkeeping last — because only that
   * order can be rolled back from what is still in memory.
   */
  async create(userId: string, input: SyncBalanceInput): Promise<{ installment: number; term: number }> {
    const { financing, unpaid, balance, termMonths, appliedAt, notes } = input
    if (unpaid.length === 0) throw new Error('Financiamento já quitado.')

    const first = unpaid[0]
    const previous = balanceBefore(first)
    const rebuilt = rebuildFromBalance({ financing, unpaid, balance, termMonths })
    if (rebuilt.length === 0) throw new Error('Informe um saldo e um prazo maiores que zero.')

    await upsertRows(toRows(userId, financing.id, rebuilt))
    await deleteOpenAfter(financing.id, rebuilt[rebuilt.length - 1].number)

    const { error } = await supabase.from('financing_balance_updates').insert({
      user_id: userId,
      financing_id: financing.id,
      balance,
      previous,
      term_months: rebuilt.length,
      applied_at: appliedAt,
      from_number: first.number,
      notes,
    })

    if (error) {
      await restoreTail(unpaid)
      throw error
    }

    return { installment: rebuilt[0].amount, term: rebuilt.length }
  },
}

export interface AmortizeInput {
  financing: Financing
  /** The open tail, in installment order. */
  unpaid: FinancingInstallment[]
  amount: number
  effect: AmortizationEffect
  appliedAt: string
  notes: string | null
}

export interface AmortizeResult {
  settled: boolean
  /** Installments the loan dropped — the gain when reducing the term. */
  monthsSaved: number
  /** Interest avoided, against the schedule this replaced. */
  interestSaved: number
  newInstallment: number
}

export const financingAmortizationService = {
  async listByUser(userId: string): Promise<FinancingAmortization[]> {
    const { data, error } = await supabase
      .from('financing_amortizations')
      .select('*')
      .eq('user_id', userId)
      .order('applied_at', { ascending: false })
    if (error) throw error
    return data as FinancingAmortization[]
  },

  /**
   * Applies an extraordinary payment: the open tail is rebuilt from the reduced
   * balance and the event is recorded next to it.
   *
   * The schedule is rewritten first and the event written last, because a
   * failure there can be undone — the original tail is still in memory. The
   * other order would leave an amortisation on the screen that no installment
   * reflects.
   */
  async create(userId: string, input: AmortizeInput): Promise<AmortizeResult> {
    const { financing, unpaid, amount, effect, appliedAt, notes } = input
    if (unpaid.length === 0) throw new Error('Financiamento já quitado.')

    const first = unpaid[0]
    // Settling and failing both come back as an empty schedule, and they are
    // not the same thing: covering the whole balance ends the financing, while
    // an installment that cannot cover the month's interest is impossible.
    const settled = amount >= balanceBefore(first)
    const rebuilt = rebuildAfterAmortization({ financing, unpaid, amount, effect })

    if (!settled && rebuilt.length === 0) {
      throw new Error('A parcela atual não cobre os juros do saldo. Use "reduzir parcela".')
    }

    await upsertRows(toRows(userId, financing.id, rebuilt))
    const lastNumber = settled ? first.number - 1 : rebuilt[rebuilt.length - 1].number
    await deleteOpenAfter(financing.id, lastNumber)

    // Measured here because this is the only moment both tails exist: the old
    // one is still in memory and the new one has just been written.
    const interestBefore = unpaid.reduce((sum, r) => sum + r.interest, 0)
    const interestAfter = rebuilt.reduce((sum, r) => sum + r.interest, 0)
    const interestSaved = Math.round((interestBefore - interestAfter) * 100) / 100
    const monthsSaved = unpaid.length - rebuilt.length

    const { error } = await supabase.from('financing_amortizations').insert({
      user_id: userId,
      financing_id: financing.id,
      amount,
      effect,
      applied_at: appliedAt,
      from_number: first.number,
      interest_saved: interestSaved,
      months_saved: monthsSaved,
      notes,
    })

    if (error) {
      await restoreTail(unpaid)
      throw error
    }

    return {
      settled,
      monthsSaved,
      interestSaved,
      newInstallment: rebuilt[0]?.amount ?? 0,
    }
  },
}
