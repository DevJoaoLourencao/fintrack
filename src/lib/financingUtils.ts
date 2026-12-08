import type {
  AmortizationEffect,
  Financing,
  FinancingAmortization,
  FinancingInstallment,
  FinancingSystem,
} from '@/domain'
import { shiftMonths, todayISO } from './dateUtils'

// Every figure is rounded to centavos as it is produced. Carrying full floats
// through a 420-month schedule and rounding only on screen made the last
// installment disagree with the balance by a few centavos.
function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** `monthly_rate` is stored as a percentage: 1.25 → 0.0125. */
export function toMonthlyRate(pct: number): number {
  return pct / 100
}

/**
 * Contracts are quoted ao ano and the schedule is built ao mês, so the two
 * conversions live here. These are *equivalent* (compound) rates — 8,17% a.a.
 * is 0,6564% a.m., not 8,17/12 — which is what a taxa efetiva means.
 *
 * Reading an annual rate as monthly is not a small error: at 8,17% ao mês a
 * 240.000 Price loan charges 19.608 of interest a month and amortises nothing.
 */
export function effectiveAnnualToMonthlyRate(annualPct: number): number {
  if (annualPct <= 0) return 0
  return (Math.pow(1 + annualPct / 100, 1 / 12) - 1) * 100
}

/**
 * The other convention, and the one most contracts print: a nominal annual
 * rate is simply twelve monthly rates, so 8,17% a.a. nominal is 0,680833% a.m.
 * and compounds to 8,48% a.a. effective. Both readings are legitimate — which
 * one a contract means is on the contract, so the form asks.
 */
export function nominalAnnualToMonthlyRate(annualPct: number): number {
  if (annualPct <= 0) return 0
  return annualPct / 12
}

export type RateUnit = 'am' | 'aa_nominal' | 'aa_efetiva'

export const RATE_UNIT_LABELS: Record<RateUnit, string> = {
  am: '% a.m.',
  aa_nominal: '% a.a. nominal',
  aa_efetiva: '% a.a. efetiva',
}

/** The monthly rate a typed figure means, given the unit it was typed in. */
export function toMonthlyRatePct(value: number, unit: RateUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  if (unit === 'am') return value
  if (unit === 'aa_nominal') return nominalAnnualToMonthlyRate(value)
  return effectiveAnnualToMonthlyRate(value)
}

export function monthlyToAnnualRate(monthlyPct: number): number {
  if (monthlyPct <= 0) return 0
  return (Math.pow(1 + monthlyPct / 100, 12) - 1) * 100
}

/** `monthly_rate` is numeric(9,6), so the stored value is what gets shown. */
export function roundRate(pct: number): number {
  return Math.round(pct * 1e6) / 1e6
}

/** Parcela fixa de um financiamento Price. */
export function pricePayment(balance: number, ratePct: number, installments: number): number {
  if (installments <= 0) return 0
  const i = toMonthlyRate(ratePct)
  if (i === 0) return round2(balance / installments)
  return round2((balance * i) / (1 - Math.pow(1 + i, -installments)))
}

export interface ScheduleRow {
  number: number
  due_date: string
  amount: number
  interest: number
  principal: number
  balance_after: number
}

// A payment that never covers the month's interest amortises nothing, so the
// fixed-payment walk below would run forever. Cap it and let the caller treat
// an empty schedule as "essa parcela não cobre os juros".
const MAX_MONTHS = 1200

export interface FixedTermInput {
  balance: number
  ratePct: number
  installments: number
  system: FinancingSystem
  firstDueDate: string
  startNumber?: number
}

/**
 * Schedule for a known term — the installment follows from the balance. Used to
 * generate a new financing, and to rebuild the tail when an amortisation should
 * lower the installment instead of shortening the loan.
 */
export function buildSchedule({
  balance,
  ratePct,
  installments,
  system,
  firstDueDate,
  startNumber = 1,
}: FixedTermInput): ScheduleRow[] {
  const i = toMonthlyRate(ratePct)
  const payment = system === 'price' ? pricePayment(balance, ratePct, installments) : 0
  const flatPrincipal = system === 'sac' ? round2(balance / installments) : 0

  const rows: ScheduleRow[] = []
  let left = round2(balance)

  for (let k = 0; k < installments; k++) {
    const interest = round2(left * i)
    const isLast = k === installments - 1
    // The last installment absorbs the rounding residue, so the balance lands
    // exactly on zero instead of a few centavos either side.
    const share = isLast ? left : system === 'price' ? round2(payment - interest) : flatPrincipal
    const principal = Math.min(Math.max(share, 0), left)
    left = round2(left - principal)
    rows.push({
      number: startNumber + k,
      due_date: shiftMonths(firstDueDate, k),
      amount: round2(principal + interest),
      interest,
      principal,
      balance_after: left,
    })
  }

  return rows
}

