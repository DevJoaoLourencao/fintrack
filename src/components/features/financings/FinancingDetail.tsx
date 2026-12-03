import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { clsx } from 'clsx'
import { CheckIcon, Cross2Icon, ScissorsIcon, UpdateIcon } from '@radix-ui/react-icons'
import type { FinancingInstallment } from '@/domain'
import { Button } from '@/components/ui/Button'
import type { RichFinancing } from '@/hooks/useFinancings'
import { useUnpayFinancingInstallment } from '@/hooks/useFinancings'
import {
  AMORTIZATION_EFFECT_LABELS,
  amortizationTotals,
  FINANCING_SYSTEM_LABELS,
  installmentTotal,
  monthlyToAnnualRate,
  paidValue,
} from '@/lib/financingUtils'
import { formatCurrency, formatDateShort, todayISO } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { PayInstallmentDialog } from './PayInstallmentDialog'
import { AmortizationDialog } from './AmortizationDialog'
import { BalanceSyncDialog } from './BalanceSyncDialog'

const HIDDEN_VALUE = '••••••'
const PAGE = 40

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  financing: RichFinancing
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'green' | 'red' }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={clsx(
        'mt-1 text-lg font-bold tabular-nums',
        tone === 'green' ? 'text-green-500' : tone === 'red' ? 'text-red-500' : 'text-foreground'
      )}>
        {value}
      </p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

