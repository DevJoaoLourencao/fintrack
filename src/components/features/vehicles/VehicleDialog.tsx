import { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Vehicle } from '@/domain'
import { Sheet, SheetActions } from '@/components/ui/Sheet'
import { Field, FieldGroup, Input } from '@/components/ui/Form'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { useAddVehicle, useUpdateVehicle } from '@/hooks/useVehicles'
import { todayISO } from '@/lib/dateUtils'

const schema = z.object({
  name: z.string().min(1, 'Descrição obrigatória'),
  category: z.enum(['moto', 'carro']),
  purchase_price: z.number({ error: 'Informe o valor' }).positive('Valor deve ser maior que zero'),
  purchase_date: z.string().optional(),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  vehicle?: Vehicle
}

export function VehicleDialog({ open, onOpenChange, vehicle }: Props) {
  const isEditing = !!vehicle
  const addVehicle = useAddVehicle()
  const updateVehicle = useUpdateVehicle()
  const isPending = addVehicle.isPending || updateVehicle.isPending

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', category: 'moto', purchase_price: 0, purchase_date: '', notes: '' },
  })

  useEffect(() => {
    if (open) {
      reset({
        name: vehicle?.name ?? '',
        category: vehicle?.category ?? 'moto',
        purchase_price: vehicle?.purchase_price ?? 0,
        purchase_date: vehicle?.purchase_date ?? todayISO(),
        notes: vehicle?.notes ?? '',
      })
    }
  }, [open, reset, vehicle])

  function onSubmit(data: FormValues) {
    const payload = {
      name: data.name,
      category: data.category,
      purchase_price: data.purchase_price,
      purchase_date: data.purchase_date || null,
      notes: data.notes || null,
    }

    if (isEditing) {
      updateVehicle.mutate(
        { id: vehicle.id, data: payload },
        { onSuccess: () => onOpenChange(false) }
      )
    } else {
      addVehicle.mutate({ ...payload, status: 'active' }, { onSuccess: () => onOpenChange(false) })
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? 'Editar veículo' : 'Adicionar ao estoque'}
      size="sm"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <Controller
          name="category"
          control={control}
          render={({ field }) => (
            <SegmentedControl
              aria-label="Tipo de veículo"
              value={field.value}
              onChange={field.onChange}
              segments={[
                { value: 'moto', label: 'Moto' },
                { value: 'carro', label: 'Carro' },
              ]}
            />
          )}
        />

        <FieldGroup footer={errors.name?.message ?? errors.purchase_price?.message}>
          <Field label="Descrição">
            <Input placeholder="Twister 2008" {...register('name')} />
          </Field>
          <Controller
            name="purchase_price"
            control={control}
            render={({ field }) => (
              <Field label="Valor pago">
                <CurrencyInput
                  value={field.value}
                  onChange={field.onChange}
                  hasError={!!errors.purchase_price}
                />
              </Field>
            )}
          />
          <Field label="Data da compra">
            <Input type="date" {...register('purchase_date')} />
          </Field>
        </FieldGroup>

        <FieldGroup label="Observações">
          <Field stacked>
            <Input bare={false} placeholder="Notas sobre o veículo" {...register('notes')} />
          </Field>
        </FieldGroup>

        <SheetActions
          confirmLabel={isEditing ? 'Salvar' : 'Adicionar'}
          loading={isPending}
          cancelLabel={null}
        />
      </form>
    </Sheet>
  )
}
