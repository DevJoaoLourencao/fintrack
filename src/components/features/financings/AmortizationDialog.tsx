import { useState } from 'react'
import { clsx } from 'clsx'
import { ArrowRightIcon } from '@radix-ui/react-icons'
import type { AmortizationEffect, Financing, FinancingInstallment } from '@/domain'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { useAmortizeFinancing } from '@/hooks/useFinancings'
import { AMORTIZATION_EFFECT_LABELS, balanceBefore, previewAmortization } from '@/lib/financingUtils'
import { formatCurrency, todayISO } from '@/lib/dateUtils'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  financing: Financing
  /** The open tail, in installment order. */
  unpaid: FinancingInstallment[]
}

function PreviewRow({ label, before, after }: { label: string; before: string; after: string }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <span className="text-xs text-label-2">{label}</span>
      <span className="flex items-center gap-1.5 text-xs tabular-nums">
        <span className="text-label-2 line-through">{before}</span>
        <ArrowRightIcon className="h-3 w-3 text-label-2" />
        <span className="font-semibold text-foreground">{after}</span>
      </span>
    </div>
  )
}

/**
 * An extraordinary payment, and what it does to the rest of the schedule.
 * The preview comes from the same pure functions the write uses, so what is on
 * screen is what gets persisted.
 */
export function AmortizationDialog({ open, onOpenChange, financing, unpaid }: Props) {
  const [amount, setAmount] = useState(0)
  const [effect, setEffect] = useState<AmortizationEffect>('prazo')
  const [appliedAt, setAppliedAt] = useState(todayISO())
  const [notes, setNotes] = useState('')
  const amortize = useAmortizeFinancing()

  const balance = unpaid.length > 0 ? balanceBefore(unpaid[0]) : 0
  const preview = amount > 0 ? previewAmortization({ financing, unpaid, amount, effect }) : null
  const exceedsBalance = amount > balance
  const blocked = amount <= 0 || exceedsBalance || !!preview?.impossible

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Amortizar financiamento"
      description={
        <>
          Saldo devedor de {formatCurrency(balance)} em {unpaid.length}{' '}
          {unpaid.length === 1 ? 'parcela' : 'parcelas'}
        </>
      }
      size="sm"
    >
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-label-2">Valor da amortização</label>
              <CurrencyInput
                value={amount}
                onChange={setAmount}
                hasError={exceedsBalance}
                className="mt-1"
              />
              {exceedsBalance && (
                <p className="mt-1.5 text-sm text-danger">
                  Acima do saldo devedor. Para quitar, use exatamente {formatCurrency(balance)}.
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-label-2">O que reduzir</label>
              <div className="mt-1 flex gap-2">
                {(['prazo', 'parcela'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setEffect(opt)}
                    className={clsx(
                      'flex-1 rounded-md border py-2 text-sm font-medium transition-colors',
                      effect === opt
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-label-2 hover:text-foreground'
                    )}
                  >
                    {AMORTIZATION_EFFECT_LABELS[opt]}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-label-2">
                {effect === 'prazo'
                  ? 'A parcela continua a mesma e o financiamento termina antes.'
                  : 'O prazo continua o mesmo e a parcela cai.'}
              </p>
            </div>

            <div>
              <label className="text-sm font-medium text-label-2">Data</label>
              <input
                type="date"
                value={appliedAt}
                onChange={(e) => setAppliedAt(e.target.value)}
                className="mt-1.5 w-full rounded-lg bg-fill px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40 transition-colors"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-label-2">Observações (opcional)</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: 13º salário, FGTS..."
                className="mt-1.5 w-full rounded-lg bg-fill px-3 py-2 text-base text-foreground placeholder:text-label-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40 transition-colors"
              />
            </div>

            {preview && !exceedsBalance && (
              <div className="rounded-xl border border-border bg-fill px-4 py-3">
                {preview.settles ? (
                  <p className="text-sm font-medium text-success">
                    Quita o financiamento: as {unpaid.length}{' '}
                    {unpaid.length === 1 ? 'parcela restante' : 'parcelas restantes'} deixam de existir.
                  </p>
                ) : preview.impossible ? (
                  <p className="text-sm text-danger">
                    A parcela atual de {formatCurrency(preview.installmentBefore)} não cobre os juros
                    do saldo. Escolha "reduzir parcela".
                  </p>
                ) : (
                  <>
                    <p className="mb-1 text-sm font-medium text-label-2">
                      Depois da amortização
                    </p>
                    <PreviewRow
                      label="Saldo devedor"
                      before={formatCurrency(preview.balanceBefore)}
                      after={formatCurrency(preview.balanceAfter)}
                    />
                    <PreviewRow
                      label={financing.monthly_charges > 0 ? 'Parcela (com encargos)' : 'Parcela'}
                      before={formatCurrency(preview.installmentBefore + financing.monthly_charges)}
                      after={formatCurrency(preview.installmentAfter + financing.monthly_charges)}
                    />
                    <PreviewRow
                      label="Parcelas restantes"
                      before={String(preview.termBefore)}
                      after={String(preview.termAfter)}
                    />
                    <div className="mt-1 border-t border-separator pt-1.5 flex items-center justify-between">
                      <span className="text-xs text-label-2">Juros economizados</span>
                      <span className="text-sm font-bold tabular-nums text-success">
                        {formatCurrency(preview.interestBefore - preview.interestAfter)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="mt-6">
            <Button
              block
              size="lg"
              loading={amortize.isPending}
              disabled={blocked}
              onClick={() =>
                amortize.mutate(
                  { financing, unpaid, amount, effect, appliedAt, notes: notes || null },
                  { onSuccess: () => onOpenChange(false) }
                )
              }
            >
              {preview?.settles ? 'Quitar' : 'Amortizar'}
            </Button>
          </div>
    </Sheet>
  )
}
