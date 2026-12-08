import { useState } from 'react'
import { Link } from 'react-router-dom'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { DotsHorizontalIcon, Pencil1Icon, TrashIcon } from '@radix-ui/react-icons'
import { clsx } from 'clsx'
import type { Financing } from '@/domain'
import { ConfirmDialog } from '@/components/features/ConfirmDialog'
import type { RichFinancing } from '@/hooks/useFinancings'
import { useRemoveFinancing } from '@/hooks/useFinancings'
import { FINANCING_SYSTEM_LABELS, monthlyToAnnualRate } from '@/lib/financingUtils'
import { formatDateShort } from '@/lib/dateUtils'
import { useMoney } from '@/hooks/useMoney'
import { FinancingDialog } from './FinancingDialog'
import { itemSummary, kindLabel } from './itemFields'


interface Props {
  financings: RichFinancing[]
  isLoading: boolean
}

export function FinancingList({ financings, isLoading }: Props) {
  const [editing, setEditing] = useState<Financing | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<RichFinancing | null>(null)
  const remove = useRemoveFinancing()

  const money = useMoney()

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-card shadow-card" />
        ))}
      </div>
    )
  }

  if (financings.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-label-2">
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
            className="rounded-2xl bg-card shadow-card p-4 shadow-card transition-shadow hover:shadow-raised"
          >
            <div className="flex items-start gap-3">
              <Link
                to={`/financiamentos/${f.id}`}
                className="min-w-0 flex-1 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-foreground">{f.description}</p>
                  {summary.settled && (
                    <span className="flex-shrink-0 rounded-full bg-success/10 px-1.5 py-0.5 text-[10px] font-semibold text-success">
                      Quitado
                    </span>
                  )}
                  {summary.overdueCount > 0 && (
                    <span className="flex-shrink-0 rounded-full bg-danger/10 px-1.5 py-0.5 text-[10px] font-semibold text-danger">
                      {summary.overdueCount} em atraso
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-label-2">
                  {kindLabel(f.kind)}
                  {f.lender ? ` · ${f.lender}` : ''} · {FINANCING_SYSTEM_LABELS[f.system]} ·{' '}
                  {monthlyToAnnualRate(f.monthly_rate).toLocaleString('pt-BR', {
                    maximumFractionDigits: 2,
                  })}
                  % a.a.
                </p>
                {itemSummary(f.kind, f.item) && (
                  <p className="truncate text-xs text-label-2/80">
                    {itemSummary(f.kind, f.item)}
                  </p>
                )}
              </Link>

              <div className="flex-shrink-0 text-right">
                <p className="text-xs text-label-2">Saldo devedor</p>
                <p className="text-base font-bold tabular-nums text-foreground">
                  {money(summary.balance)}
                </p>
              </div>

              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-label-3 transition-[background-color,transform,color] duration-150 ease-spring hover:bg-fill-2 hover:text-foreground active:scale-[0.92] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                    aria-label="Opções"
                  >
                    <DotsHorizontalIcon className="h-4 w-4" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={4}
                    className="z-[60] min-w-[180px] rounded-xl bg-material p-1 shadow-popover ring-1 ring-separator backdrop-blur-material data-[state=open]:animate-fade-in"
                  >
                    <DropdownMenu.Item
                      onSelect={() => setEditing(f)}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground outline-none hover:bg-fill-2 focus:bg-muted"
                    >
                      <Pencil1Icon className="h-3.5 w-3.5 text-label-2" />
                      Editar
                    </DropdownMenu.Item>
                    <DropdownMenu.Separator className="my-1 h-px bg-border" />
                    <DropdownMenu.Item
                      onSelect={() => setConfirmDelete(f)}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-danger outline-none hover:bg-danger/10 focus:bg-danger/10"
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
              <div className="mb-1 flex items-center justify-between text-xs text-label-2">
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
                    summary.settled ? 'bg-success' : 'bg-primary'
                  )}
                  style={{ width: `${summary.progressPct}%` }}
                />
              </div>
            </div>
          </div>
        )
      })}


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
