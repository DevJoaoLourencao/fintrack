import { useState } from 'react'
import type { FinancingInstallment } from '@/domain'
import { Sheet, SheetActions } from '@/components/ui/Sheet'
import { Field, FieldGroup, Input } from '@/components/ui/Form'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { Stat, StatRow } from '@/components/ui/Stat'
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    pay.mutate(
      { installment, paidAt, paidAmount, totalInstallments },
      { onSuccess: () => onOpenChange(false) }
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Parcela ${installment.number}/${totalInstallments}`}
      description={`Vencimento em ${formatDate(installment.due_date)}`}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* What this installment is made of, before you change the amount. */}
        <StatRow columns={charges > 0 ? 4 : 3} className="mt-1">
          <Stat label="Juros" value={formatCurrency(installment.interest)} />
          <Stat label="Amortização" value={formatCurrency(installment.principal)} />
          {charges > 0 && <Stat label="Seguros e taxas" value={formatCurrency(charges)} />}
          <Stat label="Saldo após" value={formatCurrency(installment.balance_after)} />
        </StatRow>

        <FieldGroup
          footer={
            differs
              ? `Diferente do previsto de ${formatCurrency(expected)}. O saldo devedor segue o contrato — ajuste com uma amortização se pagou a mais.`
              : `Saldo devedor antes desta parcela: ${formatCurrency(balanceBefore(installment))}`
          }
        >
          <Field label="Valor pago">
            <CurrencyInput value={paidAmount} onChange={setPaidAmount} />
          </Field>
          <Field label="Data do pagamento">
            <Input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
          </Field>
        </FieldGroup>

        <SheetActions
          confirmLabel="Confirmar pagamento"
          loading={pay.isPending}
          disabled={paidAmount <= 0 || !paidAt}
          cancelLabel={null}
        />
      </form>
    </Sheet>
  )
}
