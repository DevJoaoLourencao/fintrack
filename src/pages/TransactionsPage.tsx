import { MonthSelector } from '@/components/features/MonthSelector'
import { AssinaturasPanel } from '@/components/features/transactions/AssinaturasPanel'
import { AvulsosSection } from '@/components/features/transactions/AvulsosSection'
import { CardSection } from '@/components/features/transactions/CardSection'
import { RecurrentesSection } from '@/components/features/transactions/RecurrentesSection'
import { TransactionDialog } from '@/components/features/transactions/TransactionDialog'
import { Button } from '@/components/ui/Button'
import { Page, EmptyState } from '@/components/ui/Page'
import { Stat, StatRow } from '@/components/ui/Stat'
import { useInstallmentsByMonth } from '@/hooks/useInstallments'
import { useInvoicesQuery } from '@/hooks/useInvoices'
import { formatCurrency } from '@/lib/dateUtils'
import { computeHybridTotal } from '@/lib/invoiceUtils'
import { useFiltersStore } from '@/stores/filtersStore'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { ListBulletIcon, PlusIcon } from '@radix-ui/react-icons'
import { useMemo, useState } from 'react'
import { maskMoney } from '@/lib/money'

// ── SummaryRow ────────────────────────────────────────────────────────────────

interface SummaryRowProps {
  grandTotal: number
  cardTotal: number
  recurrentesTotal: number
  subscriptionOnCardTotal: number
  cardStatus: { paid: number; pending: number; total: number }
  hideValues: boolean
}

/** Joins the parts of a breakdown with the interpunct the platform uses. */
function parts(...bits: (string | false | null | undefined)[]) {
  const kept = bits.filter(Boolean) as string[]
  return kept.length > 0 ? kept.join(' · ') : undefined
}

