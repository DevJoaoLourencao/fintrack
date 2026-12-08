// 'price' keeps the installment flat (juros caem, amortização sobe);
// 'sac' keeps the amortização flat and the installment falls every month.
export type FinancingSystem = 'price' | 'sac'

// What an extraordinary payment does to the remaining schedule: shorten the
// loan ('prazo') or lower the installment ('parcela').
export type AmortizationEffect = 'prazo' | 'parcela'

export type FinancingKind = 'imovel' | 'veiculo' | 'outro'

/**
 * The ficha of the thing financed. An apartment and a car share all of the
 * arithmetic and none of the paperwork, so each `kind` carries its own shape
 * and the column holding it is jsonb — a dozen mostly-null columns on
 * `financings` would say the same thing worse.
 *
 * Every field is optional on purpose: the wizard asks for them, but a
 * financing is usable before anyone has the chassi at hand.
 */
export interface ImovelItem {
  tipo?: string
  endereco?: string
  numero?: string
  complemento?: string
  bairro?: string
  cidade?: string
  uf?: string
  cep?: string
  matricula?: string
  area_m2?: number
  quartos?: number
  vagas?: number
}

export interface VeiculoItem {
  marca?: string
  modelo?: string
  ano?: number
  cor?: string
  placa?: string
  renavam?: string
  chassi?: string
  km?: number
}

export interface OutroItem {
  descricao?: string
}

export type FinancingItem = ImovelItem | VeiculoItem | OutroItem

export interface Financing {
  id: string
  user_id: string
  description: string
  kind: FinancingKind
  /** Shaped by `kind`; null while nothing has been filled in. */
  item: FinancingItem | null
  lender: string | null
  system: FinancingSystem
  principal: number
  /** Monthly interest as a percentage: 1.25 means 1,25% ao mês. */
  monthly_rate: number
  total_installments: number
  first_due_date: string
  /**
   * The down payment, paid upfront. Outside `principal`, which is the amount
   * actually financed, and outside the schedule — but part of what the thing
   * cost and of what has been paid for it.
   */
  down_payment: number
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
  | 'description'
  | 'lender'
  | 'notes'
  | 'monthly_charges'
  | 'down_payment'
  | 'kind'
  | 'item'
>

export type DocumentCategory = 'comprovante' | 'contrato' | 'documento' | 'foto'

/**
 * Metadata for a file in the `financing-docs` bucket. The bytes live at
 * `path` = <user_id>/<financing_id>/<uuid>.<ext>, and the bucket's policy
 * reads that first segment to keep one user out of another's folder.
 */
export interface FinancingDocument {
  id: string
  user_id: string
  financing_id: string
  path: string
  name: string
  size_bytes: number
  mime_type: string | null
  category: DocumentCategory
  notes: string | null
  created_at: string
}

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
