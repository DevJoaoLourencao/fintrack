import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import * as Dialog from '@radix-ui/react-dialog'
import { clsx } from 'clsx'
import type { Financing, FinancingSystem } from '@/domain'
import { Button } from '@/components/ui/Button'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { useAddFinancing, useUpdateFinancing } from '@/hooks/useFinancings'
import {
  buildSchedule,
  monthlyToAnnualRate,
  toMonthlyRatePct,
  roundRate,
  FINANCING_SYSTEM_LABELS,
  RATE_UNIT_LABELS,
  type RateUnit,
} from '@/lib/financingUtils'
import { formatCurrency, todayISO } from '@/lib/dateUtils'

const schema = z.object({
  description: z.string().min(1, 'Descrição obrigatória'),
  lender: z.string().optional(),
  system: z.enum(['price', 'sac']),
  principal: z.number({ error: 'Informe o valor' }).positive('Valor deve ser maior que zero'),
  rate: z
    .number({ error: 'Informe a taxa' })
    .min(0, 'Taxa não pode ser negativa')
    .max(500, 'Taxa fora de qualquer contrato real'),
  rate_unit: z.enum(['am', 'aa_nominal', 'aa_efetiva']),
  total_installments: z
    .number({ error: 'Informe o prazo' })
    .int('Use um número inteiro de parcelas')
    .min(1, 'Mínimo 1 parcela')
    .max(600, 'Máximo 600 parcelas'),
  first_due_date: z.string().min(1, 'Informe o primeiro vencimento'),
  monthly_charges: z.number().min(0, 'Valor inválido'),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

function inputClass(hasError?: boolean) {
  return clsx(
    'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground',
    'placeholder:text-muted-foreground focus:outline-none focus:ring-2 transition-colors',
    hasError ? 'border-red-400 focus:ring-red-400/30' : 'border-border focus:ring-primary'
  )
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="mt-1 text-xs text-red-500">{message}</p>
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  financing?: Financing
}

/**
 * Mounted only while open (the parent guards it), so the form is seeded from
 * props on mount and never resynced by an effect.
 *
 * Editing touches only the labels: the schedule — including the parcelas
 * already paid — was generated from the contract terms, so changing them is a
 * new financing rather than an edit.
 */
export function FinancingDialog({ open, onOpenChange, financing }: Props) {
  const isEditing = !!financing
  const add = useAddFinancing()
  const update = useUpdateFinancing()
  const isPending = add.isPending || update.isPending

  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      description: financing?.description ?? '',
      lender: financing?.lender ?? '',
      system: financing?.system ?? 'price',
      principal: financing?.principal ?? 0,
      // Contracts are written ao ano, so that is what the field expects by
      // default — typing an annual rate into a monthly field silently builds a
      // schedule where the parcela is all interest.
      rate: financing?.monthly_rate ?? 0,
      rate_unit: financing ? 'am' : 'aa_nominal',
      total_installments: financing?.total_installments ?? 0,
      first_due_date: financing?.first_due_date ?? todayISO(),
      monthly_charges: financing?.monthly_charges ?? 0,
      notes: financing?.notes ?? '',
    },
  })

  const system = watch('system')
  const principal = watch('principal')
  const rate = watch('rate')
  const rateUnit = watch('rate_unit')
  const installments = watch('total_installments')
  const charges = watch('monthly_charges')

  const monthlyRate = roundRate(toMonthlyRatePct(rate, rateUnit))

  // The contract is easier to check against the bank's own numbers when the
  // first installment is on screen while it is being typed.
  const firstRow =
    !isEditing && principal > 0 && installments > 0
      ? buildSchedule({
          balance: principal,
          ratePct: monthlyRate,
          installments,
          system,
          firstDueDate: todayISO(),
        })[0]
      : undefined

  // A parcela that is almost entirely interest is the signature of an annual
  // rate entered as monthly: at 8,17% ao mês a 240.000 loan amortises nothing.
  const barelyAmortizes =
    !!firstRow && firstRow.amount > 0 && firstRow.principal / firstRow.amount < 0.02

  function onSubmit(data: FormValues) {
    if (isEditing) {
      update.mutate(
        {
          id: financing.id,
          data: {
            description: data.description,
            lender: data.lender || null,
            notes: data.notes || null,
            monthly_charges: data.monthly_charges,
          },
        },
        { onSuccess: () => onOpenChange(false) }
      )
      return
    }

    add.mutate(
      {
        description: data.description,
        lender: data.lender || null,
        system: data.system,
        principal: data.principal,
        monthly_rate: roundRate(toMonthlyRatePct(data.rate, data.rate_unit)),
        total_installments: data.total_installments,
        first_due_date: data.first_due_date,
        monthly_charges: data.monthly_charges,
        notes: data.notes || null,
      },
      { onSuccess: () => onOpenChange(false) }
    )
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-full max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border/50 bg-card p-6 shadow-card-lg focus:outline-none">
          <Dialog.Title className="mb-4 text-base font-semibold text-foreground">
            {isEditing ? 'Editar Financiamento' : 'Cadastrar Financiamento'}
          </Dialog.Title>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground">Descrição</label>
              <input
                className={inputClass(!!errors.description)}
                placeholder="Ex: Apartamento, Civic 2020..."
                {...register('description')}
              />
              <FieldError message={errors.description?.message} />
            </div>

            <div>
              <label className="text-sm text-muted-foreground">Banco / credor (opcional)</label>
              <input className={inputClass()} placeholder="Ex: Caixa, Itaú..." {...register('lender')} />
            </div>

            {!isEditing && (
              <>
                <div>
                  <label className="text-sm text-muted-foreground">Sistema de amortização</label>
                  <Controller
                    name="system"
                    control={control}
                    render={({ field }) => (
                      <div className="mt-1 flex gap-2">
                        {(['price', 'sac'] as const).map((sys) => (
                          <button
                            key={sys}
                            type="button"
                            onClick={() => field.onChange(sys)}
                            className={clsx(
                              'flex-1 rounded-md border px-2 py-2 text-xs font-medium transition-colors',
                              field.value === sys
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-border bg-background text-muted-foreground hover:text-foreground'
                            )}
                          >
                            {FINANCING_SYSTEM_LABELS[sys as FinancingSystem]}
                          </button>
                        ))}
                      </div>
                    )}
                  />
                </div>

                <Controller
                  name="principal"
                  control={control}
                  render={({ field }) => (
                    <div>
                      <label className="text-sm text-muted-foreground">Valor financiado</label>
                      <CurrencyInput
                        value={field.value}
                        onChange={field.onChange}
                        hasError={!!errors.principal}
                        className="mt-1"
                      />
                      <FieldError message={errors.principal?.message} />
                    </div>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm text-muted-foreground">Juros</label>
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      className={inputClass(!!errors.rate)}
                      placeholder="8,17"
                      {...register('rate', { valueAsNumber: true })}
                    />
                    <FieldError message={errors.rate?.message} />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Parcelas</label>
                    <input
                      type="number"
                      min="1"
                      className={inputClass(!!errors.total_installments)}
                      placeholder="420"
                      {...register('total_installments', { valueAsNumber: true })}
                    />
                    <FieldError message={errors.total_installments?.message} />
                  </div>
                </div>

                {/*
                  * Contracts quote the rate ao ano, the schedule needs it ao
                  * mês, and the two annual conventions do not agree — so the
                  * unit is asked rather than assumed, and the monthly rate it
                  * resolves to is shown to be checked against the contract.
                  */}
                <div>
                  <Controller
                    name="rate_unit"
                    control={control}
                    render={({ field }) => (
                      <div className="flex gap-1 rounded-lg border border-border bg-muted/40 p-0.5">
                        {(['aa_nominal', 'aa_efetiva', 'am'] as const).map((unit) => (
                          <button
                            key={unit}
                            type="button"
                            onClick={() => field.onChange(unit)}
                            className={clsx(
                              'flex-1 rounded-md px-1 py-1.5 text-[11px] font-medium transition-colors',
                              field.value === (unit as RateUnit)
                                ? 'bg-card text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                            )}
                          >
                            {RATE_UNIT_LABELS[unit]}
                          </button>
                        ))}
                      </div>
                    )}
                  />
                  {monthlyRate > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Equivale a{' '}
                      <span className="font-medium text-foreground">
                        {monthlyRate.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}% ao mês
                      </span>
                      {' · '}
                      {monthlyToAnnualRate(monthlyRate).toLocaleString('pt-BR', {
                        maximumFractionDigits: 2,
                      })}
                      % a.a. efetiva
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm text-muted-foreground">Primeiro vencimento</label>
                  <input
                    type="date"
                    className={inputClass(!!errors.first_due_date)}
                    {...register('first_due_date')}
                  />
                  <FieldError message={errors.first_due_date?.message} />
                </div>

                {barelyAmortizes && (
                  <div className="rounded-xl border border-amber-400/50 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-950/20">
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      Quase toda a parcela são juros e o saldo devedor mal cai. Confira a unidade da
                      taxa — uma taxa anual lida como mensal produz exatamente isso.
                    </p>
                  </div>
                )}

                {firstRow && (
                  <div className="rounded-xl border border-border bg-muted/40 px-4 py-3">
                    <p className="text-xs text-muted-foreground">
                      {system === 'price' ? 'Parcela fixa' : 'Primeira parcela'}
                    </p>
                    <p className="text-lg font-bold tabular-nums text-foreground">
                      {formatCurrency(firstRow.amount)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Juros {formatCurrency(firstRow.interest)} · amortização {formatCurrency(firstRow.principal)}
                      {system === 'sac' && ' · as próximas caem mês a mês'}
                    </p>
                    {charges > 0 && (
                      <p className="mt-1.5 border-t border-border pt-1.5 text-xs text-muted-foreground">
                        Com seguros e taxas, o débito mensal fica em{' '}
                        <span className="font-bold text-foreground">
                          {formatCurrency(firstRow.amount + charges)}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            {/*
              * Outside the !isEditing block on purpose: seguros are
              * recalculated by the bank over the years, and changing them
              * rewrites no schedule — they only move the displayed total.
              */}
            <Controller
              name="monthly_charges"
              control={control}
              render={({ field }) => (
                <div>
                  <label className="text-sm text-muted-foreground">
                    Seguros e taxas mensais (opcional)
                  </label>
                  <CurrencyInput value={field.value} onChange={field.onChange} className="mt-1" />
                  <p className="mt-1 text-xs text-muted-foreground">
                    MIP, DFI e taxa de administração. Entram no valor debitado todo mês, mas não
                    abatem o saldo devedor.
                  </p>
                </div>
              )}
            />

            {isEditing && (
              <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                Valor, juros, prazo e vencimento geraram as parcelas e não podem ser alterados —
                inclusive as já pagas dependem deles. Para outros termos, cadastre um novo
                financiamento.
              </p>
            )}

            <div>
              <label className="text-sm text-muted-foreground">Observações (opcional)</label>
              <input className={inputClass()} placeholder="Notas sobre o contrato..." {...register('notes')} />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
                Cancelar
              </Button>
              <Button type="submit" loading={isPending}>
                {isEditing ? 'Salvar' : 'Cadastrar'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
