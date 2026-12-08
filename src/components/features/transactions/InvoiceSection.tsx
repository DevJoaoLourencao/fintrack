import { useEffect, useRef, useState } from 'react'
import { clsx } from 'clsx'
import { ChevronDownIcon, ChevronUpIcon, ExclamationTriangleIcon, Pencil1Icon } from '@radix-ui/react-icons'
import type { Card, Invoice, RichInstallment } from '@/domain'
import { useCardsQuery } from '@/hooks/useCards'
import { useInvoicesQuery, useUpsertInvoice, useDeleteInvoice, useToggleInvoicePaid } from '@/hooks/useInvoices'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { formatMonthLabel } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { maskMoney } from '@/lib/money'


const TYPE_LABELS: Record<string, string> = {
  credit_card: 'Crédito',
  subscription: 'Assinatura',
}

// ── CoveredItem ───────────────────────────────────────────────────────────────

interface CoveredItemProps {
  item: RichInstallment
  faturaPaid: boolean
}

function CoveredItem({ item, faturaPaid }: CoveredItemProps) {
  const { hideValues } = useHideValuesStore()
  const isInstallment = item.transaction.total_installments > 1
  return (
    <div className={clsx(
      'flex items-center gap-3 px-4 py-2 text-sm transition-opacity',
      faturaPaid ? 'opacity-50' : 'opacity-100'
    )}>
      <span className="text-label-2">└─</span>
      <span className={clsx('min-w-0 flex-1 truncate', faturaPaid && 'line-through text-label-2')}>
        {item.transaction.description}
        {isInstallment && (
          <span className="ml-1 text-xs text-label-2 font-normal">
            ({item.number}/{item.transaction.total_installments})
          </span>
        )}
      </span>
      <span className="flex-shrink-0 text-xs text-label-2">
        {TYPE_LABELS[item.transaction.type] ?? item.transaction.type}
      </span>
      <span className="flex-shrink-0 tabular-nums font-medium text-foreground">
        {maskMoney(item.amount, hideValues)}
      </span>
    </div>
  )
}

// ── InvoiceDialog ─────────────────────────────────────────────────────────────

interface InvoiceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  card: Card
  month: string
  existing: Invoice | null
}

