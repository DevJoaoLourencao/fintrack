import type {
  AmortizationEffect,
  Financing,
  FinancingAmortization,
  FinancingBalanceUpdate,
  FinancingCreate,
  FinancingEdit,
  FinancingInstallment,
} from '@/domain'
import { supabase } from '@/lib/supabase'
import {
  balanceBefore,
  buildSchedule,
  rebuildAfterAmortization,
  rebuildFromBalance,
} from '@/lib/financingUtils'

/**
 * Rewriting a schedule and recording the event that caused it are one write,
 * so they go through a Postgres function and commit or roll back together
 * (`20261207145349_financing_atomic_writes.sql`). The arithmetic still lives
 * only in `lib/financingUtils.ts`: the generated rows travel to the function
 * as jsonb, which is exactly `ScheduleRow`'s shape.
 *
 * That function also refuses to rewrite a tail with paid installments inside
 * it, and its upsert never writes the payment columns at all. Those two guards
 * are why the hand-rolled compensation this service used to carry is gone —
 * there is no half-applied state left to undo.
 */
function rpcFailed(error: { message: string }): never {
  if (error.message.includes('FINANCING_PAID_IN_TAIL')) {
    throw new Error(
      'Há parcelas pagas depois da primeira em aberto. ' +
        'Acerte a ordem dos pagamentos antes de amortizar ou atualizar pelo extrato.',
    )
  }
  if (error.message.includes('FINANCING_NOT_FOUND')) {
    throw new Error('Financiamento não encontrado ou de outro usuário.')
  }
  throw error as Error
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
   * installments is unreadable in every screen, so the two inserts are one
   * transaction rather than an insert plus a best-effort delete.
   */
  async create(data: FinancingCreate): Promise<Financing> {
    const schedule = buildSchedule({
      balance: data.principal,
      ratePct: data.monthly_rate,
      installments: data.total_installments,
      system: data.system,
      firstDueDate: data.first_due_date,
    })

    const { data: row, error } = await supabase
      .rpc('create_financing_with_schedule', {
        p_financing: data,
        p_rows: schedule,
      })
      .single()

    if (error) rpcFailed(error)
    return row as Financing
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

  // Installments, amortisations and documents cascade away in the database.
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
   * Re-anchors the schedule on the balance the bank reports. Not a payment: it
   * moves the schedule and never touches the "já pago" total.
   */
  async create(input: SyncBalanceInput): Promise<{ installment: number; term: number }> {
    const { financing, unpaid, balance, termMonths, appliedAt, notes } = input
    if (unpaid.length === 0) throw new Error('Financiamento já quitado.')

    const first = unpaid[0]
    const previous = balanceBefore(first)
    const rebuilt = rebuildFromBalance({ financing, unpaid, balance, termMonths })
    if (rebuilt.length === 0) throw new Error('Informe um saldo e um prazo maiores que zero.')

    const { error } = await supabase.rpc('sync_financing_balance', {
      p_financing_id: financing.id,
      p_rows: rebuilt,
      p_last_number: rebuilt[rebuilt.length - 1].number,
      p_balance: balance,
      p_previous: previous,
      p_term_months: rebuilt.length,
      p_applied_at: appliedAt,
      p_from_number: first.number,
      p_notes: notes,
    })

    if (error) rpcFailed(error)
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
   * balance and the event is recorded alongside it, in one transaction.
   */
  async create(input: AmortizeInput): Promise<AmortizeResult> {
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

    // Measured here because this is the only moment both tails exist: the old
    // one is still in memory and the new one has only just been generated.
    const interestBefore = unpaid.reduce((sum, r) => sum + r.interest, 0)
    const interestAfter = rebuilt.reduce((sum, r) => sum + r.interest, 0)
    const interestSaved = Math.round((interestBefore - interestAfter) * 100) / 100
    const monthsSaved = unpaid.length - rebuilt.length

    const { error } = await supabase.rpc('amortize_financing', {
      p_financing_id: financing.id,
      p_rows: rebuilt,
      // Settling leaves nothing open: the prune stops just before the tail.
      p_last_number: settled ? first.number - 1 : rebuilt[rebuilt.length - 1].number,
      p_amount: amount,
      p_effect: effect,
      p_applied_at: appliedAt,
      p_from_number: first.number,
      p_interest_saved: interestSaved,
      p_months_saved: monthsSaved,
      p_notes: notes,
    })

    if (error) rpcFailed(error)

    return {
      settled,
      monthsSaved,
      interestSaved,
      newInstallment: rebuilt[0]?.amount ?? 0,
    }
  },
}
