import { useState } from 'react'
import type { Category } from '@/domain'
import { useCreateCategory, useUpdateCategory } from '@/hooks/useCategories'
import { Sheet, SheetActions } from '@/components/ui/Sheet'
import { Field, FieldGroup, Input } from '@/components/ui/Form'
import { ColorPicker } from '../ColorPicker'
import { IconPicker } from '../IconPicker'

interface CategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category?: Category
}

const empty = { name: '', color: '#22C55E', icon: 'StarIcon' }

// Inside the portal, so each open mounts fresh from `category` — no reset
// effect, and no stale seed if the data arrives late.
function CategoryForm({ category, onDone }: { category?: Category; onDone: () => void }) {
  const [form, setForm] = useState(() =>
    category ? { name: category.name, color: category.color, icon: category.icon } : empty
  )

  const create = useCreateCategory()
  const update = useUpdateCategory()
  const isEdit = !!category
  const loading = create.isPending || update.isPending

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (isEdit) {
      update.mutate({ id: category.id, data: form }, { onSuccess: onDone })
    } else {
      create.mutate(form, { onSuccess: onDone })
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <FieldGroup>
        <Field label="Nome">
          <Input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Mercado"
            required
          />
        </Field>
        <Field label="Cor" stacked>
          <ColorPicker value={form.color} onChange={(color) => setForm((f) => ({ ...f, color }))} />
        </Field>
      </FieldGroup>

      <FieldGroup label="Ícone">
        <div className="p-3">
          <IconPicker value={form.icon} onChange={(icon) => setForm((f) => ({ ...f, icon }))} />
        </div>
      </FieldGroup>

      <SheetActions
        confirmLabel={isEdit ? 'Salvar' : 'Criar categoria'}
        loading={loading}
        cancelLabel={null}
      />
    </form>
  )
}

export function CategoryDialog({ open, onOpenChange, category }: CategoryDialogProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={category ? 'Editar categoria' : 'Nova categoria'}
    >
      <CategoryForm category={category} onDone={() => onOpenChange(false)} />
    </Sheet>
  )
}
