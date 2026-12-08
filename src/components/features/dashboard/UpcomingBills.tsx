import { clsx } from 'clsx'
import { useUpcomingInstallments } from '@/hooks/useInstallments'
import { formatDateShort, todayISO } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { maskMoney } from '@/lib/money'
import { Badge } from '@/components/ui/Badge'

/**
 * What is due next.
 *
 * The overdue rows used to say so three times over — a red date, a red
 * "ATRASADO" chip in caps, and a red amount — which left the widget looking
 * like an error state whenever anything slipped. One chip says it now, and
 * the date beside it carries the colour only because that is the fact that
 * changed.
 */
export function UpcomingBills() {
  const { hideValues } = useHideValuesStore()
  const today = todayISO()
  const { data: items = [], isLoading } = useUpcomingInstallments(5)
  const overdueCount = items.filter((item) => item.due_date < today).length

  return (
    <div className="rounded-2xl bg-card p-4 shadow-card">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-base font-semibold text-foreground">Próximas contas</p>
        {!isLoading && overdueCount > 0 && (
          <Badge tone="danger">
            {overdueCount} {overdueCount === 1 ? 'atrasada' : 'atrasadas'}
          </Badge>
        )}
      </div>

      {isLoading && (
        <div className="flex flex-col gap-3 py-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex animate-pulse justify-between">
              <div className="h-4 w-40 rounded bg-fill-2" />
              <div className="h-4 w-20 rounded bg-fill-2" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <p className="py-6 text-center text-base text-label-3">Nada em aberto.</p>
      )}

      {!isLoading && items.length > 0 && (
        <ul>
          {items.map((item) => {
            const isOverdue = item.due_date < today
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 border-b border-separator py-2.5 last:border-b-0"
              >
                <span
                  className={clsx(
                    'tabular w-[3.25rem] flex-shrink-0 text-sm',
                    isOverdue ? 'text-danger' : 'text-label-3'
                  )}
                >
                  {formatDateShort(item.due_date)}
                </span>
                <p className="min-w-0 flex-1 truncate text-base text-foreground">
                  {item.transaction.description}
                </p>
                {isOverdue && <Badge tone="danger">Atrasado</Badge>}
                <span className="tabular flex-shrink-0 text-base text-label-2">
                  {maskMoney(item.amount, hideValues)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