export interface FixedPaymentInput {
  balance: number
  ratePct: number
  /** Price: the installment to keep. */
  payment: number
  /** SAC: the amortisation share to keep. */
  flatPrincipal?: number
  system: FinancingSystem
  firstDueDate: string
  startNumber?: number
}

/**
 * Schedule for a known payment — the term follows from the balance. This is the
 * "amortizar reduzindo o prazo" case: the installment stays where it is and the
 * loan ends sooner.
 *
 * Returns an empty array when the payment cannot cover the first month's
 * interest, which is the caller's signal that the request is impossible.
 */
export function buildScheduleByPayment({
  balance,
  ratePct,
  payment,
  flatPrincipal,
  system,
  firstDueDate,
  startNumber = 1,
}: FixedPaymentInput): ScheduleRow[] {
  const i = toMonthlyRate(ratePct)
  const rows: ScheduleRow[] = []
  let left = round2(balance)

  while (left > 0 && rows.length < MAX_MONTHS) {
    const interest = round2(left * i)
    const share = system === 'sac' ? (flatPrincipal ?? 0) : round2(payment - interest)
    if (share <= 0) return []
    const principal = Math.min(share, left)
    left = round2(left - principal)
    rows.push({
      number: startNumber + rows.length,
      due_date: shiftMonths(firstDueDate, rows.length),
      amount: round2(principal + interest),
      interest,
      principal,
      balance_after: left,
    })
  }

  return rows
}

type ScheduleLike = Pick<FinancingInstallment, 'principal' | 'balance_after'>

/** What is still owed when an installment comes due, before paying it. */
export function balanceBefore(row: ScheduleLike): number {
  return round2(row.balance_after + row.principal)
}

export type FinancingTerms = Pick<Financing, 'system' | 'monthly_rate'>

/**
 * The payments that sit past the start of the open tail.
 *
 * Every rebuild below generates a *contiguous* block from `unpaid[0].number`,
 * but "open" is not contiguous: any row can be paid, or have its payment
 * undone, from the schedule table. With 8, 9 and 10 paid and 7 reopened, a
 * rebuild from 7 emits 7, 8, 9, 10… — rows that land on top of real payments,
 * and a balance for 7 that ignores three installments which have already left
 * the account.
 *
 * So an empty result is the precondition for amortising or re-anchoring: it
 * says everything from the first open installment onward is still open. The
 * database refuses the write regardless; this is what lets the screen say so
 * before the user tries.
 */
export function paidAfterTailStart(installments: FinancingInstallment[]): FinancingInstallment[] {
  const rows = [...installments].sort((a, b) => a.number - b.number)
  const firstOpen = rows.find((r) => !r.paid)
  if (!firstOpen) return []
  return rows.filter((r) => r.paid && r.number > firstOpen.number)
}

export interface RebuildInput {
  financing: FinancingTerms
  /** The unpaid tail, in installment order — it is what gets replaced. */
  unpaid: FinancingInstallment[]
  amount: number
  effect: AmortizationEffect
}

/**
 * The schedule that replaces the unpaid tail after an extraordinary payment.
 * An empty result means the amortisation settles the financing outright, or
 * that nothing was open to rebuild.
 */
export function rebuildAfterAmortization({
  financing,
  unpaid,
  amount,
  effect,
}: RebuildInput): ScheduleRow[] {
  if (unpaid.length === 0) return []
  const first = unpaid[0]
  const newBalance = round2(Math.max(0, balanceBefore(first) - amount))
  if (newBalance <= 0) return []

  if (effect === 'parcela') {
    return buildSchedule({
      balance: newBalance,
      ratePct: financing.monthly_rate,
      installments: unpaid.length,
      system: financing.system,
      firstDueDate: first.due_date,
      startNumber: first.number,
    })
  }

  return buildScheduleByPayment({
    balance: newBalance,
    ratePct: financing.monthly_rate,
    payment: first.amount,
    flatPrincipal: first.principal,
    system: financing.system,
    firstDueDate: first.due_date,
    startNumber: first.number,
  })
}

