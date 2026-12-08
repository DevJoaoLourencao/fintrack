import { clsx } from 'clsx'
import { CheckIcon } from '@radix-ui/react-icons'
import type { FinancingInstallment } from '@/domain'
import { Button } from '@/components/ui/Button'
import { Stat } from '@/components/ui/Stat'
import type { RichFinancing } from '@/hooks/useFinancings'
import { useMoney } from '@/hooks/useMoney'
import { formatDate, todayISO } from '@/lib/dateUtils'

/**
 * What you owe, and the one thing you came here to do.
 *
 * A 35-year financing is lived one boleto at a time, so the next installment
 * is treated as an object with a due date and an action rather than as the
 * fourth of four equal metrics — which is where it used to sit, while the
 * button that pays it was the middle of three equal buttons further down.
 *
 * The other three metrics went to two: "já pago" repeated what the progress
 * bar underneath already counts, and the next installment moved up here.
 * Saldo devedor and falta pagar stay because they answer different questions —
 * what is owed now, and what the loan will actually cost by the end.
 */
export function FinancingHeadline({
  financing,
  onPay,
}: {
  financing: RichFinancing
  onPay: (installment: FinancingInstallment) => void
}) {
  const money = useMoney()
  const { summary } = financing
  const charges = financing.monthly_charges
  const next = summary.nextDue
  const overdue = next != null && next.due_date < todayISO()
  const shortened = summary.totalRows !== financing.total_installments

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]">
        {/* The next installment, as the thing you act on. */}
        <div
          className={clsx(
            'flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 shadow-card-md sm:flex-row sm:items-center',
            overdue ? 'border-red-500/40' : 'border-border/50',
          )}
        >
          {next ? (
            <>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  {/* Denominador é o tamanho real do parcelamento, não o prazo
                      contratado: amortizações encurtam o schedule, e comparar
                      a posição numa coisa contra o total da outra fazia "3 de
                      420" conviver com "410 em aberto" sem fechar. */}
                  Parcela {next.number} de {summary.totalRows}
                  {' · '}
                  <span className={clsx(overdue && 'font-medium text-red-500')}>
                    {overdue ? 'venceu' : 'vence'} {formatDate(next.due_date)}
                  </span>
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-foreground">
                  {money(summary.nextDueTotal)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  juros {money(next.interest)} · amortização {money(next.principal)}
                  {charges > 0 && <> · encargos {money(charges)}</>}
                </p>
              </div>
              <Button onClick={() => onPay(next)} className="flex-shrink-0">
                <CheckIcon className="mr-1.5 h-4 w-4" />
                Pagar parcela {next.number}
              </Button>
            </>
          ) : (
            <div>
              <p className="text-xs text-muted-foreground">Nada em aberto</p>
              <p className="mt-1 text-2xl font-bold text-green-500">Quitado</p>
              <p className="mt-1 text-xs text-muted-foreground">
                As {summary.totalRows} parcelas foram pagas.
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <Stat
            label="Saldo devedor"
            value={money(summary.balance)}
            sub={summary.settled ? 'Quitado' : `${summary.openCount} parcelas em aberto`}
            tone={summary.settled ? 'green' : undefined}
          />
          <Stat
            label="Falta pagar"
            value={money(summary.remainingToPay)}
            sub={
              charges > 0
                ? `inclui ${money(summary.interestAhead)} de juros e ${money(summary.chargesAhead)} de encargos`
                : `inclui ${money(summary.interestAhead)} de juros`
            }
          />
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {summary.paidCount} de {summary.totalRows} parcelas pagas
            {shortened && (
              <span className="ml-1.5">
                · contrato de {financing.total_installments}
                <span
                  className={clsx(
                    'ml-1 font-medium',
                    summary.totalRows < financing.total_installments
                      ? 'text-green-500'
                      : 'text-muted-foreground',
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
          <span className="tabular-nums">{summary.progressPct.toFixed(0)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-1.5 rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${summary.progressPct}%` }}
          />
        </div>
      </div>
    </div>
  )
}
