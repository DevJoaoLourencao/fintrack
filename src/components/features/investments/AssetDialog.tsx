import { useEffect } from 'react'
import { useForm, Controller, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import * as Select from '@radix-ui/react-select'
import { ChevronDownIcon, CheckIcon } from '@radix-ui/react-icons'
import { clsx } from 'clsx'
import type { InvestmentAsset, AssetCategory } from '@/domain'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { useAddAsset, useUpdateAsset } from '@/hooks/useInvestments'
import { ASSET_CATEGORIES } from '@/lib/assetUtils'

const CURRENCIES = [
  { key: 'BRL' as const, label: 'R$ Real (BRL)', flag: '🇧🇷' },
  { key: 'USD' as const, label: '$ Dólar (USD)', flag: '🇺🇸' },
]

// A blank numeric field, or a typed 0, means "não informado" — never a
// validation error.
const optionalNumber = (v: unknown) => {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  return Number.isNaN(n) || n === 0 ? null : n
}

const schema = z.object({
  name:     z.string().min(1, 'Nome obrigatório'),
  category: z.enum(['acoes', 'fiis', 'cripto', 'internacional', 'renda_fixa', 'reserva_oportunidade'] as const),
  amount:   z.number().min(0.01, 'Valor obrigatório'),
  currency: z.enum(['BRL', 'USD'] as const),
  quantity:        z.number().positive('Quantidade deve ser maior que zero').nullable().optional(),
  avg_price:       z.number().positive('Preço médio deve ser maior que zero').nullable().optional(),
  dividendo_anual: z.number().positive('Dividendo deve ser maior que zero').nullable().optional(),
  dy_manual:       z.number().positive('DY deve ser maior que zero').max(100, 'DY máximo 100%').nullable().optional(),
  lpa:             z.number().positive('LPA deve ser maior que zero').nullable().optional(),
  vpa:             z.number().positive('VPA deve ser maior que zero').nullable().optional(),
  notes:     z.string().optional(),
})

type FormValues = z.infer<typeof schema>

function inputClass(hasError?: boolean) {
  return clsx(
    'mt-1.5 w-full rounded-lg bg-fill px-3 py-2 text-base text-foreground',
    'placeholder:text-label-2 focus:outline-none focus:ring-2 transition-colors',
    hasError ? 'border-danger/40 focus:ring-danger/40' : 'border-border focus:ring-primary'
  )
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="mt-1.5 text-sm text-danger">{message}</p>
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  asset?: InvestmentAsset
  defaultCategory?: AssetCategory
}

export function AssetDialog({ open, onOpenChange, asset, defaultCategory }: Props) {
  const isEditing = !!asset
  const add = useAddAsset()
  const update = useUpdateAsset()
  const isPending = add.isPending || update.isPending

  const { register, control, handleSubmit, reset, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name:      '',
      category:  defaultCategory ?? 'acoes',
      amount:    0,
      currency:  'BRL',
      quantity:  null,
      avg_price: null,
      dividendo_anual: null,
      dy_manual:       null,
      lpa:  null,
      vpa:  null,
      notes:     '',
    },
  })

  const selectedCategory = watch('category')
  // Every category with live quotes needs preço médio, so the gain/loss badge
  // in AssetList can be computed — cripto included.
  const showAvgPrice = ['acoes', 'fiis', 'internacional', 'cripto'].includes(selectedCategory)
  const showPrecoTeto = ['acoes', 'fiis'].includes(selectedCategory)
  const showGraham = selectedCategory === 'acoes'

  const selectedCurrency = useWatch({ control, name: 'currency' })

  useEffect(() => {
    if (open) {
      reset({
        name:      asset?.name ?? '',
        category:  asset?.category ?? defaultCategory ?? 'acoes',
        amount:    asset?.amount ?? 0,
        currency:  asset?.currency ?? 'BRL',
        quantity:  asset?.quantity ?? null,
        avg_price: asset?.avg_price ?? null,
        dividendo_anual: asset?.dividendo_anual ?? null,
        dy_manual:       asset?.dy_manual ?? null,
        lpa:  asset?.lpa ?? null,
        vpa:  asset?.vpa ?? null,
        notes:     asset?.notes ?? '',
      })
    }
  }, [open, reset, asset, defaultCategory])

  function onSubmit(data: FormValues) {
    const payload = {
      name:      data.name,
      category:  data.category,
      amount:    data.amount,
      currency:  data.currency,
      quantity:  data.quantity ?? null,
      avg_price: data.avg_price ?? null,
      dividendo_anual: data.dividendo_anual ?? null,
      dy_manual:       data.dy_manual ?? null,
      lpa:  data.lpa ?? null,
      vpa:  data.vpa ?? null,
      notes:     data.notes || null,
    }
    if (isEditing) {
      update.mutate({ id: asset.id, data: payload }, { onSuccess: () => onOpenChange(false) })
    } else {
      add.mutate(payload, { onSuccess: () => onOpenChange(false) })
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? 'Editar Ativo' : 'Adicionar Ativo'}
    >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-label-2">Nome</label>
              <input
                className={inputClass(!!errors.name)}
                placeholder="Ex: PETR4"
                {...register('name')}
              />
              <FieldError message={errors.name?.message} />
            </div>

            <div>
              <label className="text-sm font-medium text-label-2">
                Quantidade <span className="text-xs">(opcional — cotas, ações, unidades)</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                className={inputClass(!!errors.quantity)}
                placeholder="Ex: 10"
                {...register('quantity', { setValueAs: optionalNumber })}
              />
              <FieldError message={errors.quantity?.message} />
            </div>

            {showAvgPrice && (
              <Controller
                name="avg_price"
                control={control}
                render={({ field }) => (
                  <div>
                    <label className="text-sm font-medium text-label-2">
                      Preço médio <span className="text-xs">(opcional — por cota/ação)</span>
                    </label>
                    <CurrencyInput
                      value={field.value ?? 0}
                      onChange={(v) => field.onChange(v === 0 ? null : v)}
                      currency={selectedCurrency}
                      hasError={!!errors.avg_price}
                      className="mt-1"
                    />
                    <FieldError message={errors.avg_price?.message} />
                  </div>
                )}
              />
            )}

            <div>
              <label className="text-sm font-medium text-label-2">Categoria</label>
              <Controller
                name="category"
                control={control}
                render={({ field }) => {
                  const selected = ASSET_CATEGORIES.find((c) => c.key === field.value)
                  return (
                    <Select.Root value={field.value} onValueChange={field.onChange}>
                      <Select.Trigger
                        className={clsx(
                          inputClass(!!errors.category),
                          'flex items-center justify-between'
                        )}
                      >
                        <span className="flex items-center gap-2">
                          {selected && (
                            <span
                              className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                              style={{ backgroundColor: selected.color }}
                            />
                          )}
                          <Select.Value placeholder="Selecionar categoria" />
                        </span>
                        <Select.Icon>
                          <ChevronDownIcon className="h-4 w-4 text-label-2" />
                        </Select.Icon>
                      </Select.Trigger>
                      <Select.Portal>
                        <Select.Content
                          position="popper"
                          sideOffset={4}
                          className="z-50 min-w-[200px] rounded-xl bg-card shadow-card p-1 shadow-lg"
                        >
                          <Select.Viewport>
                            {ASSET_CATEGORIES.map((c) => (
                              <Select.Item
                                key={c.key}
                                value={c.key}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-foreground outline-none data-[highlighted]:bg-fill-2"
                              >
                                <span
                                  className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                                  style={{ backgroundColor: c.color }}
                                />
                                <Select.ItemText>{c.label}</Select.ItemText>
                                <Select.ItemIndicator className="ml-auto">
                                  <CheckIcon className="h-3.5 w-3.5 text-primary" />
                                </Select.ItemIndicator>
                              </Select.Item>
                            ))}
                          </Select.Viewport>
                        </Select.Content>
                      </Select.Portal>
                    </Select.Root>
                  )
                }}
              />
              <FieldError message={errors.category?.message} />
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div>
                <label className="text-sm font-medium text-label-2">Valor atual</label>
                <Controller
                  name="amount"
                  control={control}
                  render={({ field }) => (
                    <CurrencyInput
                      value={field.value}
                      onChange={field.onChange}
                      currency={selectedCurrency}
                      hasError={!!errors.amount}
                      className="mt-1"
                    />
                  )}
                />
                <FieldError message={errors.amount?.message} />
              </div>

              <div className="pb-0">
                <label className="text-sm font-medium text-label-2">Moeda</label>
                <Controller
                  name="currency"
                  control={control}
                  render={({ field }) => {
                    const selected = CURRENCIES.find((c) => c.key === field.value)
                    return (
                      <Select.Root value={field.value} onValueChange={field.onChange}>
                        <Select.Trigger
                          className={clsx(
                            inputClass(!!errors.currency),
                            'flex items-center justify-between gap-2 min-w-[110px]'
                          )}
                        >
                          <span className="flex items-center gap-1.5 text-sm">
                            <span>{selected?.flag}</span>
                            <Select.Value />
                          </span>
                          <Select.Icon>
                            <ChevronDownIcon className="h-4 w-4 text-label-2" />
                          </Select.Icon>
                        </Select.Trigger>
                        <Select.Portal>
                          <Select.Content
                            position="popper"
                            sideOffset={4}
                            className="z-50 min-w-[160px] rounded-xl bg-card shadow-card p-1 shadow-lg"
                          >
                            <Select.Viewport>
                              {CURRENCIES.map((c) => (
                                <Select.Item
                                  key={c.key}
                                  value={c.key}
                                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-foreground outline-none data-[highlighted]:bg-fill-2"
                                >
                                  <span>{c.flag}</span>
                                  <Select.ItemText>{c.label}</Select.ItemText>
                                  <Select.ItemIndicator className="ml-auto">
                                    <CheckIcon className="h-3.5 w-3.5 text-primary" />
                                  </Select.ItemIndicator>
                                </Select.Item>
                              ))}
                            </Select.Viewport>
                          </Select.Content>
                        </Select.Portal>
                      </Select.Root>
                    )
                  }}
                />
                <FieldError message={errors.currency?.message} />
              </div>
            </div>

            {showPrecoTeto && (
              <div className="rounded-lg border border-separator bg-muted/20 p-3 space-y-3">
                <p className="text-sm font-medium text-label-2">
                  Preço Teto — dados manuais
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Controller
                    name="dividendo_anual"
                    control={control}
                    render={({ field }) => (
                      <div>
                        <label className="text-sm font-medium text-label-2">
                          Dividendo/ano <span className="text-xs">(R$)</span>
                        </label>
                        <CurrencyInput
                          value={field.value ?? 0}
                          onChange={(v) => field.onChange(v === 0 ? null : v)}
                          currency="BRL"
                          hasError={!!errors.dividendo_anual}
                          className="mt-1"
                        />
                        <FieldError message={errors.dividendo_anual?.message} />
                      </div>
                    )}
                  />
                  <div>
                    <label className="text-sm font-medium text-label-2">
                      DY <span className="text-xs">(%)</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      className={inputClass(!!errors.dy_manual)}
                      placeholder="Ex: 8.5"
                      {...register('dy_manual', { setValueAs: optionalNumber })}
                    />
                    <FieldError message={errors.dy_manual?.message} />
                  </div>
                </div>
                <p className="text-xs text-label-3">
                  Preencha um dos dois. DY% usa o preço atual da cotação para calcular.
                </p>
                {showGraham && (
                  <div className="grid grid-cols-2 gap-3">
                    <Controller
                      name="lpa"
                      control={control}
                      render={({ field }) => (
                        <div>
                          <label className="text-sm font-medium text-label-2">LPA <span className="text-xs">(lucro/ação)</span></label>
                          <CurrencyInput
                            value={field.value ?? 0}
                            onChange={(v) => field.onChange(v === 0 ? null : v)}
                            currency="BRL"
                            hasError={!!errors.lpa}
                            className="mt-1"
                          />
                          <FieldError message={errors.lpa?.message} />
                        </div>
                      )}
                    />
                    <Controller
                      name="vpa"
                      control={control}
                      render={({ field }) => (
                        <div>
                          <label className="text-sm font-medium text-label-2">VPA <span className="text-xs">(valor patrimonial)</span></label>
                          <CurrencyInput
                            value={field.value ?? 0}
                            onChange={(v) => field.onChange(v === 0 ? null : v)}
                            currency="BRL"
                            hasError={!!errors.vpa}
                            className="mt-1"
                          />
                          <FieldError message={errors.vpa?.message} />
                        </div>
                      )}
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="text-sm font-medium text-label-2">Observações (opcional)</label>
              <input className={inputClass(!!errors.notes)} placeholder="Notas..." {...register('notes')} />
              <FieldError message={errors.notes?.message} />
            </div>

            <div className="mt-6">
              <Button type="submit" loading={isPending} block size="lg">
                {isEditing ? 'Salvar' : 'Adicionar'}
              </Button>
            </div>
          </form>
    </Sheet>
  )
}
