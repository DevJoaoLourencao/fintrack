import { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { PersonalAsset } from '@/domain'
import { Sheet, SheetActions } from '@/components/ui/Sheet'
import { Field, FieldGroup, Input, Select } from '@/components/ui/Form'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { useAddPersonalAsset, useUpdatePersonalAsset } from '@/hooks/usePersonalAssets'
import { PERSONAL_ASSET_CATEGORIES } from './personalAssetCategories'

const schema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  category: z.enum(['imovel', 'veiculo', 'outros']),
  purchase_value: z.number().min(0, 'Valor inválido'),
  current_value: z.number().min(0, 'Valor inválido').nullable(),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  asset?: PersonalAsset
}

export function PersonalAssetDialog({ open, onOpenChange, asset }: Props) {
  const isEditing = !!asset
  const add = useAddPersonalAsset()
  const update = useUpdatePersonalAsset()
  const isPending = add.isPending || update.isPending

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      category: 'outros',
      purchase_value: 0,
      current_value: null,
      notes: '',
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        name: asset?.name ?? '',
        category: asset?.category ?? 'outros',
        purchase_value: asset?.purchase_value ?? 0,
        current_value: asset?.current_value ?? null,
        notes: asset?.notes ?? '',
      })
    }
  }, [open, reset, asset])

  function onSubmit(data: FormValues) {
    const payload = {
      name: data.name,
      category: data.category,
      purchase_value: data.purchase_value,
      current_value: data.current_value && data.current_value > 0 ? data.current_value : null,
      notes: data.notes || null,
    }
    if (isEditing) {
      update.mutate({ id: asset.id, data: payload }, { onSuccess: () => onOpenChange(false) })
    } else {
      add.mutate(payload, { onSuccess: () => onOpenChange(false) })
    }
  }

  const firstError =
    errors.name?.message ?? errors.purchase_value?.message ?? errors.current_value?.message

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? 'Editar bem' : 'Cadastrar bem'}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <FieldGroup footer={firstError}>
          <Field label="Nome">
            <Input placeholder="iPhone 15 Pro" {...register('name')} />
          </Field>

          <Controller
            name="category"
            control={control}
            render={({ field }) => (
              <Field label="Categoria">
                <Select value={field.value} onChange={field.onChange}>
                  {PERSONAL_ASSET_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          />

          <Controller
            name="purchase_value"
            control={control}
            render={({ field }) => (
              <Field label="Valor de compra">
                <CurrencyInput
                  value={field.value}
                  onChange={field.onChange}
                  hasError={!!errors.purchase_value}
                />
              </Field>
            )}
          />
        </FieldGroup>

        <FieldGroup footer="Se informado, é este o valor que entra no patrimônio.">
          <Controller
            name="current_value"
            control={control}
            render={({ field }) => (
              <Field label="Valor atual estimado">
                <CurrencyInput
                  value={field.value ?? 0}
                  onChange={(v) => field.onChange(v > 0 ? v : null)}
                  hasError={!!errors.current_value}
                />
              </Field>
            )}
          />
        </FieldGroup>

        <FieldGroup label="Observações">
          <Field stacked>
            <Input bare={false} placeholder="Notas" {...register('notes')} />
          </Field>
        </FieldGroup>

        <SheetActions
          confirmLabel={isEditing ? 'Salvar' : 'Cadastrar'}
          loading={isPending}
          cancelLabel={null}
        />
      </form>
    </Sheet>
  )
}
