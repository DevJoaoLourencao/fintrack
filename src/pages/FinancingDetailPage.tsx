import { useState } from 'react'
import type { FinancingInstallment } from '@/domain'
import { useNavigate, useParams } from 'react-router-dom'
import { Pencil1Icon } from '@radix-ui/react-icons'
import { Button } from '@/components/ui/Button'
import { Page, EmptyState } from '@/components/ui/Page'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { FinancingHeadline } from '@/components/features/financings/FinancingHeadline'
import { PayInstallmentDialog } from '@/components/features/financings/PayInstallmentDialog'
import { FinancingOverview } from '@/components/features/financings/FinancingOverview'
import { FinancingSchedule } from '@/components/features/financings/FinancingSchedule'
import { FinancingDocuments } from '@/components/features/financings/FinancingDocuments'
import { FinancingDialog } from '@/components/features/financings/FinancingDialog'
import { itemSummary, kindLabel } from '@/components/features/financings/itemFields'
import { useFinancings } from '@/hooks/useFinancings'
import { FINANCING_SYSTEM_LABELS, monthlyToAnnualRate } from '@/lib/financingUtils'

type Tab = 'parcelamento' | 'detalhes' | 'documentos'

/**
 * One financing, as a page.
 *
 * This was a dialog with a hub of three buttons leading to three sub-views.
 * The hub existed because a dialog has no room to show them at once and no
 * address to link to — neither constraint applies to a route. The views are a
 * segmented control now, the schedule gets the full width it needed, and the
 * browser's back button works.
 */
export function FinancingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: financings, isLoading } = useFinancings()
  const [editOpen, setEditOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('parcelamento')
  // The page owns this because two places open it now: the headline's button
  // and any row in the schedule.
  const [payTarget, setPayTarget] = useState<FinancingInstallment | null>(null)

  const financing = financings.find((f) => f.id === id) ?? null

  if (isLoading) {
    return (
      <Page title="Carregando…">
        <div className="h-24 animate-pulse rounded-2xl bg-fill" />
        <div className="h-64 animate-pulse rounded-2xl bg-fill" />
      </Page>
    )
  }

  if (!financing) {
    return (
      <Page title="Financiamento">
        <EmptyState
          title="Este financiamento não existe mais"
          message="Ele pode ter sido excluído. Veja os financiamentos que continuam ativos."
          action={<Button onClick={() => navigate('/financiamentos')}>Ver financiamentos</Button>}
        />
      </Page>
    )
  }

  const bem = itemSummary(financing.kind, financing.item)
  const taxa = monthlyToAnnualRate(financing.monthly_rate).toLocaleString('pt-BR', {
    maximumFractionDigits: 2,
  })
  const subtitle = [
    kindLabel(financing.kind),
    financing.lender,
    FINANCING_SYSTEM_LABELS[financing.system],
    `${taxa}% a.a.`,
    bem,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Page
      title={financing.description}
      subtitle={subtitle}
      actions={
        <Button variant="tinted" onClick={() => setEditOpen(true)}>
          <Pencil1Icon className="h-4 w-4" />
          Editar
        </Button>
      }
    >
      <FinancingHeadline financing={financing} onPay={setPayTarget} />

      <div className="flex flex-col gap-4">
        <SegmentedControl
          aria-label="Seção do financiamento"
          value={tab}
          onChange={setTab}
          className="sm:max-w-md"
          segments={[
            { value: 'parcelamento', label: 'Parcelamento' },
            { value: 'detalhes', label: 'Detalhes' },
            {
              value: 'documentos',
              label: 'Documentos',
              badge: financing.documents.length || undefined,
            },
          ]}
        />

        {tab === 'parcelamento' && (
          <FinancingSchedule financing={financing} onPay={setPayTarget} />
        )}
        {tab === 'detalhes' && <FinancingOverview financing={financing} />}
        {tab === 'documentos' && (
          <FinancingDocuments financingId={financing.id} documents={financing.documents} />
        )}
      </div>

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
    </Page>
  )
}
