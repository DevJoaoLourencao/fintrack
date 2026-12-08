import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Cross2Icon } from '@radix-ui/react-icons'
import type { AllocationTarget } from '@/domain'
import { ASSET_CATEGORIES } from '@/lib/assetUtils'
import { useSaveAllocationTargets } from '@/hooks/useAllocationTargets'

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

  function handleSave() {
    if (!isValid) return
    const parsed = ASSET_CATEGORIES.map((c) => ({
      category: c.key,
      target_pct: parseFloat(values[c.key]) || 0,
    }))
    save.mutate(parsed, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl focus:outline-none">
          <div className="mb-5 flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold text-foreground">Metas de alocação</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="rounded-md p-1 text-muted-foreground hover:text-foreground">
                <Cross2Icon className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <p className="mb-4 text-xs text-muted-foreground">
            Defina o percentual alvo para cada categoria. A soma deve ser 100%.
          </p>

          <div className="space-y-3">
            {ASSET_CATEGORIES.map((c) => (
              <div key={c.key} className="flex items-center gap-3">
                <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="flex-1 text-sm text-foreground">{c.label}</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={values[c.key]}
                    onChange={(e) => setValues((v) => ({ ...v, [c.key]: e.target.value }))}
                    className="w-16 rounded-md border border-border bg-background px-2 py-1 text-right text-sm tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
              </div>
            ))}
          </div>

          <div
            className={`mt-4 flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm font-medium ${
              isValid
                ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                : 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <span>Total</span>
              <span className="tabular-nums">{sum.toFixed(1)}%</span>
            </div>
            {!isValid && (
              <span className="text-xs font-normal">
                A soma precisa ser exatamente 100% para salvar
                {sum > 100 ? ` (${(sum - 100).toFixed(1)}% a mais).` : ` (faltam ${(100 - sum).toFixed(1)}%).`}
              </span>
            )}
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close asChild>
              <button type="button" className="rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:bg-muted">
                Cancelar
              </button>
            </Dialog.Close>
            <button
              type="button"
              onClick={handleSave}
              disabled={save.isPending || isLoading || !isValid}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {save.isPending ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
