import { useState } from 'react'
import { clsx } from 'clsx'
import type { AllocationTarget } from '@/domain'
import { ASSET_CATEGORIES } from '@/lib/assetUtils'
import { useSaveAllocationTargets } from '@/hooks/useAllocationTargets'
import { Sheet, SheetActions } from '@/components/ui/Sheet'
import { Field, FieldGroup, Input } from '@/components/ui/Form'

function seedValues(targets: AllocationTarget[]): Record<string, string> {
  return Object.fromEntries(
    ASSET_CATEGORIES.map((c) => {
      const t = targets.find((t) => t.category === c.key)
      return [c.key, t ? String(t.target_pct) : '0']
    })
  )
}

/**
 * Where the target allocation is set. Lives apart from the chart that reads it
 * because the two change for different reasons — the chart is a view, this is
 * the only write path for `allocation_targets`.
 */
export function AllocationTargetsDialog({
  open,
  onOpenChange,
  targets,
  isLoading,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  targets: AllocationTarget[]
  isLoading: boolean
}) {
  const save = useSaveAllocationTargets()
  const [values, setValues] = useState<Record<string, string>>(() => seedValues(targets))

  const sum = ASSET_CATEGORIES.reduce((s, c) => s + (parseFloat(values[c.key]) || 0), 0)
  const isValid = Math.abs(sum - 100) < 0.01

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!isValid) return
    const parsed = ASSET_CATEGORIES.map((c) => ({
      category: c.key,
      target_pct: parseFloat(values[c.key]) || 0,
    }))
    save.mutate(parsed, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Metas de alocação"
      description="A soma precisa fechar em 100%."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FieldGroup>
          {ASSET_CATEGORIES.map((c) => (
            <Field
              key={c.key}
              label={
                <span className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                  {c.label}
                </span>
              }
            >
              <span className="flex items-baseline justify-end gap-1">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={values[c.key]}
                  onChange={(e) => setValues((v) => ({ ...v, [c.key]: e.target.value }))}
                  className="w-16"
                />
                <span className="text-base text-label-3">%</span>
              </span>
            </Field>
          ))}
        </FieldGroup>

        {/* The running total, which is also the validation. It reads as a
            quiet summary line until it is wrong, and only then takes colour. */}
        <div
          className={clsx(
            'flex flex-col gap-0.5 rounded-xl px-3.5 py-2.5 text-base',
            isValid ? 'bg-success/12 text-success' : 'bg-warning/16 text-warning'
          )}
        >
          <div className="flex items-center justify-between font-medium">
            <span>Total</span>
            <span className="tabular">{sum.toFixed(1)}%</span>
          </div>
          {!isValid && (
            <span className="text-sm">
              {sum > 100
                ? `${(sum - 100).toFixed(1)}% a mais do que cabe.`
                : `Faltam ${(100 - sum).toFixed(1)}%.`}
            </span>
          )}
        </div>

        <SheetActions
          confirmLabel="Salvar metas"
          loading={save.isPending}
          disabled={isLoading || !isValid}
          cancelLabel={null}
        />
      </form>
    </Sheet>
  )
}
