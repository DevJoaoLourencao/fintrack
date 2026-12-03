import { clsx } from 'clsx'
import { useUpcomingInstallments } from '@/hooks/useInstallments'
import { formatDate, formatCurrency, todayISO } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'

const HIDDEN_VALUE = '••••••'

export function UpcomingBills() {
  const { hideValues } = useHideValuesStore()
  const today = todayISO()
  const { data: items = [], isLoading } = useUpcomingInstallments(5)
  const overdueCount = items.filter((item) => item.due_date < today).length

  return (
    <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-card-md">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-foreground">Próximas contas</p>
        {!isLoading && overdueCount > 0 && (
          <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-500">
            {overdueCount} {overdueCount === 1 ? 'atrasada' : 'atrasadas'}
          </span>
        )}
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex justify-between animate-pulse">
              <div className="h-4 w-40 bg-muted rounded" />
              <div className="h-4 w-20 bg-muted rounded" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">
          Nenhum lançamento pendente.
        </p>
      )}

      {!isLoading && items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item) => {
            const isOverdue = item.due_date < today
            return (
              <li key={item.id} className="flex items-center justify-between py-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={clsx(
                      'text-xs font-medium flex-shrink-0',
                      isOverdue ? 'text-red-500' : 'text-muted-foreground'
                    )}
                  >
                    {formatDate(item.due_date)}
                  </span>
                  <p className="text-sm text-foreground truncate">{item.transaction.description}</p>
                  {isOverdue && (
                    <span className="flex-shrink-0 rounded-full bg-red-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-500">
                      Atrasado
                    </span>
                  )}
                </div>
                <span
                  className={clsx(
                    'text-sm font-semibold tabular-nums flex-shrink-0 ml-3',
                    isOverdue ? 'text-red-500' : 'text-foreground'
                  )}
                >
                  {hideValues ? HIDDEN_VALUE : formatCurrency(item.amount)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
