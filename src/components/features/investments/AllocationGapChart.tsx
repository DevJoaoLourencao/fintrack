import { useState } from 'react'
import { clsx } from 'clsx'
import { GearIcon } from '@radix-ui/react-icons'
import type { AllocationTarget, AssetCategory } from '@/domain'
import { ASSET_CATEGORIES } from '@/lib/assetUtils'
import { useAllocationTargetsQuery } from '@/hooks/useAllocationTargets'
import { useMoney } from '@/hooks/useMoney'
import { AllocationTargetsDialog } from './AllocationTargetsDialog'

interface Props {
  byCategory: Record<AssetCategory, number>
  total: number
}

/**
 * Signature of the loaded targets, used as the dialog's `key`: its inputs are
 * seeded at mount, so they have to be re-seeded whenever the saved targets
 * change — including when the query resolves while the dialog is already open.
 */
function targetsSignature(targets: AllocationTarget[], isLoading: boolean): string {
  if (isLoading) return 'loading'
  return `targets:${targets.map((t) => `${t.category}=${t.target_pct}`).sort().join(',')}`
}

/** pt-BR decimal comma, to match the currency formatting everywhere else. */
function pct(n: number, digits = 1): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** How far from target a category has to be before it is worth acting on. */
const MATERIAL_GAP = 1

/**
 * Where the money is against where it should be.
 *
 * This replaced two donuts sitting side by side — current allocation and
 * target. Reading a gap off two pie charts is close to impossible: you can see
 * that two wedges differ, never by how much, and never which way to correct.
 * That comparison is the whole job of this screen, so it gets one chart where
 * the gap is the thing drawn, not an inference.
 *
 * Rows are ordered by how far off target they are, largest first, because that
 * is the order the next contribution should be decided in.
 *
 * Deliberately not green/red: on this screen those already mean gain and loss,
 * and being above target is not a loss. The filled bar carries the category's
 * own colour and the target is a plain tick, so over and under read as
 * direction rather than as good and bad.
 */
export function AllocationGapChart({ byCategory, total }: Props) {
  const { data: targets = [], isLoading } = useAllocationTargetsQuery()
  const [configOpen, setConfigOpen] = useState(false)
  const money = useMoney()

  const rows = ASSET_CATEGORIES.map((c) => {
    const value = byCategory[c.key] ?? 0
    const actual = total > 0 ? (value / total) * 100 : 0
    const target = targets.find((t) => t.category === c.key)?.target_pct ?? 0
    return { ...c, value, actual, target, gap: actual - target }
  })
    .filter((r) => r.value > 0 || r.target > 0)
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))

  const hasTargets = targets.some((t) => t.target_pct > 0)
  // The bars share one scale so their lengths stay comparable across rows.
  const scaleMax = Math.max(...rows.map((r) => Math.max(r.actual, r.target)), 1)

  return (
    <>
      <section className="rounded-2xl border border-border/50 bg-card p-5 shadow-card-md">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Distância da meta</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {hasTargets
                ? 'Ordenado pelo maior desvio — o topo é onde o próximo aporte pesa mais.'
                : 'Defina as metas para ver o quanto cada categoria está fora delas.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <GearIcon className="h-3.5 w-3.5" />
            {hasTargets ? 'Ajustar metas' : 'Definir metas'}
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-7 animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : (
          <div className="space-y-1">
            {rows.map((r) => {
              const actualW = (r.actual / scaleMax) * 100
              const targetW = (r.target / scaleMax) * 100
              const material = hasTargets && Math.abs(r.gap) >= MATERIAL_GAP
              return (
                <div
                  key={r.key}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-1.5 py-1.5 sm:grid-cols-[13rem_minmax(0,26rem)_7.5rem_4rem_1fr] sm:[&>*]:row-start-1"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 flex-shrink-0 rounded-full"
                      style={{ backgroundColor: r.color }}
                    />
                    <span className="truncate text-sm text-foreground">{r.label}</span>
                  </div>

                  {/* The bar, with the target as a tick across it. */}
                  <div className="relative order-last col-span-3 h-5 sm:order-none sm:col-span-1 sm:col-start-2">
                    <div className="absolute inset-y-1.5 left-0 right-0 rounded-full bg-muted/50" />
                    <div
                      className="absolute inset-y-1.5 left-0 rounded-full transition-[width] duration-500"
                      style={{ width: `${actualW}%`, backgroundColor: r.color }}
                    />
                    {r.target > 0 && (
                      <div
                        className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_1.5px_hsl(var(--card))]"
                        style={{ left: `${targetW}%` }}
                        aria-hidden
                      />
                    )}
                  </div>

                  <div className="text-right text-xs tabular-nums text-muted-foreground sm:col-start-3">
                    <span className="font-semibold text-foreground">{pct(r.actual)}%</span>
                    {r.target > 0 && <span className="ml-1.5">meta {pct(r.target, 0)}%</span>}
                  </div>

                  <div className="text-right text-xs tabular-nums sm:col-start-4">
                    {hasTargets && r.target > 0 && (
                      <span className={clsx(material ? 'font-semibold text-foreground' : 'text-muted-foreground/60')}>
                        {r.gap >= 0 ? '+' : '−'}
                        {pct(Math.abs(r.gap))}
                      </span>
                    )}
                  </div>

                  {/* The figure behind the percentage. It lived in a row of
                      summary cards that said the same thing with more space. */}
                  <div className="hidden text-right text-xs tabular-nums text-muted-foreground sm:col-start-5 sm:block">
                    {money(r.value)}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {configOpen && (
        <AllocationTargetsDialog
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
