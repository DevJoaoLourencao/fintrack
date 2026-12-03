import { useState } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import * as Dialog from '@radix-ui/react-dialog'
import { Cross2Icon, GearIcon } from '@radix-ui/react-icons'
import type { AllocationTarget } from '@/domain'
import { ASSET_CATEGORIES } from '@/lib/assetUtils'
import { useAllocationTargetsQuery, useSaveAllocationTargets } from '@/hooks/useAllocationTargets'

interface ChartEntry {
  name: string
  value: number
  color: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const entry = payload[0].payload as ChartEntry
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 shadow-lg">
      <div className="flex items-center gap-2 mb-1">
        <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: entry.color }} />
        <span className="text-xs font-semibold text-foreground">{entry.name}</span>
      </div>
      <p className="text-xs text-muted-foreground">{entry.value.toFixed(1)}% da meta</p>
    </div>
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomLabel({ cx, cy, midAngle, innerRadius, outerRadius, payload }: any) {
  const pct = (payload as ChartEntry).value
  if (pct < 4) return null
  const RADIAN = Math.PI / 180
  const r = Number(innerRadius) + (Number(outerRadius) - Number(innerRadius)) * 0.5
  const x = Number(cx) + r * Math.cos(-Number(midAngle) * RADIAN)
  const y = Number(cy) + r * Math.sin(-Number(midAngle) * RADIAN)
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={600}>
      {`${pct.toFixed(0)}%`}
    </text>
  )
}

function seedValues(targets: AllocationTarget[]): Record<string, string> {
  return Object.fromEntries(
    ASSET_CATEGORIES.map((c) => {
      const t = targets.find((t) => t.category === c.key)
      return [c.key, t ? String(t.target_pct) : '0']
    })
  )
}

// Signature of the loaded targets. Used as the dialog's `key` so its inputs are
// re-seeded whenever the saved targets change — including when the query
// resolves while the dialog is already open.
function targetsSignature(targets: AllocationTarget[], isLoading: boolean): string {
  if (isLoading) return 'loading'
  return `targets:${targets
    .map((t) => `${t.category}=${t.target_pct}`)
    .sort()
    .join(',')}`
}

function ConfigDialog({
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

  // Seeded at mount; the parent mounts this only once the dialog is open and
  // remounts it when the targets change, so the inputs never start at 0%.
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
          <div className="flex items-center justify-between mb-5">
            <Dialog.Title className="text-base font-semibold text-foreground">Metas de Alocação</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="rounded-md p-1 text-muted-foreground hover:text-foreground">
                <Cross2Icon className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <p className="text-xs text-muted-foreground mb-4">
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

          <div className={`mt-4 flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm font-medium ${
            isValid ? 'bg-green-500/10 text-green-600 dark:text-green-400' : 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400'
          }`}>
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

          <div className="mt-5 flex gap-2 justify-end">
            <Dialog.Close asChild>
              <button type="button" className="rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:bg-muted">
                Cancelar
              </button>
            </Dialog.Close>
            <button
              type="button"
              onClick={handleSave}
              disabled={save.isPending || isLoading || !isValid}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {save.isPending ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function AllocationTargetChart() {
  const { data: targets = [], isLoading } = useAllocationTargetsQuery()
  const [configOpen, setConfigOpen] = useState(false)

  const data = ASSET_CATEGORIES
    .map((c) => {
      const t = targets.find((t) => t.category === c.key)
      return { name: c.label, value: t?.target_pct ?? 0, color: c.color }
    })
    .filter((d) => d.value > 0)

  return (
    <>
      <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-card-md">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-medium text-foreground">Meta de Alocação</p>
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <GearIcon className="h-3.5 w-3.5" />
            Configurar
          </button>
        </div>

        {isLoading && <div className="h-[240px] animate-pulse rounded-xl bg-muted" />}

        {!isLoading && data.length === 0 && (
          <div className="flex h-[240px] flex-col items-center justify-center gap-2 text-center">
            <p className="text-sm text-muted-foreground">Nenhuma meta configurada.</p>
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="text-xs text-primary hover:underline"
            >
              Configurar metas →
            </button>
          </div>
        )}

        {!isLoading && data.length > 0 && (
          <>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="45%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={2}
                  dataKey="value"
                  labelLine={false}
                  label={(props) => <CustomLabel {...props} />}
                >
                  {data.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={(props) => <CustomTooltip {...props} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
              {data.map((entry) => (
                <div key={entry.name} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: entry.color }} />
                  <span className="text-xs text-muted-foreground">{entry.name}</span>
                  <span className="text-xs font-semibold tabular-nums text-foreground">{entry.value.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {configOpen && (
        <ConfigDialog
          key={targetsSignature(targets, isLoading)}
          open
          onOpenChange={setConfigOpen}
          targets={targets}
          isLoading={isLoading}
        />
      )}
    </>
  )
}
