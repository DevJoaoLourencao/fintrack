import { useState } from 'react'
import type { FinancingInstallment } from '@/domain'
import { Link, useParams } from 'react-router-dom'
import * as Tabs from '@radix-ui/react-tabs'
import { clsx } from 'clsx'
import { Pencil1Icon } from '@radix-ui/react-icons'
import { Button } from '@/components/ui/Button'
import { FinancingHeadline } from '@/components/features/financings/FinancingHeadline'
import { PayInstallmentDialog } from '@/components/features/financings/PayInstallmentDialog'
import { FinancingOverview } from '@/components/features/financings/FinancingOverview'
import { FinancingSchedule } from '@/components/features/financings/FinancingSchedule'
import { FinancingDocuments } from '@/components/features/financings/FinancingDocuments'
import { FinancingDialog } from '@/components/features/financings/FinancingDialog'
import { itemSummary, kindLabel } from '@/components/features/financings/itemFields'
import { useFinancings } from '@/hooks/useFinancings'
import { FINANCING_SYSTEM_LABELS, monthlyToAnnualRate } from '@/lib/financingUtils'

const TAB_CLASS = clsx(
  'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
  'text-muted-foreground hover:text-foreground',
  'data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm',
)

/**
 * One financing, as a page.
 *
 * This was a dialog with a hub of three buttons leading to three sub-views.
 * The hub existed because a dialog has no room to show them at once and no
 * address to link to — neither constraint applies to a route. The views are
 * tabs now, the schedule gets the full width it needed, and the browser's
 * back button works.
 */
export function FinancingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: financings, isLoading } = useFinancings()
  const [editOpen, setEditOpen] = useState(false)
  // The page owns this because two places open it now: the headline's
  // button and any row in the schedule.
  const [payTarget, setPayTarget] = useState<FinancingInstallment | null>(null)

  const financing = financings.find((f) => f.id === id) ?? null

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    )
  }

  if (!financing) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
        <p className="text-sm font-medium text-foreground">
          Este financiamento não existe mais.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Ele pode ter sido excluído. Veja os financiamentos que continuam ativos.
        </p>
        <Link
          to="/financiamentos"
          className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Ver financiamentos
        </Link>
      </div>
    )
  }

  const bem = itemSummary(financing.kind, financing.item)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-foreground">
            {financing.description}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {kindLabel(financing.kind)}
            {financing.lender ? ` · ${financing.lender}` : ''} ·{' '}
            {FINANCING_SYSTEM_LABELS[financing.system]} ·{' '}
            {monthlyToAnnualRate(financing.monthly_rate).toLocaleString('pt-BR', {
              maximumFractionDigits: 2,
            })}
            % a.a.
            {bem ? ` · ${bem}` : ''}
          </p>
        </div>
        <Button variant="ghost" onClick={() => setEditOpen(true)}>
          <Pencil1Icon className="mr-1.5 h-4 w-4" />
          Editar
        </Button>
      </div>

      <FinancingHeadline financing={financing} onPay={setPayTarget} />

      <Tabs.Root defaultValue="parcelamento">
        <Tabs.List className="flex w-fit gap-1 rounded-xl border border-border bg-muted/40 p-1">
          <Tabs.Trigger value="parcelamento" className={TAB_CLASS}>
            Parcelamento
          </Tabs.Trigger>
          <Tabs.Trigger value="detalhes" className={TAB_CLASS}>
            Detalhes
          </Tabs.Trigger>
          <Tabs.Trigger value="documentos" className={TAB_CLASS}>
            Documentos
            {financing.documents.length > 0 && (
              <span className="ml-1.5 text-xs text-muted-foreground">
                {financing.documents.length}
              </span>
            )}
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="parcelamento" className="mt-4 focus:outline-none">
          <FinancingSchedule financing={financing} onPay={setPayTarget} />
        </Tabs.Content>
        <Tabs.Content value="detalhes" className="mt-4 focus:outline-none">
          <FinancingOverview financing={financing} />
        </Tabs.Content>
        <Tabs.Content value="documentos" className="mt-4 focus:outline-none">
          <FinancingDocuments
            financingId={financing.id}
            documents={financing.documents}
          />
        </Tabs.Content>
      </Tabs.Root>

      {payTarget && (
        <PayInstallmentDialog
          open
          onOpenChange={(o) => {
            if (!o) setPayTarget(null)
          }}
          installment={payTarget}
          totalInstallments={financing.summary.totalRows}
          charges={financing.monthly_charges}
        />
      )}

      {editOpen && (
        <FinancingDialog
          open
          onOpenChange={(o) => {
            if (!o) setEditOpen(false)
          }}
          financing={financing}
        />
      )}
    </div>
  )
}
