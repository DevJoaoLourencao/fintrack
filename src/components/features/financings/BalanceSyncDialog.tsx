import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRightIcon } from '@radix-ui/react-icons'
import type { Financing, FinancingBalanceUpdate, FinancingInstallment } from '@/domain'
import { Button } from '@/components/ui/Button'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { useSyncFinancingBalance } from '@/hooks/useFinancings'
import { balanceBefore, previewBalanceSync } from '@/lib/financingUtils'
import { formatCurrency, formatDateShort, todayISO } from '@/lib/dateUtils'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  financing: Financing
  /** The open tail, in installment order. */
  unpaid: FinancingInstallment[]
  /** The previous sync, to catch a statement being copied in twice. */
  lastSync?: FinancingBalanceUpdate
}

function Row({ label, before, after }: { label: string; before: string; after: string }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1.5 text-xs tabular-nums">
        <span className="text-muted-foreground line-through">{before}</span>
        <ArrowRightIcon className="h-3 w-3 text-muted-foreground" />
        <span className="font-semibold text-foreground">{after}</span>
      </span>
    </div>
  )
}

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-colors'

/**
 * Copies the two figures the statement prints — saldo devedor and meses
 * restantes — into the schedule.
 *
 * A generated Price table assumes nothing but the installments touches the
 * balance. An indexed contract breaks that immediately: TR corrects the balance
 * every month, so the real saldo drifts from any projection and can even rise.
 * Forecasting the index is not possible, so the honest move is to re-anchor on
 * the statement whenever the user has it in front of them.
 */
export function BalanceSyncDialog({ open, onOpenChange, financing, unpaid, lastSync }: Props) {
  const projected = unpaid.length > 0 ? balanceBefore(unpaid[0]) : 0
  const [balance, setBalance] = useState(projected)
  const [termMonths, setTermMonths] = useState(unpaid.length)
  const [appliedAt, setAppliedAt] = useState(todayISO())
  const [notes, setNotes] = useState('')
  const sync = useSyncFinancingBalance()

  const preview =
    balance > 0 && termMonths > 0
      ? previewBalanceSync({ financing, unpaid, balance, termMonths })
      : null
  const blocked = balance <= 0 || termMonths <= 0 || sync.isPending

  // Re-entering a statement already copied in is an easy mistake, and a costly
  // one: the months are counted from the first open installment, so repeating
  // them after paying one stretches the loan by exactly the parcelas paid in
  // between. The figures are the same, the result is not.
  const repeating =
    !!lastSync &&
    Math.abs(balance - lastSync.balance) < 0.01 &&
    termMonths === lastSync.term_months

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border/50 bg-card p-6 shadow-card-lg focus:outline-none">
          <Dialog.Title className="mb-1 text-base font-semibold text-foreground">
            Atualizar pelo extrato
          </Dialog.Title>
          <Dialog.Description className="mb-4 text-sm text-muted-foreground">
            Copie o saldo devedor e os meses restantes que o banco mostra. As parcelas em aberto são
            recalculadas a partir deles.
          </Dialog.Description>

          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground">Saldo devedor do extrato</label>
              <CurrencyInput value={balance} onChange={setBalance} className="mt-1" />
              <p className="mt-1 text-xs text-muted-foreground">
                Projeção atual do app: {formatCurrency(projected)}
              </p>
            </div>

            <div>
              <label className="text-sm text-muted-foreground">Meses restantes</label>
              <input
                type="number"
                min="1"
                value={Number.isFinite(termMonths) ? termMonths : ''}
                onChange={(e) => setTermMonths(Number(e.target.value))}
                className={inputClass}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Hoje o app projeta {unpaid.length}{' '}
                {unpaid.length === 1 ? 'parcela' : 'parcelas'} em aberto.
              </p>
            </div>

            <div>
              <label className="text-sm text-muted-foreground">Data do extrato</label>
              <input
                type="date"
                value={appliedAt}
                onChange={(e) => setAppliedAt(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="text-sm text-muted-foreground">Observações (opcional)</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: após correção pela TR"
                className={inputClass}
              />
            </div>

            {lastSync && (
              <p className="text-xs text-muted-foreground">
                Última atualização: {formatCurrency(lastSync.balance)} em {lastSync.term_months}{' '}
                parcelas, em {formatDateShort(lastSync.applied_at)}.
              </p>
            )}

            {repeating && (
              <div className="rounded-xl border border-amber-400/50 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-950/20">
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Esse é o mesmo saldo e prazo que você já registrou em{' '}
                  {formatDateShort(lastSync.applied_at)}. Se pagou parcelas desde então, os meses
                  restantes do extrato diminuíram na mesma medida — repetir o número alonga o
                  financiamento.
                </p>
              </div>
            )}

            {preview && (
              <div className="rounded-xl border border-border bg-muted/40 px-4 py-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Depois da atualização
                </p>
                <Row
                  label="Saldo devedor"
                  before={formatCurrency(preview.projectedBalance)}
                  after={formatCurrency(preview.newBalance)}
                />
                <Row
                  label="Parcela"
                  before={formatCurrency(preview.installmentBefore + financing.monthly_charges)}
                  after={formatCurrency(preview.installmentAfter + financing.monthly_charges)}
                />
                <Row
                  label="Parcelas restantes"
                  before={String(preview.termBefore)}
                  after={String(preview.termAfter)}
                />
                {Math.abs(preview.drift) >= 0.01 && (
                  <p className="mt-1.5 border-t border-border pt-1.5 text-xs text-muted-foreground">
                    {preview.drift > 0 ? (
                      <>
                        O extrato está{' '}
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          {formatCurrency(preview.drift)} acima
                        </span>{' '}
                        da projeção — típico de contrato corrigido pela TR.
                      </>
                    ) : (
                      <>
                        O extrato está{' '}
                        <span className="font-semibold text-green-600 dark:text-green-400">
                          {formatCurrency(Math.abs(preview.drift))} abaixo
                        </span>{' '}
                        da projeção.
                      </>
                    )}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <Button variant="plain" onClick={() => onOpenChange(false)} disabled={sync.isPending}>
              Cancelar
            </Button>
            <Button
              loading={sync.isPending}
              disabled={blocked}
              onClick={() =>
                sync.mutate(
                  { financing, unpaid, balance, termMonths, appliedAt, notes: notes || null },
                  { onSuccess: () => onOpenChange(false) }
                )
              }
            >
              Atualizar
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
