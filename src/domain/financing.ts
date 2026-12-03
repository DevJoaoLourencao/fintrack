// 'price' keeps the installment flat (juros caem, amortização sobe);
// 'sac' keeps the amortização flat and the installment falls every month.
export type FinancingSystem = 'price' | 'sac'

// What an extraordinary payment does to the remaining schedule: shorten the
// loan ('prazo') or lower the installment ('parcela').
export type AmortizationEffect = 'prazo' | 'parcela'

export interface Financing {
  id: string
  user_id: string
  description: string
  lender: string | null
  system: FinancingSystem
  principal: number
  /** Monthly interest as a percentage: 1.25 means 1,25% ao mês. */
  monthly_rate: number
  total_installments: number
  first_due_date: string
  /**
   * Seguros (MIP/DFI) and taxa de administração charged alongside the
   * installment. They are part of what the bank debits but amortise nothing,
   * so they never reach the schedule — only the totals on screen.
   */
  monthly_charges: number
  notes: string | null
  created_at: string
}

export type FinancingCreate = Omit<Financing, 'id' | 'user_id' | 'created_at'>

/**
 * Editable without touching the schedule — the contract terms are not.
 * `monthly_charges` belongs here because it is display-only: seguros are
 * recalculated by the bank over the years and changing them rewrites nothing.
 */
export type FinancingEdit = Pick<
  Financing,
  'description' | 'lender' | 'notes' | 'monthly_charges'
>

export interface FinancingInstallment {
  id: string
  user_id: string
  financing_id: string
  number: number
  due_date: string
  /** Scheduled installment: `interest` + `principal`. */
  amount: number
  interest: number
  principal: number
  /** Outstanding balance once this installment is settled. */
  balance_after: number
  paid: boolean
  paid_at: string | null
  /** What was actually paid, when it differs from `amount`. */
  paid_amount: number | null
  created_at: string
}

/** A generated schedule row, before it reaches the database. */
export type FinancingInstallmentCreate = Omit<FinancingInstallment, 'id' | 'created_at'>

export interface FinancingAmortization {
  id: string
  user_id: string
  financing_id: string
  amount: number
  effect: AmortizationEffect
  applied_at: string
  from_number: number
  /**
   * Interest this amortisation avoided, measured against the schedule in force
   * when it was applied — the only moment that comparison exists, since the old
   * tail is replaced immediately after. `null` predates the measurement.
   */
  interest_saved: number | null
  /** Installments the loan dropped. `null` predates the measurement. */
  months_saved: number | null
  notes: string | null
  created_at: string
}

/**
 * The balance as the statement reports it, used to re-anchor a projection that
 * an index (TR) has pulled away from reality. Not a payment: it moves the
 * schedule, never the "já pago" total.
 */
export interface FinancingBalanceUpdate {
  id: string
  user_id: string
  financing_id: string
  balance: number
  /** What the schedule projected at that point, so the drift stays visible. */
  previous: number
  /** "Meses restantes" from the statement — the tail is rebuilt with exactly this many. */
  term_months: number
  applied_at: string
  from_number: number
  notes: string | null
  created_at: string
}

export type FinancingBalanceUpdateCreate = Omit<
  FinancingBalanceUpdate,
  'id' | 'user_id' | 'created_at'
>

export type FinancingAmortizationCreate = Omit<
  FinancingAmortization,
  'id' | 'user_id' | 'created_at'
>