export function FinancingDetail({ open, onOpenChange, financing }: Props) {
  const { hideValues } = useHideValuesStore()
  const [onlyOpen, setOnlyOpen] = useState(true)
  const [limit, setLimit] = useState(PAGE)
  const [payTarget, setPayTarget] = useState<FinancingInstallment | null>(null)
  const [amortizeOpen, setAmortizeOpen] = useState(false)
  const [syncOpen, setSyncOpen] = useState(false)
  const unpay = useUnpayFinancingInstallment()

  const { summary, installments } = financing
  const charges = financing.monthly_charges
  // An amortisation or a statement sync reshapes the schedule, so the number of
  // rows stops matching the contracted term. Showing only one of the two reads
  // like a bug ("cadastrei 420, por que diz 416?").
  const shortened = summary.totalRows !== financing.total_installments
  const economia = amortizationTotals(financing.amortizations)
  const unpaid = installments.filter((i) => !i.paid)
  const today = todayISO()

  const money = (v: number) => (hideValues ? HIDDEN_VALUE : formatCurrency(v))

  const visible = (onlyOpen ? unpaid : installments).slice(0, limit)
  const totalVisible = onlyOpen ? unpaid.length : installments.length

  return (
    <>
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[94vh] w-[96vw] max-w-6xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border/50 bg-card p-5 shadow-card-lg focus:outline-none md:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Dialog.Title className="truncate text-base font-semibold text-foreground">
                  {financing.description}
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">
                  {financing.lender ? `${financing.lender} · ` : ''}
                  {FINANCING_SYSTEM_LABELS[financing.system]} ·{' '}
                  {financing.monthly_rate.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}% a.m.
                  {' · '}
                  {monthlyToAnnualRate(financing.monthly_rate).toLocaleString('pt-BR', {
                    maximumFractionDigits: 2,
                  })}
                  % a.a.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="Fechar"
                >
                  <Cross2Icon className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat
                label="Saldo devedor"
                value={money(summary.balance)}
                sub={summary.settled ? 'Quitado' : `${summary.openCount} parcelas em aberto`}
                tone={summary.settled ? 'green' : undefined}
              />
              <Stat
                label="Já pago"
                value={money(summary.paidAmount)}
                sub={shortened
                  ? `${summary.paidCount} de ${summary.totalRows} · ${financing.total_installments} contratadas`
                  : `${summary.paidCount} de ${summary.totalRows} parcelas`}
              />
              <Stat
                label="Falta pagar"
                value={money(summary.remainingToPay)}
                sub={charges > 0
                  ? `${money(summary.interestAhead)} de juros + ${money(summary.chargesAhead)} de encargos`
                  : `${money(summary.interestAhead)} de juros`}
              />
              <Stat
                label="Próxima parcela"
                value={summary.nextDue ? money(summary.nextDueTotal) : '—'}
                sub={summary.nextDue
                  ? charges > 0
                    ? `${formatDateShort(summary.nextDue.due_date)} · inclui ${money(charges)} de encargos`
                    : formatDateShort(summary.nextDue.due_date)
                  : 'Nada em aberto'}
                tone={summary.overdueCount > 0 ? 'red' : undefined}
              />
            </div>

            {/* Progress */}
            <div className="mt-4">
              <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {summary.paidCount}/{summary.totalRows} parcelas
                  {shortened && (
                    <span className="ml-1.5">
                      · contrato de {financing.total_installments}
                      <span
                        className={clsx(
                          'ml-1 font-medium',
                          summary.totalRows < financing.total_installments
                            ? 'text-green-500'
                            : 'text-muted-foreground'
                        )}
                      >
                        ({summary.totalRows > financing.total_installments ? '+' : ''}
                        {summary.totalRows - financing.total_installments})
                      </span>
                    </span>
                  )}
                  {summary.overdueCount > 0 && (
                    <span className="ml-2 font-medium text-red-500">
                      {summary.overdueCount} em atraso
                    </span>
                  )}
                </span>
                <span>{summary.progressPct.toFixed(0)}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-1.5 rounded-full bg-primary transition-all"
                  style={{ width: `${summary.progressPct}%` }}
                />
              </div>
            </div>

            {/* Actions */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button onClick={() => setAmortizeOpen(true)} disabled={summary.settled}>
                <ScissorsIcon className="mr-1.5 h-4 w-4" />
                Amortizar
              </Button>
              {summary.nextDue && (
                <Button variant="ghost" onClick={() => setPayTarget(summary.nextDue)}>
                  <CheckIcon className="mr-1.5 h-4 w-4" />
                  Pagar parcela {summary.nextDue.number}
                </Button>
              )}
              <Button variant="ghost" onClick={() => setSyncOpen(true)} disabled={summary.settled}>
                <UpdateIcon className="mr-1.5 h-4 w-4" />
                Atualizar pelo extrato
              </Button>
            </div>

            {/* Amortisation history */}
            {financing.amortizations.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Amortizações
                  </p>
                  {economia.interestSaved > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {money(economia.amount)} amortizados ·{' '}
                      <span className="font-bold text-green-600 dark:text-green-400">
                        {money(economia.interestSaved)}
                      </span>{' '}
                      de juros evitados (estimativa)
                      {economia.monthsSaved > 0 && ` · ${economia.monthsSaved} parcelas a menos`}
                      {economia.unmeasured > 0 && ` (${economia.unmeasured} sem medição)`}
                    </p>
                  )}
                </div>
                <div className="divide-y divide-border rounded-xl border border-border">
                  {financing.amortizations.map((a) => (
                    <div key={a.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">
                          {money(a.amount)}
                          <span className="ml-2 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            {AMORTIZATION_EFFECT_LABELS[a.effect]}
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateShort(a.applied_at)} · a partir da parcela {a.from_number}
                          {a.months_saved ? ` · ${a.months_saved} parcelas a menos` : ''}
                          {a.notes ? ` · ${a.notes}` : ''}
                        </p>
                        {a.interest_saved != null && a.interest_saved > 0 && (
                          <p className="text-xs font-medium text-green-600 dark:text-green-400">
                            {money(a.interest_saved)} de juros evitados
                            <span className="font-normal text-muted-foreground"> · estimativa</span>
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {financing.balanceUpdates.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Atualizações pelo extrato
                </p>
                <div className="divide-y divide-border rounded-xl border border-border">
                  {financing.balanceUpdates.map((u) => (
                    <div key={u.id} className="px-4 py-2.5">
                      <p className="text-sm font-medium text-foreground">
                        Saldo {money(u.balance)}
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          em {u.term_months} {u.term_months === 1 ? 'parcela' : 'parcelas'}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateShort(u.applied_at)} · projeção era {money(u.previous)}
                        {u.notes ? ` · ${u.notes}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Schedule */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Parcelas
                </p>
                <div className="flex gap-1 rounded-lg border border-border bg-muted/40 p-0.5">
                  {([true, false] as const).map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      onClick={() => { setOnlyOpen(v); setLimit(PAGE) }}
                      className={clsx(
                        'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                        onlyOpen === v
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {v ? 'Em aberto' : 'Todas'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[52vh] overflow-auto rounded-xl border border-border">
                <table className="w-full min-w-[640px] text-sm">
                  {/*
                    * The wrapper is the scroll container, which is what lets the
                    * header stick: 415 rows otherwise scroll their own labels away.
                    */}
                  <thead className="sticky top-0 z-10 bg-card">
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="px-3 py-2 text-left font-medium">Nº</th>
                      <th className="px-3 py-2 text-left font-medium">Vencimento</th>
                      <th className="px-3 py-2 text-right font-medium">Parcela</th>
                      <th className="px-3 py-2 text-right font-medium">Juros</th>
                      <th className="px-3 py-2 text-right font-medium">Amortização</th>
                      {charges > 0 && (
                        <th className="px-3 py-2 text-right font-medium">Encargos</th>
                      )}
                      <th className="px-3 py-2 text-right font-medium">Saldo</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visible.map((row) => {
                      const overdue = !row.paid && row.due_date < today
                      return (
                        <tr
                          key={row.id}
                          className={clsx('transition-colors hover:bg-muted/40', row.paid && 'opacity-60')}
                        >
                          <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.number}</td>
                          <td className="px-3 py-2">
                            <span className={clsx('tabular-nums', overdue ? 'font-medium text-red-500' : 'text-foreground')}>
                              {formatDateShort(row.due_date)}
                            </span>
                            {row.paid && row.paid_at && (
                              <span className="ml-1.5 text-xs text-green-500">
                                pago {formatDateShort(row.paid_at)}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-medium tabular-nums text-foreground">
                            {money(row.paid ? paidValue(row) : installmentTotal(row, charges))}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                            {money(row.interest)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                            {money(row.principal)}
                          </td>
                          {charges > 0 && (
                            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                              {money(charges)}
                            </td>
                          )}
                          <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                            {money(row.balance_after)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {row.paid ? (
                              <button
                                type="button"
                                onClick={() => unpay.mutate(row)}
                                disabled={unpay.isPending}
                                className="rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
                              >
                                Desfazer
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPayTarget(row)}
                                className="rounded-md px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
                              >
                                Pagar
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {limit < totalVisible && (
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + PAGE)}
                  className="mt-2 w-full rounded-lg border border-border py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Mostrar mais ({totalVisible - limit} restantes)
                </button>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {payTarget && (
        <PayInstallmentDialog
          open
          onOpenChange={(o) => { if (!o) setPayTarget(null) }}
          installment={payTarget}
          totalInstallments={summary.totalRows}
          charges={charges}
        />
      )}

      {syncOpen && (
        <BalanceSyncDialog
          open
          onOpenChange={(o) => { if (!o) setSyncOpen(false) }}
          financing={financing}
          unpaid={unpaid}
          lastSync={financing.balanceUpdates[0]}
        />
      )}

      {amortizeOpen && (
        <AmortizationDialog
          open
          onOpenChange={(o) => { if (!o) setAmortizeOpen(false) }}
          financing={financing}
          unpaid={unpaid}
        />
      )}
    </>
  )
}
