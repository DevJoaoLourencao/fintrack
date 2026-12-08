import { useState } from 'react'
import { DotsHorizontalIcon, Pencil1Icon, TrashIcon, MagnifyingGlassIcon } from '@radix-ui/react-icons'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { clsx } from 'clsx'
import type { RichVehicleSale } from '@/domain'
import { ConfirmDialog } from '@/components/features/ConfirmDialog'
import { EditSaleDialog } from './EditSaleDialog'
import { useRemoveVehicleSale } from '@/hooks/useVehicles'
import { formatCurrency, formatDate } from '@/lib/dateUtils'
import { saleProfit, sumSalesProfit } from '@/lib/vehicleUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { HIDDEN_VALUE, maskMoney } from '@/lib/money'


interface Props {
  sales: RichVehicleSale[]
  isLoading: boolean
}

export function VehicleHistoryTab({ sales, isLoading }: Props) {
  const { hideValues } = useHideValuesStore()
  const [editSale, setEditSale] = useState<RichVehicleSale | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<RichVehicleSale | null>(null)
  const [search, setSearch] = useState('')
  const removeSale = useRemoveVehicleSale()

  const filtered = search
    ? sales.filter((s) => s.vehicle.name.toLowerCase().includes(search.toLowerCase()))
    : sales

  const totalBought = filtered.reduce((sum, s) => sum + s.vehicle.purchase_price, 0)
  const totalSold = filtered.reduce((sum, s) => sum + s.total_sale_price, 0)
  const totalProfit = sumSalesProfit(filtered)

  return (
    <div className="space-y-4">
      <div className="relative max-w-xs">
        <MagnifyingGlassIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-label-2" />
        <input
          type="text"
          placeholder="Buscar veículo..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg bg-fill pl-8 pr-3 py-1.5 text-sm text-foreground placeholder:text-label-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
        />
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-card shadow-card animate-pulse" />
          ))}
        </div>
      )}

      {!isLoading && filtered.length > 0 && (
        <p className="text-sm text-label-2">
          {filtered.length} {filtered.length === 1 ? 'venda concluída' : 'vendas concluídas'} ·{' '}
          <span className={clsx('font-medium', totalProfit >= 0 ? 'text-success' : 'text-danger')}>
            {hideValues ? HIDDEN_VALUE : `${totalProfit >= 0 ? '+' : ''}${formatCurrency(totalProfit)}`} de lucro
          </span>
        </p>
      )}

      {!isLoading && filtered.length === 0 && (
        <div className="py-12 text-center text-sm text-label-2">
          {search ? 'Nenhuma venda encontrada.' : 'Nenhuma venda concluída ainda.'}
        </div>
      )}

      {!isLoading && filtered.length > 0 && (
        <div className="rounded-2xl bg-card shadow-card divide-y divide-separator">
          {filtered.map((sale) => {
            const profit = saleProfit(sale)
            const isProfit = profit >= 0

            return (
              <div key={sale.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{sale.vehicle.name}</p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-label-2">
                    <span>Pago {maskMoney(sale.vehicle.purchase_price, hideValues)}</span>
                    <span>→</span>
                    <span>Recebido {maskMoney(sale.total_sale_price, hideValues)}</span>
                    {sale.trade_description && (
                      <span>+ troca {sale.trade_description}</span>
                    )}
                    {sale.sale_date && <span>· {formatDate(sale.sale_date)}</span>}
                    {sale.notes && <span>· {sale.notes}</span>}
                  </div>
                </div>

                <span className={clsx(
                  'flex-shrink-0 text-sm font-semibold tabular-nums',
                  isProfit ? 'text-success' : 'text-danger'
                )}>
                  {hideValues ? HIDDEN_VALUE : `${isProfit ? '+' : ''}${formatCurrency(profit)}`}
                </span>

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
                        onSelect={() => setEditSale(sale)}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground outline-none hover:bg-fill-2 focus:bg-muted"
                      >
                        <Pencil1Icon className="h-3.5 w-3.5 text-label-2" />
                        Editar
                      </DropdownMenu.Item>
                      <DropdownMenu.Separator className="my-1 h-px bg-border" />
                      <DropdownMenu.Item
                        onSelect={() => setConfirmDelete(sale)}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-danger outline-none hover:bg-danger/10 focus:bg-danger/10"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        Excluir
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              </div>
            )
          })}

          <div className="grid grid-cols-3 divide-x divide-separator px-4 py-3">
            <div className="pr-4">
              <p className="text-xs text-label-2">Investido</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">{maskMoney(totalBought, hideValues)}</p>
            </div>
            <div className="px-4">
              <p className="text-xs text-label-2">Recebido</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">{maskMoney(totalSold, hideValues)}</p>
            </div>
            <div className="pl-4">
              <p className="text-xs text-label-2">Lucro total</p>
              <p className={clsx(
                'text-sm font-semibold tabular-nums',
                totalProfit >= 0 ? 'text-success' : 'text-danger'
              )}>
                {hideValues ? HIDDEN_VALUE : `${totalProfit >= 0 ? '+' : ''}${formatCurrency(totalProfit)}`}
              </p>
            </div>
          </div>
        </div>
      )}

      {editSale && (
        <EditSaleDialog
          open={!!editSale}
          onOpenChange={(o) => { if (!o) setEditSale(null) }}
          sale={editSale}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => { if (!o) setConfirmDelete(null) }}
        title="Excluir venda"
        description={`A venda de "${confirmDelete?.vehicle.name}" será excluída permanentemente do histórico.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (confirmDelete) {
            removeSale.mutate(confirmDelete, {
              onSuccess: () => setConfirmDelete(null),
            })
          }
        }}
        loading={removeSale.isPending}
      />
    </div>
  )
}
