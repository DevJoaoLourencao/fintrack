import { useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { clsx } from 'clsx'
import { CheckIcon, ChevronLeftIcon, HomeIcon, LayersIcon, CubeIcon } from '@radix-ui/react-icons'
import type { Financing, FinancingItem, FinancingKind, FinancingSystem } from '@/domain'
import { Sheet } from '@/components/ui/Sheet'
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
import { FINANCING_KINDS, ITEM_FIELDS } from './itemFields'

const schema = z.object({
  kind: z.enum(['imovel', 'veiculo', 'outro']),
  description: z.string().min(1, 'Descrição obrigatória'),
  lender: z.string().optional(),
  item: z.record(z.string(), z.unknown()).optional(),
  system: z.enum(['price', 'sac']),
  principal: z.number({ error: 'Informe o valor' }).positive('Valor deve ser maior que zero'),
  down_payment: z.number().min(0, 'Entrada não pode ser negativa'),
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

const KIND_ICONS = { imovel: HomeIcon, veiculo: LayersIcon, outro: CubeIcon } as const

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

/** Empty inputs come back as '' or NaN; neither belongs in the stored ficha. */
function cleanItem(raw: Record<string, unknown> | undefined): FinancingItem | null {
  if (!raw) return null
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (v === '' || v === null || v === undefined) continue
    if (typeof v === 'number' && Number.isNaN(v)) continue
    out[k] = v
  }
  return Object.keys(out).length > 0 ? (out as FinancingItem) : null
}

const STEPS = ['Tipo', 'O bem', 'Valores'] as const

function Steps({ current, onBack }: { current: number; onBack: () => void }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      {current > 0 && (
        <button
          type="button"
          onClick={onBack}
          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-label-2 transition-colors hover:bg-fill-2 hover:text-foreground"
          aria-label="Voltar"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>
      )}
      <div className="flex flex-1 items-center gap-1.5">
        {STEPS.map((label, i) => (
          <div key={label} className="flex flex-1 items-center gap-1.5">
            <div
              className={clsx(
                'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition-colors',
                i < current ? 'bg-primary text-white'
                  : i === current ? 'bg-primary/15 text-primary ring-2 ring-primary/30'
                  : 'bg-muted text-label-2'
              )}
            >
              {i < current ? <CheckIcon className="h-3 w-3" /> : i + 1}
            </div>
            <span
              className={clsx(
                'hidden text-xs sm:block',
                i === current ? 'font-medium text-foreground' : 'text-label-2'
              )}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && <div className="h-px flex-1 bg-border" />}
          </div>
        ))}
      </div>
    </div>
  )
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  financing?: Financing
}

/**
 * Mounted only while open (the parent guards it), so every field is seeded
 * from props on mount and never resynced by an effect.
 *
 * Three steps, because the questions belong to different conversations: what
 * was bought, which bem exactly, and on what terms. Editing keeps the same
 * three — only the contract terms drop out, since they generated every
 * installment, paid ones included, and cannot change.
 */
