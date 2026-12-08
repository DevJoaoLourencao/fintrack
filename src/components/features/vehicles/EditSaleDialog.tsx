import { useEffect } from 'react'
import { useForm, Controller, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { clsx } from 'clsx'
import type { RichVehicleSale } from '@/domain'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { useUpdateVehicleSale } from '@/hooks/useVehicles'
import { formatCurrency } from '@/lib/dateUtils'
import { isSaleSettled } from '@/lib/vehicleUtils'

const schema = z
  .object({
    sale_date: z.string().optional(),
    cash_amount: z.number().min(0),
    installments_count: z.number().int().min(0).max(60),
    installments_amount: z.number().min(0),
    installments_paid: z.number().int().min(0),
    trade_description: z.string().optional(),
    trade_value: z.number().min(0),
    notes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.installments_paid > data.installments_count) {
      ctx.addIssue({
        code: 'custom',
        message: 'Parcelas recebidas não podem exceder o total',
        path: ['installments_paid'],
      })
    }
  })

type FormValues = z.infer<typeof schema>

function inputClass(hasError?: boolean) {
  return clsx(
    'mt-1.5 w-full rounded-lg bg-fill px-3 py-2 text-base text-foreground',
    'placeholder:text-label-2 focus:outline-none focus:ring-2 transition-colors',
    hasError ? 'border-danger/40 focus:ring-danger/40' : 'border-border focus:ring-primary'
  )
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  sale: RichVehicleSale
}

export function EditSaleDialog({ open, onOpenChange, sale }: Props) {
  const update = useUpdateVehicleSale()

  const { register, control, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      sale_date: sale.sale_date ?? '',
      cash_amount: sale.cash_amount,
      installments_count: sale.installments_count,
      installments_amount: sale.installments_amount,
      installments_paid: sale.installments_paid,
      trade_description: sale.trade_description ?? '',
      trade_value: sale.trade_value,
      notes: sale.notes ?? '',
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        sale_date: sale.sale_date ?? '',
        cash_amount: sale.cash_amount,
        installments_count: sale.installments_count,
        installments_amount: sale.installments_amount,
        installments_paid: sale.installments_paid,
        trade_description: sale.trade_description ?? '',
        trade_value: sale.trade_value,
        notes: sale.notes ?? '',
      })
    }
  }, [open, reset, sale])

  const [cashAmount, installmentsCount, installmentsAmount, tradeValue] = useWatch({
    control,
    name: ['cash_amount', 'installments_count', 'installments_amount', 'trade_value'],
  })

  const totalSalePrice =
    (cashAmount ?? 0) +
    (installmentsCount ?? 0) * (installmentsAmount ?? 0) +
    (tradeValue ?? 0)

  function onSubmit(data: FormValues) {
    // `extra_paid` is not editable here but still counts towards settlement.
    const nowCompleted = isSaleSettled({
      installments_count: data.installments_count,
      installments_paid: data.installments_paid,
      installments_amount: data.installments_amount,
      extra_paid: sale.extra_paid,
    })
    update.mutate(
      {
        sale,
        data: {
          sale_date: data.sale_date || null,
          total_sale_price: totalSalePrice,
          cash_amount: data.cash_amount,
          installments_count: data.installments_count,
          installments_amount: data.installments_amount,
          installments_paid: data.installments_paid,
          trade_description: data.trade_description || null,
          trade_value: data.trade_value,
          notes: data.notes || null,
          completed: nowCompleted,
        },
      },
      { onSuccess: () => onOpenChange(false) }
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Editar Venda"
      description={sale.vehicle.name}
    >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-label-2">Data da venda</label>
              <input type="date" className={inputClass()} {...register('sale_date')} />
            </div>

            {/* À vista */}
            <Controller
              name="cash_amount"
              control={control}
              render={({ field }) => (
                <div>
                  <label className="text-sm font-medium text-label-2">À vista (R$)</label>
                  <CurrencyInput value={field.value} onChange={field.onChange} className="mt-1" />
                </div>
              )}
            />

            {/* Parcelado */}
            <div className="rounded-lg border border-border p-3 space-y-3">
              <p className="text-sm text-label-2">Parcelado</p>
              <div className="grid grid-cols-3 gap-3">
                <Controller
                  name="installments_count"
                  control={control}
                  render={({ field }) => (
                    <div>
                      <label className="text-sm font-medium text-label-2">Total</label>
                      <input
                        type="number" min={0} max={60}
                        className={inputClass()}
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </div>
                  )}
                />
                <Controller
                  name="installments_amount"
                  control={control}
                  render={({ field }) => (
                    <div>
                      <label className="text-sm font-medium text-label-2">Valor/parc.</label>
                      <CurrencyInput value={field.value} onChange={field.onChange} className="mt-1" />
                    </div>
                  )}
                />
                <Controller
                  name="installments_paid"
                  control={control}
                  render={({ field }) => (
                    <div>
                      <label className="text-sm font-medium text-label-2">Pagas</label>
                      <input
                        type="number" min={0}
                        className={inputClass(!!errors.installments_paid)}
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </div>
                  )}
                />
              </div>
              {errors.installments_paid && (
                <p className="text-xs text-danger">{errors.installments_paid.message}</p>
              )}
            </div>

            {/* Troca */}
            <div className="rounded-lg border border-border p-3 space-y-3">
              <p className="text-sm text-label-2">Troca</p>
              <div>
                <label className="text-sm font-medium text-label-2">Veículo recebido</label>
                <input
                  className={inputClass()}
                  placeholder="Ex: XRE 300 2020"
                  {...register('trade_description')}
                />
              </div>
              <Controller
                name="trade_value"
                control={control}
                render={({ field }) => (
                  <div>
                    <label className="text-sm font-medium text-label-2">Valor da troca</label>
                    <CurrencyInput value={field.value} onChange={field.onChange} className="mt-1" />
                  </div>
                )}
              />
            </div>

            {totalSalePrice > 0 && (
              <div className="rounded-md bg-muted px-3 py-2 text-sm">
                <span className="text-label-2">Total negociado: </span>
                <span className="font-semibold text-foreground">{formatCurrency(totalSalePrice)}</span>
              </div>
            )}

            <div>
              <label className="text-sm font-medium text-label-2">Observações</label>
              <input className={inputClass()} placeholder="Comissão, detalhes..." {...register('notes')} />
            </div>

            <div className="mt-6">
              <Button type="submit" loading={update.isPending} block size="lg">
                Salvar
              </Button>
            </div>
          </form>
    </Sheet>
  )
}
