import { useState } from 'react'
import { ChevronDownIcon, ChevronUpIcon, CheckIcon, Pencil1Icon } from '@radix-ui/react-icons'
import * as Select from '@radix-ui/react-select'
import { useActiveInstallmentGroups, useUpdateInstallmentGroup } from '@/hooks/useInstallments'
import { useActiveSubscriptions } from '@/hooks/useTransactions'
import { useCategoriesQuery } from '@/hooks/useCategories'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { formatCurrency } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import type { ActiveInstallmentGroup } from '@/domain'
import { maskMoney } from '@/lib/money'


const SELECT_ITEM_CLASS =
  'flex cursor-pointer items-center gap-2 rounded px-3 py-2 text-sm hover:bg-fill-2 focus:bg-muted focus:outline-none'

function SkeletonCard() {
  return (
    <div className="rounded-2xl bg-card shadow-card px-4 py-3 animate-pulse">
      <div className="h-4 w-44 bg-muted rounded" />
    </div>
  )
}

function Badge({ count }: { count: number }) {
  return (
    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
      {count}
    </span>
  )
}

// ── Edit Dialog ───────────────────────────────────────────────────────────────

interface EditInstallmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  group: ActiveInstallmentGroup
}

function EditInstallmentDialog({ open, onOpenChange, group }: EditInstallmentDialogProps) {
  const { data: categories = [] } = useCategoriesQuery()

  const paidCount = group.totalInstallments - group.remaining

  const [description, setDescription] = useState(group.description)
  const [categoryId, setCategoryId] = useState(group.category_id)
  const [amount, setAmount] = useState(group.monthlyAmount)
  const [totalInstallments, setTotalInstallments] = useState(group.totalInstallments)
  const [purchaseDate, setPurchaseDate] = useState(group.purchase_date)
  const update = useUpdateInstallmentGroup()

  function handleSave() {
    if (!description.trim() || amount <= 0) return
    update.mutate(
      {
        group,
        description: description.trim(),
        categoryId,
        amount,
        totalInstallments,
        purchaseDate,
      },
      { onSuccess: () => onOpenChange(false) }
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Editar Parcelamento"
      description={
        <>
          {group.remaining}/{group.totalInstallments} parcelas restantes · valor e quantidade se aplicam às parcelas pendentes
        </>
      }
    >
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-label-2">Descrição</label>
              <input
                className="mt-1.5 w-full rounded-lg bg-fill px-3 py-2 text-base text-foreground placeholder:text-label-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div>
              <label className="text-sm font-medium text-label-2">Data da compra</label>
              <input
                type="date"
                className="mt-1.5 w-full rounded-lg bg-fill px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
              {purchaseDate !== group.purchase_date && (
                <p className="mt-1 text-xs text-label-2">
                  Datas de vencimento das parcelas pendentes serão recalculadas
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-label-2">Valor por parcela</label>
              <CurrencyInput value={amount} onChange={setAmount} className="mt-1" />
            </div>

            <div>
              <span className="text-sm text-label-2">Total de parcelas</span>
              <Select.Root
                value={String(totalInstallments)}
                onValueChange={(v) => setTotalInstallments(Number(v))}
              >
                <Select.Trigger className="mt-1.5 flex w-full items-center justify-between rounded-lg bg-fill px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40">
                  <Select.Value />
                  <ChevronDownIcon />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content
                    className="z-[60] max-h-56 overflow-hidden rounded-xl bg-material shadow-popover ring-1 ring-separator backdrop-blur-material"
                    position="popper"
                    sideOffset={4}
                  >
                    <Select.ScrollUpButton className="flex h-6 cursor-default items-center justify-center text-label-3">
                      <ChevronUpIcon />
                    </Select.ScrollUpButton>
                    <Select.Viewport className="p-1">
                      {Array.from({ length: 48 }, (_, i) => i + 1)
                        .filter((n) => n >= paidCount || n === group.totalInstallments)
                        .map((n) => (
                          <Select.Item key={n} value={String(n)} className={SELECT_ITEM_CLASS}>
                            <Select.ItemIndicator><CheckIcon /></Select.ItemIndicator>
                            <Select.ItemText>
                              {n}x{n === group.totalInstallments ? ' (atual)' : ''}
                            </Select.ItemText>
                          </Select.Item>
                        ))}
                    </Select.Viewport>
                    <Select.ScrollDownButton className="flex h-6 cursor-default items-center justify-center text-label-3">
                      <ChevronDownIcon />
                    </Select.ScrollDownButton>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
              {totalInstallments !== group.totalInstallments && (
                <p className="mt-1 text-xs text-label-2">
                  {totalInstallments > group.totalInstallments
                    ? `+${totalInstallments - group.totalInstallments} parcelas serão criadas`
                    : `${group.totalInstallments - totalInstallments} parcelas pendentes serão removidas`}
                </p>
              )}
            </div>

            <div>
              <span className="text-sm text-label-2">Categoria</span>
              <Select.Root value={categoryId} onValueChange={setCategoryId}>
                <Select.Trigger className="mt-1.5 flex w-full items-center justify-between rounded-lg bg-fill px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40">
                  <Select.Value />
                  <ChevronDownIcon />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="z-[60] rounded-xl bg-material shadow-popover ring-1 ring-separator backdrop-blur-material">
                    <Select.Viewport className="p-1">
                      {categories.map((cat) => (
                        <Select.Item key={cat.id} value={cat.id} className={SELECT_ITEM_CLASS}>
                          <Select.ItemIndicator><CheckIcon /></Select.ItemIndicator>
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: cat.color }} />
                          <Select.ItemText>{cat.name}</Select.ItemText>
                        </Select.Item>
                      ))}
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            </div>

            {amount > 0 && (
              <div className="rounded-md bg-muted px-3 py-2 text-xs text-label-2">
                Total: <span className="font-semibold text-foreground">{formatCurrency(totalInstallments * amount)}</span>
                {totalInstallments !== group.totalInstallments || amount !== group.monthlyAmount
                  ? <span className="ml-1">(antes: {formatCurrency(group.totalInstallments * group.monthlyAmount)})</span>
                  : null}
              </div>
            )}
          </div>

          <div className="mt-6">
            <Button onClick={handleSave} loading={update.isPending} disabled={!description.trim() || amount <= 0} block size="lg">
              Salvar
            </Button>
          </div>
    </Sheet>
  )
}

// ── InsightsPanel ─────────────────────────────────────────────────────────────

export function InsightsPanel() {
  const { hideValues } = useHideValuesStore()
  const { data: groups = [], isLoading: loadingGroups } = useActiveInstallmentGroups()
  const { data: subscriptions = [], isLoading: loadingSubs } = useActiveSubscriptions()

  const [showInstallments, setShowInstallments] = useState(false)
  const [showSubscriptions, setShowSubscriptions] = useState(false)
  const [editGroup, setEditGroup] = useState<ActiveInstallmentGroup | null>(null)

  const hasInstallments = groups.length > 0
  const hasSubscriptions = subscriptions.length > 0

  const isLoading = loadingGroups || loadingSubs
  const nothingToShow = !isLoading && !hasInstallments && !hasSubscriptions

  if (nothingToShow) return null

  const subscriptionsTotal = subscriptions.reduce((sum, s) => sum + s.monthlyAmount, 0)

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
        {/* ── Parcelamentos ─────────────────────────────────────── */}
        {loadingGroups ? (
          <SkeletonCard />
        ) : hasInstallments ? (
          <div className="rounded-2xl bg-card shadow-card">
            <button
              type="button"
              onClick={() => setShowInstallments((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-foreground">Parcelamentos ativos</span>
                <Badge count={groups.length} />
              </div>
              {showInstallments
                ? <ChevronUpIcon className="h-4 w-4 text-label-2" />
                : <ChevronDownIcon className="h-4 w-4 text-label-2" />
              }
            </button>

            {showInstallments && (
              <div className="border-t border-separator">
                {groups.map((g) => (
                  <div key={g.transactionId} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">{g.description}</p>
                      <p className="text-xs text-label-2">
                        {g.remaining}/{g.totalInstallments} parcelas restantes
                      </p>
                    </div>
                    <span className="flex-shrink-0 text-sm tabular-nums text-foreground">
                      {maskMoney(g.monthlyAmount, hideValues)}/mês
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditGroup(g)}
                      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-label-3 transition-[background-color,transform,color] duration-150 ease-spring hover:bg-fill-2 hover:text-foreground active:scale-[0.92] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                      aria-label="Editar parcelamento"
                    >
                      <Pencil1Icon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* ── Assinaturas ───────────────────────────────────────── */}
        {loadingSubs ? (
          <SkeletonCard />
        ) : hasSubscriptions ? (
          <div className="rounded-2xl bg-card shadow-card">
            <button
              type="button"
              onClick={() => setShowSubscriptions((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-medium text-foreground">Assinaturas</span>
                <Badge count={subscriptions.length} />
                <span className="text-xs text-label-2 truncate">
                  · {maskMoney(subscriptionsTotal, hideValues)}/mês
                </span>
              </div>
              {showSubscriptions
                ? <ChevronUpIcon className="h-4 w-4 flex-shrink-0 text-label-2" />
                : <ChevronDownIcon className="h-4 w-4 flex-shrink-0 text-label-2" />
              }
            </button>

            {showSubscriptions && (
              <div className="border-t border-separator">
                {subscriptions.map((s) => (
                  <div
                    key={s.transactionId}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <span className="min-w-0 truncate text-sm text-foreground">{s.description}</span>
                    <span className="flex-shrink-0 text-sm tabular-nums text-foreground">
                      {maskMoney(s.monthlyAmount, hideValues)}/mês
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {editGroup && (
        <EditInstallmentDialog
          open={!!editGroup}
          onOpenChange={(o) => { if (!o) setEditGroup(null) }}
          group={editGroup}
        />
      )}
    </>
  )
}
