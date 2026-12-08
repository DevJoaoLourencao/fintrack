import { AllocationGapChart } from '@/components/features/investments/AllocationGapChart'
import { AssetList } from '@/components/features/investments/AssetList'
import { InvestmentDialog } from '@/components/features/investments/InvestmentDialog'
import { PortfolioEvolutionChart } from '@/components/features/investments/PortfolioEvolutionChart'
import { PortfolioNotes } from '@/components/features/investments/PortfolioNotes'
import { SnapshotList } from '@/components/features/investments/SnapshotList'
import type { AssetCategory } from '@/domain'
import { useAssetValuation } from '@/hooks/useAssetValuation'
import { useBrapiFundamentals } from '@/hooks/useBrapiFundamentals'
import type { BrapiFundamentals } from '@/services/brapi'
import { useExchangeRate } from '@/hooks/useExchangeRate'
import {
  useInvestmentAssetsQuery,
  useInvestmentSnapshotsQuery,
} from '@/hooks/useInvestments'
import { formatCurrency } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { PlusIcon, UpdateIcon } from '@radix-ui/react-icons'
import { useQueryClient } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { maskMoney } from '@/lib/money'
import { Page } from '@/components/ui/Page'
import { Section } from '@/components/ui/Card'
import { HeroStat } from '@/components/ui/Stat'
import { Button } from '@/components/ui/Button'

const PARTIAL_WARNING = 'conversão USD indisponível — total parcial'

export function InvestmentsPage() {
  const [addOpen, setAddOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const { hideValues } = useHideValuesStore()
  const queryClient = useQueryClient()
  const { data: snapshots = [], isLoading: snapshotsLoading } = useInvestmentSnapshotsQuery()
  const { data: assets = [], isLoading: assetsLoading } = useInvestmentAssetsQuery()
  const { isFetching: rateFetching, refetch: refetchRate } = useExchangeRate()
  const { total, byCategory, incomplete, usdRate, rateLoading, rateError } =
    useAssetValuation(assets)

  const fundamentalsTickers = assets
    .filter((a) => (['acoes', 'fiis'] as AssetCategory[]).includes(a.category))
    .map((a) => a.name.toUpperCase().trim())

  const { data: fundamentalsData = [] } = useBrapiFundamentals(fundamentalsTickers)

  const fundamentalsMap = useMemo(
    () =>
      new Map<string, BrapiFundamentals>(
        fundamentalsData.map((f) => [f.symbol.toUpperCase(), f])
      ),
    [fundamentalsData]
  )

  async function handleRefreshAll() {
    setRefreshing(true)
    await Promise.all([
      refetchRate(),
      queryClient.invalidateQueries({ queryKey: ['brapi_quotes'] }),
      queryClient.invalidateQueries({ queryKey: ['brapi_crypto_quotes'] }),
    ])
    setRefreshing(false)
  }

  const isLoading = snapshotsLoading || assetsLoading || rateLoading || refreshing

  return (
    <Page
      title="Investimentos"
      actions={
        <div className="flex items-center gap-2">
          {/* The quote the whole screen is converted at. It is status, not a
              control, so it reads as a label with a number — no box. */}
          <span className="flex items-center gap-1.5 text-sm text-label-2">
            <span aria-hidden>🇺🇸</span>
            Dólar
            {rateLoading || rateFetching ? (
              <span className="inline-block h-4 w-12 animate-pulse rounded bg-fill-2" />
            ) : rateError ? (
              <span className="text-danger">indisponível</span>
            ) : usdRate ? (
              <span className="tabular font-medium text-foreground">
                {formatCurrency(usdRate)}
              </span>
            ) : null}
          </span>
          <Button variant="plain" size="sm" onClick={handleRefreshAll} disabled={refreshing}>
            <UpdateIcon className={clsx('h-3.5 w-3.5', refreshing && 'animate-spin')} />
            {refreshing ? 'Atualizando…' : 'Atualizar'}
          </Button>
        </div>
      }
    >
      {/* What the portfolio is worth. The allocation gap below is what this
          screen is actually for, so the figure gets one line and no card. */}
      <HeroStat
        label="Patrimônio investido"
        value={maskMoney(total, hideValues)}
        loading={isLoading}
        sub={incomplete && !isLoading ? PARTIAL_WARNING : undefined}
      />

      {!isLoading && total > 0 && (
        <AllocationGapChart byCategory={byCategory} total={total} />
      )}

      <AssetList
        assets={assets}
        isLoading={assetsLoading}
        hideValues={hideValues}
        refreshing={refreshing}
        fundamentalsMap={fundamentalsMap}
      />

      <PortfolioNotes />

      {/* Only worth drawing once there are two points to join. */}
      {!snapshotsLoading && snapshots.length >= 2 && (
        <PortfolioEvolutionChart snapshots={snapshots} />
      )}

      <Section
        title="Registros"
        description="Fotografias da carteira ao longo do tempo."
        action={
          <Button size="sm" variant="tinted" onClick={() => setAddOpen(true)}>
            <PlusIcon className="h-3.5 w-3.5" />
            Registrar
          </Button>
        }
      >
        <SnapshotList snapshots={snapshots} isLoading={snapshotsLoading} />
      </Section>

      <InvestmentDialog open={addOpen} onOpenChange={setAddOpen} currentAssets={assets} />
    </Page>
  )
}