export function FinancingDialog({ open, onOpenChange, financing }: Props) {
  const isEditing = !!financing
  const [step, setStep] = useState(0)
  const add = useAddFinancing()
  const update = useUpdateFinancing()
  const isPending = add.isPending || update.isPending

  const { register, control, handleSubmit, watch, trigger, setValue, formState: { errors } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: {
        kind: financing?.kind ?? 'imovel',
        description: financing?.description ?? '',
        lender: financing?.lender ?? '',
        item: (financing?.item ?? {}) as Record<string, unknown>,
        system: financing?.system ?? 'price',
        principal: financing?.principal ?? 0,
        down_payment: financing?.down_payment ?? 0,
        rate: financing?.monthly_rate ?? 0,
        rate_unit: financing ? 'am' : 'aa_nominal',
        total_installments: financing?.total_installments ?? 0,
        first_due_date: financing?.first_due_date ?? todayISO(),
        monthly_charges: financing?.monthly_charges ?? 0,
        notes: financing?.notes ?? '',
      },
    })

  const kind = watch('kind')
  const system = watch('system')
  const principal = watch('principal')
  const rate = watch('rate')
  const rateUnit = watch('rate_unit')
  const installments = watch('total_installments')
  const charges = watch('monthly_charges')

  const monthlyRate = roundRate(toMonthlyRatePct(rate, rateUnit))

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

  const barelyAmortizes =
    !!firstRow && firstRow.amount > 0 && firstRow.principal / firstRow.amount < 0.02

  const isLast = step === STEPS.length - 1

  async function next() {
    if (step === 0 && !(await trigger(['description']))) return
    setStep((s) => Math.min(STEPS.length - 1, s + 1))
  }

  function onSubmit(data: FormValues) {
    // Enter num campo dispara o submit implícito do form a partir de
    // qualquer passo. Avançar é o que a tecla deve fazer até o fim.
    if (!isLast) {
      void next()
      return
    }
    const item = cleanItem(data.item)

    if (isEditing) {
      update.mutate(
        {
          id: financing.id,
          data: {
            description: data.description,
            lender: data.lender || null,
            notes: data.notes || null,
            monthly_charges: data.monthly_charges,
            down_payment: data.down_payment,
            kind: data.kind,
            item,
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
        kind: data.kind,
        item,
        system: data.system,
        principal: data.principal,
        down_payment: data.down_payment,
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
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? 'Editar Financiamento' : 'Cadastrar Financiamento'}
      description={
        <>
          {step === 0 && 'O que foi financiado e com quem.'}
          {step === 1 && 'A ficha do bem. Pode deixar em branco e preencher depois.'}
          {step === 2 && (isEditing ? 'Encargos e observações.' : 'Os termos do contrato.')}
        </>
      }
      size="lg"
    >
          <Steps current={step} onBack={() => setStep((s) => Math.max(0, s - 1))} />

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* ── 1. tipo e identificação ─────────────────────────────── */}
            {step === 0 && (
              <>
                <Controller
                  name="kind"
                  control={control}
                  render={({ field }) => (
                    <div className="grid grid-cols-3 gap-2">
                      {FINANCING_KINDS.map(({ key, label, hint }) => {
                        const Icon = KIND_ICONS[key]
                        const active = field.value === key
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              field.onChange(key)
                              // The ficha belongs to the kind; keeping a car's
                              // placa on an imóvel would silently persist it.
                              if (key !== financing?.kind) setValue('item', {})
                            }}
                            className={clsx(
                              'flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center transition-colors',
                              active
                                ? 'border-primary bg-primary/10'
                                : 'border-border bg-background hover:bg-fill-2'
                            )}
                          >
                            <Icon className={clsx('h-5 w-5', active ? 'text-primary' : 'text-label-2')} />
                            <span className={clsx('text-xs font-medium', active ? 'text-primary' : 'text-foreground')}>
                              {label}
                            </span>
                            <span className="text-[10px] leading-tight text-label-2">{hint}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                />

                <div>
                  <label className="text-sm font-medium text-label-2">Descrição</label>
                  <input
                    className={inputClass(!!errors.description)}
                    placeholder={kind === 'veiculo' ? 'Ex: Civic 2020' : 'Ex: Apartamento 607'}
                    {...register('description')}
                  />
                  <FieldError message={errors.description?.message} />
                </div>

                <div>
                  <label className="text-sm font-medium text-label-2">Banco / credor (opcional)</label>
                  <input className={inputClass()} placeholder="Ex: Caixa, Itaú..." {...register('lender')} />
                </div>
              </>
            )}

            {/* ── 2. ficha do bem ──────────────────────────────────────── */}
            {step === 1 && (
              <div className="grid grid-cols-2 gap-3">
                {ITEM_FIELDS[kind as FinancingKind].map((f) => (
                  <div key={f.key} className={f.wide ? 'col-span-2' : undefined}>
                    <label className="text-sm font-medium text-label-2">{f.label}</label>
                    <input
                      type={f.type === 'number' ? 'number' : 'text'}
                      step={f.type === 'number' ? 'any' : undefined}
                      className={inputClass()}
                      placeholder={f.placeholder}
                      {...register(`item.${f.key}` as const, {
                        valueAsNumber: f.type === 'number',
                      })}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* ── 3. valores ───────────────────────────────────────────── */}
            {step === 2 && (
              <>
                {!isEditing && (
                  <>
                    <div>
                      <label className="text-sm font-medium text-label-2">Sistema de amortização</label>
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
                                    : 'border-border bg-background text-label-2 hover:text-foreground'
                                )}
                              >
                                {FINANCING_SYSTEM_LABELS[sys as FinancingSystem]}
                              </button>
                            ))}
                          </div>
                        )}
                      />
                    </div>

                    <div>
                      <Controller
                        name="principal"
                        control={control}
                        render={({ field }) => (
                          <div>
                            <label className="text-sm font-medium text-label-2">Valor financiado</label>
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
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-sm font-medium text-label-2">Juros</label>
                        <input
                          type="number"
                          step="0.0001"
                          min="0"
                          className={inputClass(!!errors.rate)}
                          placeholder="8,16"
                          {...register('rate', { valueAsNumber: true })}
                        />
                        <FieldError message={errors.rate?.message} />
                      </div>
                      <div>
                        <label className="text-sm font-medium text-label-2">Parcelas</label>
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
                      * unit is asked rather than assumed.
                      */}
                    <div>
                      <Controller
                        name="rate_unit"
                        control={control}
                        render={({ field }) => (
                          <div className="flex gap-1 rounded-lg border border-border bg-fill p-0.5">
                            {(['aa_nominal', 'aa_efetiva', 'am'] as const).map((unit) => (
                              <button
                                key={unit}
                                type="button"
                                onClick={() => field.onChange(unit)}
                                className={clsx(
                                  'flex-1 rounded-md px-1 py-1.5 text-[11px] font-medium transition-colors',
                                  field.value === (unit as RateUnit)
                                    ? 'bg-card text-foreground shadow-sm'
                                    : 'text-label-2 hover:text-foreground'
                                )}
                              >
                                {RATE_UNIT_LABELS[unit]}
                              </button>
                            ))}
                          </div>
                        )}
                      />
                      {monthlyRate > 0 && (
                        <p className="mt-1 text-xs text-label-2">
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
                      <label className="text-sm font-medium text-label-2">Primeiro vencimento</label>
                      <input
                        type="date"
                        className={inputClass(!!errors.first_due_date)}
                        {...register('first_due_date')}
                      />
                      <FieldError message={errors.first_due_date?.message} />
                    </div>

                    {barelyAmortizes && (
                      <div className="rounded-xl bg-warning/12 px-4 py-3">
                        <p className="text-xs font-medium text-warning">
                          Quase toda a parcela são juros e o saldo devedor mal cai. Confira a
                          unidade da taxa — uma taxa anual lida como mensal produz exatamente isso.
                        </p>
                      </div>
                    )}

                    {firstRow && (
                      <div className="rounded-xl border border-border bg-fill px-4 py-3">
                        <p className="text-xs text-label-2">
                          {system === 'price' ? 'Parcela fixa' : 'Primeira parcela'}
                        </p>
                        <p className="text-lg font-bold tabular-nums text-foreground">
                          {formatCurrency(firstRow.amount)}
                        </p>
                        <p className="text-xs text-label-2">
                          Juros {formatCurrency(firstRow.interest)} · amortização{' '}
                          {formatCurrency(firstRow.principal)}
                          {system === 'sac' && ' · as próximas caem mês a mês'}
                        </p>
                        {charges > 0 && (
                          <p className="mt-1.5 border-t border-separator pt-1.5 text-xs text-label-2">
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

                {/* Fica aqui, junto dos encargos, e não entre os termos do
                    contrato: a entrada não gerou nenhuma parcela, então pode
                    ser corrigida depois sem reescrever o parcelamento. */}
                <Controller
                  name="down_payment"
                  control={control}
                  render={({ field }) => (
                    <div>
                      <label className="text-sm font-medium text-label-2">Entrada (opcional)</label>
                      <CurrencyInput
                        value={field.value}
                        onChange={field.onChange}
                        hasError={!!errors.down_payment}
                        className="mt-1"
                      />
                      <p className="mt-1 text-xs text-label-2">
                        O que foi pago no ato, fora do valor financiado. Entra no total
                        desembolsado e no custo final
                        {principal > 0 && field.value > 0 && (
                          <>
                            {' '}— o bem custou{' '}
                            <span className="font-medium text-foreground">
                              {formatCurrency(principal + field.value)}
                            </span>
                          </>
                        )}
                        .
                      </p>
                      <FieldError message={errors.down_payment?.message} />
                    </div>
                  )}
                />

                <Controller
                  name="monthly_charges"
                  control={control}
                  render={({ field }) => (
                    <div>
                      <label className="text-sm font-medium text-label-2">
                        Seguros e taxas mensais (opcional)
                      </label>
                      <CurrencyInput value={field.value} onChange={field.onChange} className="mt-1" />
                      <p className="mt-1 text-xs text-label-2">
                        MIP, DFI e taxa de administração. Entram no valor debitado todo mês, mas não
                        abatem o saldo devedor.
                      </p>
                    </div>
                  )}
                />

                {isEditing && (
                  <p className="rounded-lg border border-border bg-fill px-3 py-2 text-xs text-label-2">
                    Valor, juros, prazo e vencimento geraram as parcelas e não podem ser alterados —
                    inclusive as já pagas dependem deles. Para outros termos, cadastre um novo
                    financiamento.
                  </p>
                )}

                <div>
                  <label className="text-sm font-medium text-label-2">Observações (opcional)</label>
                  <input
                    className={inputClass()}
                    placeholder="Notas sobre o contrato..."
                    {...register('notes')}
                  />
                </div>
              </>
            )}

            <div className="mt-6">
              {/* Sempre type="button".
                  Alternando entre "button" e "submit" na mesma posição, o
                  React reaproveita o nó e troca o atributo durante o clique —
                  quando o navegador avalia a ação padrão o botão já virou
                  submit, e o passo 2 salvava em vez de avançar. No cadastro a
                  validação mascarava; na edição, com o formulário já válido,
                  nunca dava para chegar no passo "Valores". */}
              <Button
                type="button"
                loading={isPending}
                onClick={isLast ? handleSubmit(onSubmit) : next}
              >
                {isLast ? (isEditing ? 'Salvar' : 'Cadastrar') : 'Continuar'}
              </Button>
            </div>
          </form>
    </Sheet>
  )
}
