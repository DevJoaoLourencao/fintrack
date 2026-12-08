import { useState } from 'react'
import type { Card } from '@/domain'
import { useCreateCard, useUpdateCard } from '@/hooks/useCards'
import { Sheet, SheetActions } from '@/components/ui/Sheet'
import { Field, FieldGroup, Input } from '@/components/ui/Form'
import { ColorPicker } from '../ColorPicker'

interface CardDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  card?: Card
}

const empty = { name: '', last_four: '', color: '#8B5CF6', closing_day: 1, due_day: 10 }

/**
 * Lives inside the sheet portal, which Radix unmounts on close, so the form
 * seeds itself from `card` on every open. The previous version kept this state
 * in the always-mounted parent and resynced it with an effect, which is the
 * pattern that silently showed stale values when the data arrived late.
 */
function CardForm({ card, onDone }: { card?: Card; onDone: () => void }) {
  const [form, setForm] = useState(() =>
    card
      ? {
          name: card.name,
          last_four: card.last_four,
          color: card.color,
          closing_day: card.closing_day,
          due_day: card.due_day,
        }
      : empty
  )

  const create = useCreateCard()
  const update = useUpdateCard()
  const isEdit = !!card
  const loading = create.isPending || update.isPending

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const data = {
      ...form,
      closing_day: Number(form.closing_day),
      due_day: Number(form.due_day),
    }
    if (isEdit) {
      update.mutate({ id: card.id, data }, { onSuccess: onDone })
    } else {
      create.mutate(data, { onSuccess: onDone })
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <FieldGroup>
        <Field label="Nome">
          <Input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Nubank"
            required
          />
        </Field>
        <Field label="Final">
          <Input
            value={form.last_four}
            onChange={(e) => setForm((f) => ({ ...f, last_four: e.target.value.slice(0, 4) }))}
            maxLength={4}
            inputMode="numeric"
            pattern="\d{4}"
            placeholder="1234"
            required
          />
        </Field>
      </FieldGroup>

      <FieldGroup
        label="Ciclo da fatura"
        footer={
          <>
            Compras feitas até o dia {form.closing_day} entram na fatura que vence dia{' '}
            {form.due_day} do mês seguinte. Depois do fechamento, vão para a fatura seguinte.
          </>
        }
      >
        <Field label="Fecha no dia">
          <Input
            type="number"
            min={1}
            max={31}
            value={form.closing_day}
            onChange={(e) => setForm((f) => ({ ...f, closing_day: Number(e.target.value) }))}
            required
          />
        </Field>
        <Field label="Vence no dia">
          <Input
            type="number"
            min={1}
            max={31}
            value={form.due_day}
            onChange={(e) => setForm((f) => ({ ...f, due_day: Number(e.target.value) }))}
            required
          />
        </Field>
      </FieldGroup>

      <FieldGroup>
        <Field label="Cor" stacked>
          <ColorPicker value={form.color} onChange={(color) => setForm((f) => ({ ...f, color }))} />
        </Field>
      </FieldGroup>

      <SheetActions
        confirmLabel={isEdit ? 'Salvar' : 'Criar cartão'}
        loading={loading}
        cancelLabel={null}
      />
    </form>
  )
}

export function CardDialog({ open, onOpenChange, card }: CardDialogProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={card ? 'Editar cartão' : 'Novo cartão'}>
      <CardForm card={card} onDone={() => onOpenChange(false)} />
    </Sheet>
  )
}
