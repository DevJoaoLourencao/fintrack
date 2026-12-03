import { useState } from 'react'
import { PlusIcon } from '@radix-ui/react-icons'
import { clsx } from 'clsx'
import { Button } from '@/components/ui/Button'
import { FinancingList } from '@/components/features/financings/FinancingList'
import { FinancingDialog } from '@/components/features/financings/FinancingDialog'
import { useFinancings } from '@/hooks/useFinancings'
import { amortizationTotals } from '@/lib/financingUtils'
import { formatCurrency, formatDateShort } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'

const HIDDEN_VALUE = '••••••'

function SummaryCard({
  label,
  value,
  sub,
  highlight,
}: {
  label: string
  value: string
  sub?: string
  highlight?: 'green' | 'red'
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={clsx(
        'mt-1 text-lg font-bold tabular-nums',
        highlight === 'green' ? 'text-green-500' : highlight === 'red' ? 'text-red-500' : 'text-foreground'
      )}>
        {value}
      </p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

export function FinancingsPage() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const { hideValues } = useHideValuesStore()
  const { data: financings, isLoading } = useFinancings()

  const money = (v: number) => (hideValues ? HIDDEN_VALUE : formatCurrency(v))

  const open = financings.filter((f) => !f.summary.settled)
  const totalBalance = open.reduce((sum, f) => sum + f.summary.balance, 0)
  // What actually leaves the account: installment plus seguros and taxas.
  const monthlyLoad = open.reduce((sum, f) => sum + f.summary.nextDueTotal, 0)
  const totalPaid = financings.reduce((sum, f) => sum + f.summary.paidAmount, 0)
  const overdue = open.reduce((sum, f) => sum + f.summary.overdueCount, 0)

  // Across every financing, settled ones included — the interest avoided does
  // not stop counting when a loan ends.
  const economia = amortizationTotals(financings.flatMap((f) => f.amortizations))

  // The nearest open installment across every financing, as it is debited.
  const nextUp = open
    .filter((f) => f.summary.nextDue !== null)
    .sort((a, b) => a.summary.nextDue!.due_date.localeCompare(b.summary.nextDue!.due_date))[0]
  const nextDue = nextUp?.summary.nextDue ?? null
  const nextDueTotal = nextUp?.summary.nextDueTotal ?? 0

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-foreground">Financiamentos</h2>
        <Button onClick={() => setDialogOpen(true)}>
          <PlusIcon className="mr-1.5 h-4 w-4" />
          Cadastrar Financiamento
        </Button>
      </div>

      <div
        className={clsx(
          'grid grid-cols-1 gap-3 sm:grid-cols-2',
          economia.count > 0 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
        )}
      >
        <SummaryCard
          label="Saldo devedor total"
          value={money(totalBalance)}
          sub={`${open.length} ${open.length === 1 ? 'financiamento ativo' : 'financiamentos ativos'}`}
        />
        <SummaryCard
          label="Compromisso mensal"
          value={money(monthlyLoad)}
          sub="Soma das próximas parcelas"
        />
        <SummaryCard
          label="Já pago"
          value={money(totalPaid)}
          sub="Parcelas pagas e amortizações"
        />
        <SummaryCard
          label={overdue > 0 ? 'Parcelas em atraso' : 'Próximo vencimento'}
          value={overdue > 0 ? String(overdue) : nextDue ? formatDateShort(nextDue.due_date) : '—'}
          sub={overdue > 0
            ? 'Verifique os financiamentos abaixo'
            : nextDueTotal > 0 ? money(nextDueTotal) : 'Nada em aberto'}
          highlight={overdue > 0 ? 'red' : undefined}
        />
        {economia.count > 0 && (
          <SummaryCard
            label="Economia com amortizações"
            value={money(economia.interestSaved)}
            sub={`${money(economia.amount)} amortizados`
              + (economia.monthsSaved > 0 ? ` · ${economia.monthsSaved} parcelas a menos` : '')}
            highlight="green"
          />
        )}
      </div>

      <FinancingList financings={financings} isLoading={isLoading} />

      {dialogOpen && (
        <FinancingDialog open onOpenChange={setDialogOpen} />
      )}
    </div>
  )
}
