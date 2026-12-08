import { useState } from 'react'
import { clsx } from 'clsx'
import { ScissorsIcon, UpdateIcon } from '@radix-ui/react-icons'
import type { FinancingInstallment } from '@/domain'
import { Button } from '@/components/ui/Button'
import type { RichFinancing } from '@/hooks/useFinancings'
import { useUnpayFinancingInstallment } from '@/hooks/useFinancings'
import {
  AMORTIZATION_EFFECT_LABELS,
  amortizationTotals,
  installmentTotal,
  paidAfterTailStart,
  paidValue,
} from '@/lib/financingUtils'
import { formatDateShort, todayISO } from '@/lib/dateUtils'
import { useMoney } from '@/hooks/useMoney'
import { AmortizationDialog } from './AmortizationDialog'
import { BalanceSyncDialog } from './BalanceSyncDialog'

const PAGE = 40

/**
 * O parcelamento: as acoes sobre o contrato, o historico de amortizacoes e
 * atualizacoes, e a tabela parcela a parcela.
 */
export function FinancingSchedule({
  financing,
  onPay,
}: {
  financing: RichFinancing
  onPay: (installment: FinancingInstallment) => void
}) {
  const [onlyOpen, setOnlyOpen] = useState(true)
  const [limit, setLimit] = useState(PAGE)
  const [amortizeOpen, setAmortizeOpen] = useState(false)
  const [syncOpen, setSyncOpen] = useState(false)
  const unpay = useUnpayFinancingInstallment()

  const { summary, installments } = financing
  const charges = financing.monthly_charges
  const economia = amortizationTotals(financing.amortizations)
  const unpaid = installments.filter((i) => !i.paid)
  const today = todayISO()
  // Rebuilding the tail assumes everything from the first open installment on
  // is still open. Paying out of order, or undoing one payment in the middle,
  // breaks that — and the arithmetic would be meaningless, so the actions that
  // rewrite the schedule are closed until the order is sorted out.
  const paidAhead = paidAfterTailStart(installments)
  const gapped = paidAhead.length > 0

  const money = useMoney()

  const visible = (onlyOpen ? unpaid : installments).slice(0, limit)
  const totalVisible = onlyOpen ? unpaid.length : installments.length

  return (
    <>
      {gapped && (
        <div className="mt-3 rounded-xl border border-yellow-500/40 bg-yellow-500/5 px-4 py-3">
          <p className="text-sm font-medium text-yellow-700 dark:text-yellow-400">
            Pagamentos fora de ordem
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            A parcela {unpaid[0]?.number} está em aberto, mas a{' '}
            {paidAhead.length === 1
              ? `${paidAhead[0].number} já foi paga`
              : `${paidAhead.map((r) => r.number).join(', ')} já foram pagas`}
            . Amortizar ou atualizar pelo extrato reescreve o parcelamento a partir
            da primeira parcela em aberto, e não há como fazer isso sem passar por
            cima desses pagamentos. Pague a {unpaid[0]?.number} — ou desfaça os
            pagamentos adiantados — para liberar as duas ações.
          </p>
        </div>
      )}

      {/* Schedule */}
      <div className="mt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">Parcelas</h3>
          <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => setAmortizeOpen(true)}
                disabled={summary.settled || gapped}
              >
                <ScissorsIcon className="mr-1.5 h-4 w-4" />
                Amortizar
              </Button>
              <Button
                variant="ghost"
                onClick={() => setSyncOpen(true)}
                disabled={summary.settled || gapped}
              >
                <UpdateIcon className="mr-1.5 h-4 w-4" />
                Atualizar pelo extrato
              </Button>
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
                          onClick={() => onPay(row)}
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

      {/* O histórico vem depois do que ele explica: são eventos que já
          reformaram este parcelamento, não o estado dele hoje. Ficavam
          acima da tabela, entre você e a parcela que veio pagar. */}
      {(financing.amortizations.length > 0 || financing.balanceUpdates.length > 0) && (
        <div className="mt-6 space-y-5 border-t border-border pt-5">
      {/* Amortisation history */}
      {financing.amortizations.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-sm font-semibold text-foreground">Amortizações</h3>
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
        <div>
          <h3 className="mb-2 text-sm font-semibold text-foreground">
            Atualizações pelo extrato
          </h3>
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
        </div>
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
