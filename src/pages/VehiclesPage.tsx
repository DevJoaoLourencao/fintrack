import { useMemo, useState } from 'react'
import { useVehiclesQuery, useVehicleSalesQuery } from '@/hooks/useVehicles'
import { VehicleInventoryTab } from '@/components/features/vehicles/VehicleInventoryTab'
import { VehicleReceivablesTab } from '@/components/features/vehicles/VehicleReceivablesTab'
import { VehicleHistoryTab } from '@/components/features/vehicles/VehicleHistoryTab'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { formatCurrency } from '@/lib/dateUtils'
import { sumSalesProfit, sumSalesRemaining } from '@/lib/vehicleUtils'
import { HIDDEN_VALUE, maskMoney } from '@/lib/money'
import { Stat, StatRow } from '@/components/ui/Stat'
import { Page } from '@/components/ui/Page'
import { SegmentedControl } from '@/components/ui/SegmentedControl'

type Tab = 'estoque' | 'receber' | 'historico'

export function VehiclesPage() {
  const { hideValues } = useHideValuesStore()
  const { data: vehicles = [], isLoading: loadingVehicles } = useVehiclesQuery()
  const { data: sales = [], isLoading: loadingSales } = useVehicleSalesQuery()
  const [tab, setTab] = useState<Tab>('estoque')

  const activeVehicles = useMemo(() => vehicles.filter((v) => v.status === 'active'), [vehicles])
  const receivableSales = useMemo(() => sales.filter((s) => !s.completed), [sales])
  const completedSales = useMemo(() => sales.filter((s) => s.completed), [sales])

  const totalInvested = activeVehicles.reduce((sum, v) => sum + v.purchase_price, 0)
  const totalReceivable = sumSalesRemaining(receivableSales)
  const totalProfit = sumSalesProfit(completedSales)

  return (
    <Page title="Loja de Veículos">
      <StatRow columns={3}>
        <Stat
          label="Em estoque"
          value={maskMoney(totalInvested, hideValues)}
          sub={`${activeVehicles.length} ${activeVehicles.length === 1 ? 'veículo' : 'veículos'}`}
        />
        <Stat
          label="A receber"
          value={maskMoney(totalReceivable, hideValues)}
          sub={`${receivableSales.length} ${receivableSales.length === 1 ? 'venda pendente' : 'vendas pendentes'}`}
        />
        <Stat
          label="Lucro realizado"
          value={hideValues ? HIDDEN_VALUE : (totalProfit >= 0 ? '+' : '') + formatCurrency(totalProfit)}
          sub={`${completedSales.length} vendas concluídas`}
          tone={completedSales.length > 0 ? (totalProfit >= 0 ? 'green' : 'red') : undefined}
        />
      </StatRow>

      <div className="flex flex-col gap-4">
        <SegmentedControl
          aria-label="Seção da loja"
          value={tab}
          onChange={setTab}
          className="sm:max-w-md"
          segments={[
            { value: 'estoque', label: 'Estoque', badge: activeVehicles.length || undefined },
            { value: 'receber', label: 'A receber', badge: receivableSales.length || undefined },
            { value: 'historico', label: 'Histórico' },
          ]}
        />

        {tab === 'estoque' && (
          <VehicleInventoryTab vehicles={activeVehicles} isLoading={loadingVehicles} />
        )}
        {tab === 'receber' && (
          <VehicleReceivablesTab sales={receivableSales} isLoading={loadingSales} />
        )}
        {tab === 'historico' && (
          <VehicleHistoryTab sales={completedSales} isLoading={loadingSales} />
        )}
      </div>
    </Page>
  )
}
