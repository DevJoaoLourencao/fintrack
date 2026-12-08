import { useState } from 'react'
import { DotsHorizontalIcon, MinusIcon, TrashIcon, MagnifyingGlassIcon, PlusIcon } from '@radix-ui/react-icons'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { clsx } from 'clsx'
import type { RichVehicleSale } from '@/domain'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/features/ConfirmDialog'
import { useMarkInstallmentPaid, useUnmarkInstallmentPaid, useRemoveVehicleSale, useAddExtraPayment } from '@/hooks/useVehicles'
import { formatCurrency } from '@/lib/dateUtils'
import { saleGrossRemaining, saleRemaining, sumSalesRemaining } from '@/lib/vehicleUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { maskMoney } from '@/lib/money'


interface Props {
  sales: RichVehicleSale[]
  isLoading: boolean
}

function ExtraPaymentDialog({
  sale,
  open,
  onOpenChange,
}: {
  sale: RichVehicleSale
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const [value, setValue] = useState('')
  const addExtra = useAddExtraPayment()
  const amount = parseFloat(value.replace(',', '.'))
  const isValid = !isNaN(amount) && amount > 0
  const remaining = saleRemaining(sale)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!isValid) return
    addExtra.mutate(
      { sale, amount },
      { onSuccess: () => { onOpenChange(false); setValue('') } }
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => { if (!o) setValue(''); onOpenChange(o) }}
      title="Pagamento avulso"
      description={
        <>
          {sale.vehicle.name} · valor será descontado do saldo restante sem alterar o parcelamento.
        </>
      }
      size="sm"
    >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-label-2">Valor recebido (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                autoFocus
                className="mt-1.5 w-full rounded-lg bg-fill px-3 py-2 text-base text-foreground placeholder:text-label-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                placeholder="Ex: 500,00"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </div>

            {sale.extra_paid > 0 && (
              <p className="text-xs text-label-2">
                Já pago avulso anteriormente: <span className="font-medium text-foreground">{formatCurrency(sale.extra_paid)}</span>
              </p>
            )}

            <p className="text-xs text-label-2">
              Saldo restante: <span className="font-medium text-foreground">{formatCurrency(remaining)}</span>
              {isValid && amount >= remaining && ' · este pagamento quita a venda.'}
            </p>

            <div className="mt-6">
              <Button type="submit" loading={addExtra.isPending} disabled={!isValid} block size="lg">
                Registrar
              </Button>
            </div>
          </form>
    </Sheet>
  )
}

