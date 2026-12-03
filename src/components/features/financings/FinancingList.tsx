import { useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { DotsHorizontalIcon, Pencil1Icon, TrashIcon } from '@radix-ui/react-icons'
import { clsx } from 'clsx'
import type { Financing } from '@/domain'
import { ConfirmDialog } from '@/components/features/ConfirmDialog'
import type { RichFinancing } from '@/hooks/useFinancings'
import { useRemoveFinancing } from '@/hooks/useFinancings'
import { FINANCING_SYSTEM_LABELS, monthlyToAnnualRate } from '@/lib/financingUtils'
import { formatCurrency, formatDateShort } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { FinancingDialog } from './FinancingDialog'
import { FinancingDetail } from './FinancingDetail'

const HIDDEN_VALUE = '••••••'

interface Props {
  financings: RichFinancing[]
  isLoading: boolean
}

export function FinancingList({ financings, isLoading }: Props) {
  const { hideValues } = useHideValuesStore()
  const [detail, setDetail] = useState<string | null>(null)
  const [editing, setEditing] = useState<Financing | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<RichFinancing | null>(null)
  const remove = useRemoveFinancing()

  const money = (v: number) => (hideValues ? HIDDEN_VALUE : formatCurrency(v))
  // Read from the live list, so the panel follows a payment or an amortisation
  // instead of holding the financing as it looked when it was opened.
  const detailFinancing = financings.find((f) => f.id === detail) ?? null

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
    )
  }

  if (financings.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        Nenhum financiamento cadastrado ainda.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {financings.map((f) => {
        const { summary } = f
        return (
          <div
            key={f.id}
            className="rounded-xl border border-border bg-card p-4 shadow-card transition-shadow hover:shadow-card-md"
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setDetail(f.id)}
                className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
              >
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-foreground">{f.description}</p>
                  {summary.settled && (
                    <span className="flex-shrink-0 rounded-full bg-green-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-green-600 dark:text-green-400">
                      Quitado
                    </span>
                  )}
                  {summary.overdueCount > 0 && (
                    <span className="flex-shrink-0 rounded-full bg-red-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-red-500">
                      {summary.overdueCount} em atraso
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {f.lender ? `${f.lender} · ` : ''}
                  {FINANCING_SYSTEM_LABELS[f.system]} ·{' '}
                  {monthlyToAnnualRate(f.monthly_rate).toLocaleString('pt-BR', {
                    maximumFractionDigits: 2,
                  })}
                  % a.a.
                </p>
              </button>

              <div className="flex-shrink-0 text-right">
                <p className="text-xs text-muted-foreground">Saldo devedor</p>
                <p className="text-base font-bold tabular-nums text-foreground">
                  {money(summary.balance)}
                </p>
              </div>

              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    aria-label="Opções"
                  >
                    <DotsHorizontalIcon className="h-4 w-4" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={4}
                    className="z-50 min-w-[140px] rounded-lg border border-border bg-card p-1 shadow-lg animate-in fade-in-0 zoom-in-95"
                  >
                    <DropdownMenu.Item
                      onSelect={() => setEditing(f)}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground outline-none hover:bg-muted focus:bg-muted"
                    >
                      <Pencil1Icon className="h-3.5 w-3.5 text-muted-foreground" />
                      Editar
                    </DropdownMenu.Item>
                    <DropdownMenu.Separator className="my-1 h-px bg-border" />
                    <DropdownMenu.Item
                      onSelect={() => setConfirmDelete(f)}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-red-500 outline-none hover:bg-red-500/10 focus:bg-red-500/10"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      Excluir
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>

            {/* Progress */}
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {summary.paidCount}/{summary.totalRows} parcelas
                  {summary.totalRows !== f.total_installments && ` (contrato: ${f.total_installments})`}
                  {' · '}pago {money(summary.paidAmount)}
                </span>
                <span>
                  {summary.nextDue
                    ? `Próxima ${formatDateShort(summary.nextDue.due_date)} · ${money(summary.nextDueTotal)}`
                    : 'Sem parcelas em aberto'}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={clsx(
                    'h-1.5 rounded-full transition-all',
                    summary.settled ? 'bg-green-500' : 'bg-primary'
                  )}
                  style={{ width: `${summary.progressPct}%` }}
                />
              </div>
            </div>
          </div>
        )
      })}

      {detailFinancing && (
        <FinancingDetail
          open
          onOpenChange={(o) => { if (!o) setDetail(null) }}
          financing={detailFinancing}
        />
      )}

      {editing && (
        <FinancingDialog
          open
          onOpenChange={(o) => { if (!o) setEditing(null) }}
          financing={editing}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => { if (!o) setConfirmDelete(null) }}
        title="Excluir financiamento"
        description={`"${confirmDelete?.description ?? ''}" será excluído com todas as suas ${confirmDelete?.summary.totalRows ?? 0} parcelas e amortizações. Não há como desfazer.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (confirmDelete) {
            remove.mutate(confirmDelete.id, { onSuccess: () => setConfirmDelete(null) })
          }
        }}
        loading={remove.isPending}
      />
    </div>
  )
}