export interface RebuildFromBalanceInput {
  financing: FinancingTerms
  /** The unpaid tail, in installment order — it is what gets replaced. */
  unpaid: FinancingInstallment[]
  /** Saldo devedor exactly as the statement reports it. */
  balance: number
  /** "Meses restantes" from the statement; defaults to the open count. */
  termMonths?: number
}

/**
 * Re-anchors the projection on the balance the bank actually reports.
 *
 * A Price table assumes nothing touches the balance but the schedule itself,
 * and an indexed contract breaks that on day one: TR corrects the balance every
 * month, so the real saldo can even rise while the table says it falls. Rather
 * than pretend to forecast an index, the schedule is rebuilt from the statement
 * whenever the user copies it in — and the term comes from the statement too,
 * which is also how a bank-side amortisation that shortened the loan lands here.
 */
export function rebuildFromBalance({
  financing,
  unpaid,
  balance,
  termMonths,
}: RebuildFromBalanceInput): ScheduleRow[] {
  if (unpaid.length === 0) return []
  const months = Math.max(0, Math.floor(termMonths ?? unpaid.length))
  if (months === 0 || balance <= 0) return []
  const first = unpaid[0]

  return buildSchedule({
    balance,
    ratePct: financing.monthly_rate,
    installments: months,
    system: financing.system,
    firstDueDate: first.due_date,
    startNumber: first.number,
  })
}

export interface BalanceSyncPreview {
  projectedBalance: number
  newBalance: number
  /** Positive when the statement is above the projection — the index at work. */
  drift: number
  installmentBefore: number
  installmentAfter: number
  termBefore: number
  termAfter: number
}

/** What copying the statement in would change, before committing it. */
export function previewBalanceSync(input: RebuildFromBalanceInput): BalanceSyncPreview | null {
  const { unpaid, balance, termMonths } = input
  if (unpaid.length === 0) return null
  const rebuilt = rebuildFromBalance(input)
  const projected = balanceBefore(unpaid[0])

  return {
    projectedBalance: projected,
    newBalance: round2(balance),
    drift: round2(balance - projected),
    installmentBefore: unpaid[0].amount,
    installmentAfter: rebuilt[0]?.amount ?? 0,
    termBefore: unpaid.length,
    termAfter: rebuilt.length || Math.floor(termMonths ?? unpaid.length),
  }
}

// ── Reading a financing back ──────────────────────────────────────────────────

export interface FinancingSummary {
  totalRows: number
  paidCount: number
  openCount: number
  overdueCount: number
  /** Outstanding balance: what the next open installment is charged against. */
  balance: number
  /** Cash already out: the down payment, installments paid, amortisations. */
  paidAmount: number
  /** The down payment on its own, since it is not part of any installment. */
  downPayment: number
  /**
   * What the thing ends up costing: everything paid plus everything still
   * owed, charges included. Not the same as `principal` — that is only the
   * slice the bank lent.
   */
  totalCost: number
  /** Interest still ahead, across the open tail. */
  interestAhead: number
  /** Seguros and taxas still ahead — outside the balance, inside the cash out. */
  chargesAhead: number
  /** Everything still to be paid: open installments plus the charges on them. */
  remainingToPay: number
  nextDue: FinancingInstallment | null
  /** The next installment as the bank debits it, charges included. */
  nextDueTotal: number
  /** The installment plus charges, for the monthly commitment. */
  monthlyCharges: number
  progressPct: number
  settled: boolean
}

/** What a paid installment actually cost, which can differ from the schedule. */
export function paidValue(row: FinancingInstallment): number {
  return row.paid_amount ?? row.amount
}

/**
 * What the bank actually debits: the schedule's installment plus the seguros
 * and taxas carried on the contract. `amount` stays pure — juros + amortização
 * — because that is what the balance is built from.
 */
export function installmentTotal(row: Pick<FinancingInstallment, 'amount'>, charges = 0): number {
  return round2(row.amount + charges)
}

/**
 * The single definition of "saldo devedor", "pago" and "a pagar" for a
 * financing. Every screen reads it from here — inlining this arithmetic is what
 * made the vehicle widgets disagree with each other.
 */
