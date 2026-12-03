import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { clsx } from 'clsx'
import type { FinancingInstallment } from '@/domain'
import { Button } from '@/components/ui/Button'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { usePayFinancingInstallment } from '@/hooks/useFinancings'
import { balanceBefore, installmentTotal } from '@/lib/financingUtils'
import { formatCurrency, formatDate, todayISO } from '@/lib/dateUtils'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  installment: FinancingInstallment
  totalInstallments: number
  /** Seguros and taxas the bank debits with this installment. */
  charges: number
}

/**
 * Mounted only while open, so the amount and date are seeded from the
 * installment on mount — a dialog that resynced from an effect showed the
 * previous row's value for a frame.
 *
 * The value is editable because a real payment carries juros de atraso or a
 * discount, and the schedule's figure is only the expectation.
 */
export function PayInstallmentDialog({
  open,
  onOpenChange,
  installment,
  totalInstallments,
  charges,
}: Props) {
  // Seeded with the full debit, charges included — that is the figure on the
  // bank statement, and what gets recorded as actually paid.
  const expected = installmentTotal(installment, charges)
  const [paidAt, setPaidAt] = useState(todayISO())
  const [paidAmount, setPaidAmount] = useState(expected)
  const pay = usePayFinancingInstallment()

  const differs = Math.abs(paidAmount - expected) >= 0.01

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/50 bg-card p-6 shadow-card-lg focus:outline-none">
          <Dialog.Title className="mb-1 text-base font-semibold text-foreground">
            Pagar parcela {installment.number}/{totalInstallments}
          </Dialog.Title>
          <Dialog.Description className="mb-4 text-sm text-muted-foreground">
            Vencimento em {formatDate(installment.due_date)}
          </Dialog.Description>

          <div className={clsx(
            'mb-4 grid gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3 text-center',
            charges > 0 ? 'grid-cols-4' : 'grid-cols-3'
          )}>
            <div>
              <p className="text-[11px] text-muted-foreground">Juros</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">
                {formatCurrency(installment.interest)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Amortização</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">
                {formatCurrency(installment.principal)}
              </p>
            </div>
            {charges > 0 && (
              <div>
                <p className="text-[11px] text-muted-foreground">Seguros/taxas</p>
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {formatCurrency(charges)}
                </p>
              </div>
            )}
            <div>
              <p className="text-[11px] text-muted-foreground">Saldo após</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">
                {formatCurrency(installment.balance_after)}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground">Valor pago</label>
              <CurrencyInput value={paidAmount} onChange={setPaidAmount} className="mt-1" />
              {differs && (
                <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                  Diferente do previsto de {formatCurrency(expected)}. O saldo
                  devedor segue o contrato — ajuste com uma amortização se pagou a mais.
                </p>
              )}
            </div>

            <div>
              <label className="text-sm text-muted-foreground">Data do pagamento</label>
              <input
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                className={clsx(
                  'mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground',
                  'focus:outline-none focus:ring-2 focus:ring-primary transition-colors'
                )}
              />
            </div>

            <p className="text-xs text-muted-foreground">
              Saldo devedor antes desta parcela: {formatCurrency(balanceBefore(installment))}
            </p>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pay.isPending}>
              Cancelar
            </Button>
            <Button
              loading={pay.isPending}
              disabled={paidAmount <= 0 || !paidAt}
              onClick={() =>
                pay.mutate(
                  { installment, paidAt, paidAmount, totalInstallments },
                  { onSuccess: () => onOpenChange(false) }
                )
              }
            >
              Confirmar pagamento
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
