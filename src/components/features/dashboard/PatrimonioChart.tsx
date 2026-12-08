import { useMemo } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { useInvestmentAssetsQuery } from '@/hooks/useInvestments'
import { useAssetValuation } from '@/hooks/useAssetValuation'
import { useVehiclesQuery } from '@/hooks/useVehicles'
import { usePersonalAssetsQuery } from '@/hooks/usePersonalAssets'
import type { AssetCategory } from '@/domain'
import { ASSET_CATEGORIES } from '@/lib/assetUtils'
import { formatCurrency } from '@/lib/dateUtils'
import { useNavStore } from '@/stores/navStore'
import { HIDDEN_VALUE } from '@/lib/money'

const SLICES: { key: string; label: string; color: string }[] = [
  ...ASSET_CATEGORIES.map((c) => ({ key: c.key as string, label: c.label, color: c.color })),
  { key: 'veiculos', label: 'Veículos',      color: '#3b82f6' },
  { key: 'bens',     label: 'Bens Pessoais', color: '#ec4899' },
]

const ZERO_BY_CATEGORY = Object.fromEntries(
  ASSET_CATEGORIES.map((c) => [c.key, 0])
) as Record<AssetCategory, number>


interface TooltipProps {
  active?: boolean
  payload?: { name: string; value: number; payload: { color: string } }[]
  hideValues: boolean
}

function CustomTooltip({ active, payload, hideValues }: TooltipProps) {
  if (!active || !payload?.length) return null
  const { name, value, payload: { color } } = payload[0]
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-lg">
      <div className="flex items-center gap-1.5 mb-0.5">
        <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
        <span className="font-medium text-foreground">{name}</span>
      </div>
      <span className="tabular-nums text-muted-foreground">
        {hideValues ? HIDDEN_VALUE : formatCurrency(value)}
      </span>
    </div>
  )
}

export function PatrimonioChart({ hideValues }: { hideValues: boolean }) {
  const { isVisible } = useNavStore()
  const showInv  = isVisible('investimentos')
  const showMot  = isVisible('motos')
  const showBens = isVisible('bens')

  const { data: assets = [], isLoading: l1 } = useInvestmentAssetsQuery()
  const { data: vehicles = [], isLoading: l2 } = useVehiclesQuery()
  const { data: personalAssets = [], isLoading: l3 } = usePersonalAssetsQuery()
  const { byCategory, incomplete } = useAssetValuation(assets)

  const isLoading = l1 || l2 || l3
  const isPartial = showInv && incomplete

  const { slices, total } = useMemo(() => {
    const inv = showInv ? byCategory : ZERO_BY_CATEGORY

    const veiculos = showMot
      ? vehicles.filter((v) => v.status === 'active').reduce((s, v) => s + v.purchase_price, 0)
      : 0

    const bens = showBens
      ? personalAssets.reduce((s, a) => s + (a.current_value ?? a.purchase_value), 0)
      : 0

    const values: Record<string, number> = { ...inv, veiculos, bens }

    const sum = Object.values(values).reduce((s, v) => s + v, 0)

    const slices = SLICES
      .map((s) => ({ ...s, value: values[s.key] }))
      .filter((s) => s.value > 0)

    return { slices, total: sum }
  }, [byCategory, vehicles, personalAssets, showInv, showMot, showBens])

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border/50 bg-card shadow-card-md p-4 h-[280px] animate-pulse" />
    )
  }

  if (slices.length === 0) {
    return (
      <div className="rounded-2xl border border-border/50 bg-card shadow-card-md p-4 flex flex-col h-[280px]">
        <p className="text-sm font-medium text-foreground mb-3">Distribuição do Patrimônio</p>
        <div className="flex flex-1 items-center justify-center">
          <p className="text-sm text-muted-foreground">Nenhum patrimônio cadastrado.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-border/50 bg-card shadow-card-md p-4">
      <p className="text-sm font-medium text-foreground mb-3">Distribuição do Patrimônio</p>
      <div className="flex items-center gap-4">
        {/* Pie */}
        <div style={{ width: 160, height: 160, flexShrink: 0 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={46}
                outerRadius={72}
                paddingAngle={2}
                strokeWidth={0}
              >
                {slices.map((s) => (
                  <Cell key={s.key} fill={s.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip hideValues={hideValues} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex-1 space-y-1.5 min-w-0">
          {slices.map((s) => {
            const pct = total > 0 ? (s.value / total) * 100 : 0
            return (
              <div key={s.key} className="flex items-center gap-1.5 min-w-0">
                <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="truncate text-xs text-muted-foreground">{s.label}</span>
                <span className="ml-auto flex-shrink-0 tabular-nums text-xs font-medium text-foreground">
                  {hideValues ? HIDDEN_VALUE : `${pct.toFixed(0)}%`}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Total */}
      <div className="mt-3 border-t border-border pt-3 flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Total patrimônio</span>
        <div className="text-right">
          <span className="text-sm font-bold tabular-nums text-foreground">
            {hideValues ? HIDDEN_VALUE : formatCurrency(total)}
          </span>
          {isPartial && (
            <p className="text-[11px] leading-tight text-yellow-600 dark:text-yellow-400">
              conversão USD indisponível — total parcial
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