function SummaryRow({
  grandTotal,
  cardTotal,
  recurrentesTotal,
  subscriptionOnCardTotal,
  cardStatus,
  hideValues,
}: SummaryRowProps) {
  const fmt = (v: number) => maskMoney(v, hideValues)
  const recurrentesComAssinaturas = recurrentesTotal + subscriptionOnCardTotal
  const paidPct = cardStatus.total > 0 ? (cardStatus.paid / cardStatus.total) * 100 : 0

  return (
    <StatRow columns={3}>
      <Stat
        label="Total do mês"
        value={fmt(grandTotal)}
        sub={
          !hideValues && grandTotal > 0
            ? parts(
                cardTotal > 0 && `${formatCurrency(cardTotal)} cartões`,
                recurrentesTotal > 0 && `${formatCurrency(recurrentesTotal)} recorrentes`
              )
            : undefined
        }
      />

      <Stat
        label="Cartões"
        value={fmt(cardTotal)}
        sub={
          cardStatus.total > 0
            ? parts(
                cardStatus.paid > 0 && `${cardStatus.paid} paga${cardStatus.paid > 1 ? 's' : ''}`,
                cardStatus.pending > 0 &&
                  `${cardStatus.pending} pendente${cardStatus.pending > 1 ? 's' : ''}`
              )
            : undefined
        }
      >
        {cardStatus.total > 0 && (
          // How much of the month's card load is already settled. A meter,
          // not a chart: two colours, no labels, the number is above it.
          <div
            className="mt-2 h-1 w-full overflow-hidden rounded-full bg-fill-2"
            role="progressbar"
            aria-valuenow={Math.round(paidPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Faturas pagas no mês"
          >
            <div
              className="h-full rounded-full bg-success transition-[width] duration-500 ease-spring"
              style={{ width: `${paidPct}%` }}
            />
          </div>
        )}
      </Stat>

      <Stat
        label="Recorrentes e assinaturas"
        value={fmt(recurrentesComAssinaturas)}
        sub={
          !hideValues && (recurrentesTotal > 0 || subscriptionOnCardTotal > 0)
            ? parts(
                recurrentesTotal > 0 && `${formatCurrency(recurrentesTotal)} débito`,
                subscriptionOnCardTotal > 0 &&
                  `${formatCurrency(subscriptionOnCardTotal)} no cartão`
              )
            : undefined
        }
      />
    </StatRow>
  )
}

// ── TransactionsPage ──────────────────────────────────────────────────────────

export function TransactionsPage() {
  const { hideValues } = useHideValuesStore()
  const [dialogOpen, setDialogOpen] = useState(false)
  const { selectedMonth } = useFiltersStore()
  const { data: installments = [], isLoading } = useInstallmentsByMonth(selectedMonth)
  const { data: invoices = [] } = useInvoicesQuery()

  // Cartões: tudo que tem card_id (credit_card + subscription no cartão)
  const cardItems = useMemo(
    () => installments.filter((i) => !!i.transaction.card_id),
    [installments]
  )

  // Recorrentes/Débitos: cobrança mensal fora do cartão (boleto, débito, PIX).
  // Inclui assinaturas sem cartão, que antes não entravam em nenhuma seção.
  const recurrentesItems = useMemo(
    () =>
      installments
        .filter(
          (i) =>
            (i.transaction.type === 'recurring' || i.transaction.type === 'subscription') &&
            !i.transaction.card_id
        )
        .sort((a, b) => b.amount - a.amount),
    [installments]
  )

  // Avulsos: credit_card sem cartão
  const avulsosItems = useMemo(
    () =>
      installments
        .filter((i) => i.transaction.type === 'credit_card' && !i.transaction.card_id)
        .sort((a, b) => b.amount - a.amount),
    [installments]
  )

  const monthInvoices = useMemo(
    () => invoices.filter((inv) => inv.month === selectedMonth),
    [invoices, selectedMonth]
  )

  // Hybrid card total: invoice.amount when registered for a card, tracked
  // items when not.
  const cardTotal = useMemo(() => {
    const invoiceByCard = new Map(monthInvoices.map((inv) => [inv.card_id, inv]))
    const cardIds = [
      ...new Set(
        cardItems.map((i) => i.transaction.card_id).filter((id): id is string => !!id)
      ),
    ]
    const counted = new Set<string>()
    let total = 0
    for (const cardId of cardIds) {
      const inv = invoiceByCard.get(cardId)
      total += inv
        ? inv.amount
        : cardItems
            .filter((i) => i.transaction.card_id === cardId)
            .reduce((s, i) => s + i.amount, 0)
      counted.add(cardId)
    }
    // invoices for cards without tracked items
    for (const inv of monthInvoices) {
      if (!counted.has(inv.card_id)) total += inv.amount
    }
    return total
  }, [cardItems, monthInvoices])

  const recurrentesTotal = useMemo(
    () => recurrentesItems.reduce((sum, i) => sum + i.amount, 0),
    [recurrentesItems]
  )

  const subscriptionItems = useMemo(
    () =>
      installments
        .filter((i) => i.transaction.type === 'subscription')
        .sort((a, b) => b.amount - a.amount),
    [installments]
  )

  // Subscription breakdown: amounts from tracked subscription installments on
  // cards (approximate — superseded by invoice when one is registered).
  const subscriptionOnCardTotal = useMemo(
    () =>
      cardItems
        .filter((i) => i.transaction.type === 'subscription')
        .reduce((sum, i) => sum + i.amount, 0),
    [cardItems]
  )

  // Grand total: invoices supersede tracked card items; non-card items
  // counted directly.
  const grandTotal = useMemo(
    () => computeHybridTotal(installments, monthInvoices, selectedMonth),
    [installments, monthInvoices, selectedMonth]
  )

  const cardStatus = useMemo(() => {
    const invoiceByCard = new Map(monthInvoices.map((inv) => [inv.card_id, inv]))
    const cardIds = [
      ...new Set([
        ...cardItems.map((i) => i.transaction.card_id).filter((id): id is string => !!id),
        ...monthInvoices.map((inv) => inv.card_id),
      ]),
    ]
    let paid = 0,
      pending = 0
    for (const cardId of cardIds) {
      const invoice = invoiceByCard.get(cardId)
      const items = cardItems.filter((i) => i.transaction.card_id === cardId)
      const isPaid = invoice ? invoice.paid : items.length > 0 && items.every((i) => i.paid)
      if (isPaid) paid++
      else pending++
    }
    return { paid, pending, total: paid + pending }
  }, [cardItems, monthInvoices])

  // A month can legitimately hold nothing but a manually registered invoice;
  // counting only installments made the page claim it was empty while the
  // Cartões section rendered that very invoice right below the message.
  const hasItems = installments.length > 0 || monthInvoices.length > 0

  return (
    <Page
      title="Lançamentos"
      actions={
        <>
          <MonthSelector />
          <Button onClick={() => setDialogOpen(true)}>
            <PlusIcon className="h-4 w-4" />
            Novo
          </Button>
        </>
      }
    >
      {isLoading && (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse rounded-2xl bg-card px-4 py-4 shadow-card">
              <div className="mb-2 h-4 w-48 rounded bg-fill-2" />
              <div className="h-3 w-32 rounded bg-fill" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && hasItems && (
        <SummaryRow
          grandTotal={grandTotal}
          cardTotal={cardTotal}
          recurrentesTotal={recurrentesTotal}
          subscriptionOnCardTotal={subscriptionOnCardTotal}
          cardStatus={cardStatus}
          hideValues={hideValues}
        />
      )}

      {!isLoading && !hasItems && (
        <EmptyState
          icon={<ListBulletIcon />}
          title="Nenhum lançamento neste mês"
          message="Registre uma compra, uma recorrência ou uma assinatura para começar a acompanhar o mês."
          action={
            <Button onClick={() => setDialogOpen(true)}>
              <PlusIcon className="h-4 w-4" />
              Novo lançamento
            </Button>
          }
        />
      )}

      {!isLoading && hasItems && (
        <>
          <CardSection month={selectedMonth} cardItems={cardItems} />
          <RecurrentesSection items={recurrentesItems} />
          <AssinaturasPanel items={subscriptionItems} />
          <AvulsosSection items={avulsosItems} />
        </>
      )}

      <TransactionDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </Page>
  )
}