export function VehicleReceivablesTab({ sales, isLoading }: Props) {
  const { hideValues } = useHideValuesStore()
  const [confirmCancel, setConfirmCancel] = useState<RichVehicleSale | null>(null)
  const [extraPaymentSale, setExtraPaymentSale] = useState<RichVehicleSale | null>(null)
  const [search, setSearch] = useState('')
  const markPaid = useMarkInstallmentPaid()
  const unmarkPaid = useUnmarkInstallmentPaid()
  const removeSale = useRemoveVehicleSale()

  const filtered = search
    ? sales.filter((s) => s.vehicle.name.toLowerCase().includes(search.toLowerCase()))
    : sales

  const totalRemaining = sumSalesRemaining(filtered)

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

      {filtered.length > 0 && (
        <p className="text-sm text-label-2">
          {filtered.length} {filtered.length === 1 ? 'venda' : 'vendas'} com parcelas pendentes ·{' '}
          <span className="font-medium text-foreground">{maskMoney(totalRemaining, hideValues)} a receber</span>
        </p>
      )}

      {isLoading && (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-card shadow-card animate-pulse" />
          ))}
        </div>
      )}

      {!isLoading && filtered.length === 0 && (
        <div className="py-12 text-center text-sm text-label-2">
          {search ? 'Nenhuma venda encontrada.' : 'Nenhuma venda com parcelas pendentes.'}
        </div>
      )}

      {!isLoading && filtered.map((sale) => {
        const progressPct = sale.installments_count > 0
          ? (sale.installments_paid / sale.installments_count) * 100
          : 100
        const grossRemaining = saleGrossRemaining(sale)
        const remainingValue = saleRemaining(sale)
        const canUnmark = sale.installments_paid > 0

        return (
          <div key={sale.id} className="rounded-2xl bg-card shadow-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{sale.vehicle.name}</p>
                <p className="text-xs text-label-2">
                  Vendido por {maskMoney(sale.total_sale_price, hideValues)}
                  {sale.sale_date && ` · comprado por ${maskMoney(sale.vehicle.purchase_price, hideValues)}`}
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
                    className="z-50 min-w-[200px] rounded-xl bg-card shadow-card p-1 shadow-lg animate-in fade-in-0 zoom-in-95"
                  >
                    <DropdownMenu.Item
                      onSelect={() => setExtraPaymentSale(sale)}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-foreground outline-none data-[highlighted]:bg-fill-2"
                    >
                      <PlusIcon className="h-3.5 w-3.5 text-label-2" />
                      Pagamento avulso
                    </DropdownMenu.Item>
                    <DropdownMenu.Separator className="my-1 h-px bg-separator" />
                    <DropdownMenu.Item
                      onSelect={() => canUnmark && unmarkPaid.mutate(sale)}
                      disabled={!canUnmark}
                      className={clsx(
                        'flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none',
                        canUnmark
                          ? 'text-foreground hover:bg-fill-2 focus:bg-muted'
                          : 'cursor-not-allowed text-label-2 opacity-50'
                      )}
                    >
                      <MinusIcon className="h-3.5 w-3.5 text-label-2" />
                      Remover parcela {sale.installments_paid}
                    </DropdownMenu.Item>
                    <DropdownMenu.Separator className="my-1 h-px bg-separator" />
                    <DropdownMenu.Item
                      onSelect={() => setConfirmCancel(sale)}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-danger outline-none data-[highlighted]:bg-danger/12"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      Cancelar venda
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-label-2">
              {sale.cash_amount > 0 && (
                <span>{maskMoney(sale.cash_amount, hideValues)} à vista</span>
              )}
              {sale.installments_count > 0 && (
                <span>{sale.installments_count}x de {maskMoney(sale.installments_amount, hideValues)}</span>
              )}
              {sale.trade_description && (
                <span>Troca: {sale.trade_description}{sale.trade_value > 0 && ` (${maskMoney(sale.trade_value, hideValues)})`}</span>
              )}
              {sale.extra_paid > 0 && (
                <span className="text-primary font-medium">
                  + {maskMoney(sale.extra_paid, hideValues)} avulso recebido
                </span>
              )}
            </div>

            {sale.installments_count > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-label-2">
                    {sale.installments_paid}/{sale.installments_count} parcelas recebidas
                  </span>
                  <span className={clsx(
                    'font-medium tabular',
                    remainingValue > 0 ? 'text-foreground' : 'text-success'
                  )}>
                    {remainingValue > 0
                      ? `${maskMoney(remainingValue, hideValues)} restantes`
                      : 'Quitado'}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                {sale.extra_paid > 0 && grossRemaining > 0 && (
                  <p className="text-xs text-label-2">
                    Bruto: {maskMoney(grossRemaining, hideValues)} · desconto avulso: {maskMoney(sale.extra_paid, hideValues)}
                  </p>
                )}
              </div>
            )}

            {remainingValue > 0 && (
              <Button
                variant="plain"
                className="w-full border border-border text-xs"
                loading={markPaid.isPending}
                onClick={() => markPaid.mutate(sale)}
              >
                Marcar parcela {sale.installments_paid + 1}/{sale.installments_count} como recebida
              </Button>
            )}
          </div>
        )
      })}

      {extraPaymentSale && (
        <ExtraPaymentDialog
          sale={extraPaymentSale}
          open={!!extraPaymentSale}
          onOpenChange={(o) => { if (!o) setExtraPaymentSale(null) }}
        />
      )}

      <ConfirmDialog
        open={!!confirmCancel}
        onOpenChange={(o) => { if (!o) setConfirmCancel(null) }}
        title="Cancelar venda"
        description={`A venda de "${confirmCancel?.vehicle.name}" será cancelada e o veículo voltará ao estoque.`}
        confirmLabel="Cancelar venda"
        onConfirm={() => {
          if (confirmCancel) {
            removeSale.mutate(confirmCancel, {
              onSuccess: () => setConfirmCancel(null),
            })
          }
        }}
        loading={removeSale.isPending}
      />
    </div>
  )
}