export function financingSummary(
  installments: FinancingInstallment[],
  amortizations: FinancingAmortization[] = [],
  today = todayISO(),
  charges = 0,
  downPayment = 0,
): FinancingSummary {
  const rows = [...installments].sort((a, b) => a.number - b.number)
  const paid = rows.filter((r) => r.paid)
  const open = rows.filter((r) => !r.paid)
  const nextDue = open[0] ?? null

  const amortized = amortizations.reduce((sum, a) => sum + a.amount, 0)

  return {
    totalRows: rows.length,
    paidCount: paid.length,
    openCount: open.length,
    overdueCount: open.filter((r) => r.due_date < today).length,
    balance: nextDue ? balanceBefore(nextDue) : 0,
    paidAmount: round2(
      downPayment + paid.reduce((sum, r) => sum + paidValue(r), 0) + amortized,
    ),
    downPayment,
    interestAhead: round2(open.reduce((sum, r) => sum + r.interest, 0)),
    chargesAhead: round2(charges * open.length),
    remainingToPay: round2(open.reduce((sum, r) => sum + r.amount, 0) + charges * open.length),
    nextDue,
    nextDueTotal: nextDue ? installmentTotal(nextDue, charges) : 0,
    monthlyCharges: charges,
    totalCost: round2(
      downPayment +
        paid.reduce((sum, r) => sum + paidValue(r), 0) +
        amortized +
        open.reduce((sum, r) => sum + r.amount, 0) +
        charges * open.length,
    ),
    progressPct: rows.length === 0 ? 0 : (paid.length / rows.length) * 100,
    settled: rows.length > 0 && open.length === 0,
  }
}

export interface AmortizationPreview {
  balanceBefore: number
  balanceAfter: number
  installmentBefore: number
  installmentAfter: number
  termBefore: number
  termAfter: number
  interestBefore: number
  interestAfter: number
  /** The installment no longer covers the monthly interest — nothing to show. */
  impossible: boolean
  settles: boolean
}

/**
 * What an amortisation would do, before committing it. Pure, so the dialog can
 * show the effect while the amount is still being typed.
 */
export function previewAmortization({
  financing,
  unpaid,
  amount,
  effect,
}: RebuildInput): AmortizationPreview | null {
  if (unpaid.length === 0) return null
  const first = unpaid[0]
  const before = balanceBefore(first)
  const after = round2(Math.max(0, before - amount))
  const rebuilt = rebuildAfterAmortization({ financing, unpaid, amount, effect })
  const settles = after <= 0

  return {
    balanceBefore: before,
    balanceAfter: after,
    installmentBefore: first.amount,
    installmentAfter: rebuilt[0]?.amount ?? 0,
    termBefore: unpaid.length,
    termAfter: rebuilt.length,
    interestBefore: round2(unpaid.reduce((s, r) => s + r.interest, 0)),
    interestAfter: round2(rebuilt.reduce((s, r) => s + r.interest, 0)),
    impossible: !settles && rebuilt.length === 0,
    settles,
  }
}

export interface AmortizationTotals {
  /** Everything paid in extraordinary payments. */
  amount: number
  /** Interest avoided, summing only the amortisations that carry the figure. */
  interestSaved: number
  monthsSaved: number
  count: number
  /** Older rows with no figure recorded — the total understates by these. */
  unmeasured: number
}

/**
 * What the amortisations added up to. Rows registered before the saving was
 * measured carry `null`, and are counted apart rather than as a zero, so the
 * screen can say the total is partial instead of quietly underreporting it.
 */
export function amortizationTotals(list: FinancingAmortization[]): AmortizationTotals {
  let interestSaved = 0
  let monthsSaved = 0
  let unmeasured = 0

  for (const a of list) {
    if (a.interest_saved == null) unmeasured++
    else interestSaved += a.interest_saved
    if (a.months_saved != null) monthsSaved += a.months_saved
  }

  return {
    amount: round2(list.reduce((sum, a) => sum + a.amount, 0)),
    interestSaved: round2(interestSaved),
    monthsSaved,
    count: list.length,
    unmeasured,
  }
}

export const FINANCING_SYSTEM_LABELS: Record<FinancingSystem, string> = {
  price: 'Price (parcela fixa)',
  sac: 'SAC (parcela decrescente)',
}

export const AMORTIZATION_EFFECT_LABELS: Record<AmortizationEffect, string> = {
  prazo: 'Reduzir prazo',
  parcela: 'Reduzir parcela',
}