function InvoiceDialog({ open, onOpenChange, card, month, existing }: InvoiceDialogProps) {
  const [amount, setAmount] = useState(() => existing?.amount ?? 0)
  const upsert = useUpsertInvoice()
  const remove = useDeleteInvoice()

  const isValid = amount > 0

  function handleSave() {
    if (!isValid) return
    upsert.mutate({ card_id: card.id, month, amount }, { onSuccess: () => onOpenChange(false) })
  }

  function handleDelete() {
    if (!existing) return
    remove.mutate(existing.id, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={existing ? 'Editar Fatura' : 'Registrar Fatura'}
      description={
        <>
          <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: card.color }} />
          {card.name} ···· {card.last_four} · {formatMonthLabel(month)}
          </span>
        </>
      }
      size="sm"
    >
          <div>
            <label htmlFor="invoice-amount" className="text-sm text-label-2">
              Valor total da fatura
            </label>
            <CurrencyInput
              id="invoice-amount"
              value={amount}
              onChange={setAmount}
              className="mt-1"
            />
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            {existing ? (
              <Button
                variant="plain"
                className="text-xs text-danger hover:text-danger"
                onClick={handleDelete}
                loading={remove.isPending}
                disabled={upsert.isPending}
              >
                Remover
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button
                onClick={handleSave}
                disabled={!isValid}
                loading={upsert.isPending}
              >
                Salvar
              </Button>
            </div>
          </div>
    </Sheet>
  )
}

// ── InvoiceSection ────────────────────────────────────────────────────────────

interface InvoiceSectionProps {
  month: string
  cardItems: RichInstallment[]
}

export function InvoiceSection({ month, cardItems }: InvoiceSectionProps) {
  const { hideValues } = useHideValuesStore()
  const { data: cards = [] } = useCardsQuery()
  const { data: invoices = [] } = useInvoicesQuery()
  const togglePaid = useToggleInvoicePaid()

  const [collapsed, setCollapsed] = useState(false)
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set())
  const [dialogCard, setDialogCard] = useState<{ card: Card; existing: Invoice | null } | null>(null)
  const autoExpanded = useRef(false)

  useEffect(() => {
    if (!autoExpanded.current && cardItems.length > 0) {
      setExpandedCards(new Set(cardItems.map((i) => i.transaction.card_id).filter(Boolean) as string[]))
      autoExpanded.current = true
    }
  }, [cardItems])

  function toggleCard(cardId: string) {
    setExpandedCards((prev) => {
      const next = new Set(prev)
      if (next.has(cardId)) next.delete(cardId)
      else next.add(cardId)
      return next
    })
  }

  if (cards.length === 0) return null

  const invoiceByCard = new Map(
    invoices.filter((inv) => inv.month === month).map((inv) => [inv.card_id, inv])
  )

  const missingCount = cards.filter((c) => !invoiceByCard.has(c.id)).length
  const totalAmount = Array.from(invoiceByCard.values()).reduce((sum, inv) => sum + inv.amount, 0)

  return (
    <div className="rounded-2xl bg-card shadow-card">
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-foreground">
            Faturas de {formatMonthLabel(month)}
          </span>
          {missingCount > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-warning/[0.12] px-2 py-0.5 text-[11px] font-medium text-warning">
              <ExclamationTriangleIcon className="h-3 w-3" />
              {missingCount} não registrada{missingCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
        {collapsed ? (
          <ChevronUpIcon className="h-4 w-4 text-label-2" />
        ) : (
          <ChevronDownIcon className="h-4 w-4 text-label-2" />
        )}
      </button>

      {/* Body */}
      {!collapsed && (
        <div className="border-t border-separator">
          {cards.map((card) => {
            const invoice = invoiceByCard.get(card.id) ?? null
            const coveredItems = cardItems.filter((i) => i.transaction.card_id === card.id)
            const isPaid = invoice?.paid ?? false
            const isExpanded = expandedCards.has(card.id)
            const hasItems = coveredItems.length > 0

            return (
              <div key={card.id} className="border-b border-separator last:border-0">
                {/* Card row */}
                <div className="flex items-center gap-3 px-4 py-3">
                  {/* Paid toggle — only shown when invoice exists */}
                  {invoice ? (
                    <button
                      type="button"
                      className={clsx(
                        'h-5 w-5 flex-shrink-0 rounded-full border-2 transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40',
                        isPaid ? 'border-success/40 bg-success' : 'border-muted-foreground'
                      )}
                      onClick={() => togglePaid.mutate({ id: invoice.id, paid: !isPaid })}
                      aria-label={isPaid ? 'Marcar como não paga' : 'Marcar como paga'}
                    />
                  ) : (
                    <span className="h-5 w-5 flex-shrink-0" />
                  )}

                  {/* Card info */}
                  <span className="h-3 w-3 flex-shrink-0 rounded-full" style={{ backgroundColor: card.color }} />
                  <span className="min-w-0 flex-1 text-sm text-foreground">
                    {card.name} <span className="text-label-2">···· {card.last_four}</span>
                    {hasItems && (
                      <span className="ml-1.5 text-xs text-label-2">
                        ({coveredItems.length})
                      </span>
                    )}
                  </span>

                  {/* Amount */}
                  {invoice ? (
                    <span className="text-sm font-medium tabular-nums text-foreground">
                      {maskMoney(invoice.amount, hideValues)}
                    </span>
                  ) : (
                    <span className="text-sm text-label-2">Não registrada</span>
                  )}

                  {/* Edit button */}
                  <button
                    type="button"
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-label-3 transition-[background-color,transform,color] duration-150 ease-spring hover:bg-fill-2 hover:text-foreground active:scale-[0.92] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                    onClick={() => setDialogCard({ card, existing: invoice })}
                    aria-label={invoice ? 'Editar fatura' : 'Registrar fatura'}
                  >
                    <Pencil1Icon className="h-3.5 w-3.5" />
                  </button>

                  {/* Expand/collapse chevron */}
                  {hasItems && (
                    <button
                      type="button"
                      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-label-3 transition-[background-color,transform,color] duration-150 ease-spring hover:bg-fill-2 hover:text-foreground active:scale-[0.92] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                      onClick={() => toggleCard(card.id)}
                      aria-label={isExpanded ? 'Recolher' : 'Expandir'}
                    >
                      {isExpanded
                        ? <ChevronUpIcon className="h-3.5 w-3.5" />
                        : <ChevronDownIcon className="h-3.5 w-3.5" />
                      }
                    </button>
                  )}
                </div>

                {/* Covered items — shown only when expanded */}
                {hasItems && isExpanded && (
                  <div className="pb-1">
                    {coveredItems.map((item) => (
                      <CoveredItem key={item.id} item={item} faturaPaid={isPaid} />
                    ))}
                  </div>
                )}
              </div>
            )
          })}

          {/* Total */}
          {totalAmount > 0 && (
            <div className="flex items-center justify-between border-t border-separator px-4 py-3">
              <span className="text-sm font-medium text-foreground">Total</span>
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {maskMoney(totalAmount, hideValues)}
              </span>
            </div>
          )}
        </div>
      )}

      {dialogCard && (
        <InvoiceDialog
          open={!!dialogCard}
          onOpenChange={(o) => { if (!o) setDialogCard(null) }}
          card={dialogCard.card}
          month={month}
          existing={dialogCard.existing}
        />
      )}
    </div>
  )
}
