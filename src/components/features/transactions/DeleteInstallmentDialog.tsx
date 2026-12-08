import type { RichInstallment } from '@/domain'
import { clsx } from 'clsx'
import { ConfirmSheet, Sheet } from '@/components/ui/Sheet'
import { Spinner } from '@/components/ui/Spinner'

interface DeleteInstallmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: RichInstallment
  onDeleteOne: () => void
  onDeleteAll: () => void
  onDeleteFromHere: () => void
  loadingOne?: boolean
  loadingAll?: boolean
  loadingFromHere?: boolean
}

/**
 * One choice per row, stacked, each saying what it removes and what it keeps.
 * This is the action sheet: the rows are full-width, the reach of each one is
 * spelled out under its label, and the two that cannot be undone are in the
 * destructive colour — as text, not as a coloured panel. The previous version
 * painted one row amber and one red, which made the dialog look like a
 * warning rather than a choice.
 */
function Choice({
  label,
  detail,
  tone,
  loading,
  disabled,
  onClick,
}: {
  label: string
  detail: string
  tone?: 'danger'
  loading?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={clsx(
        'flex w-full items-center gap-3 border-b border-separator px-4 py-3 text-left last:border-b-0',
        'transition-colors hover:bg-fill active:bg-fill-2 disabled:opacity-40',
        'focus-visible:bg-fill-2 focus-visible:outline-none'
      )}
    >
      <span className="min-w-0 flex-1">
        <span
          className={clsx(
            'block text-base font-medium',
            tone === 'danger' ? 'text-danger' : 'text-foreground'
          )}
        >
          {label}
        </span>
        <span className="mt-0.5 block text-sm text-label-3">{detail}</span>
      </span>
      {loading && <Spinner size="sm" className="text-label-3" />}
    </button>
  )
}

export function DeleteInstallmentDialog({
  open,
  onOpenChange,
  item,
  onDeleteOne,
  onDeleteAll,
  onDeleteFromHere,
  loadingOne,
  loadingAll,
  loadingFromHere,
}: DeleteInstallmentDialogProps) {
  const isRecurring =
    item.transaction.type === 'recurring' || item.transaction.type === 'subscription'
  const isMulti = item.transaction.total_installments > 1
  const showChoices = isRecurring || isMulti
  const loading = loadingOne || loadingAll || loadingFromHere
  const [y, m] = item.due_date.split('-')
  const monthLabel = `${m}/${y}`

  // Nothing to choose between: one occurrence, one question.
  if (!showChoices) {
    return (
      <ConfirmSheet
        open={open}
        onOpenChange={onOpenChange}
        title="Excluir lançamento?"
        message={item.transaction.description}
        confirmLabel="Excluir"
        loading={loadingAll}
        onConfirm={onDeleteAll}
      />
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Excluir lançamento"
      description={item.transaction.description}
      size="sm"
    >
      <div className="overflow-hidden rounded-2xl bg-fill">
        <Choice
          label="Só este mês"
          detail={`Remove apenas a ocorrência de ${monthLabel}`}
          loading={loadingOne}
          disabled={loading}
          onClick={onDeleteOne}
        />
        <Choice
          label="Este e os próximos"
          detail={`A partir de ${monthLabel} · ${
            isRecurring ? 'histórico anterior preservado' : 'parcelas anteriores preservadas'
          }`}
          tone="danger"
          loading={loadingFromHere}
          disabled={loading}
          onClick={onDeleteFromHere}
        />
        {isMulti && !isRecurring && (
          <Choice
            label="Parcelamento inteiro"
            detail={`Remove todas as ${item.transaction.total_installments} parcelas`}
            tone="danger"
            loading={loadingAll}
            disabled={loading}
            onClick={onDeleteAll}
          />
        )}
      </div>
    </Sheet>
  )
}
