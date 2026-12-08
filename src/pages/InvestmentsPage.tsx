import { AllocationGapChart } from "@/components/features/investments/AllocationGapChart";
import { AssetList } from "@/components/features/investments/AssetList";
import { InvestmentDialog } from "@/components/features/investments/InvestmentDialog";
import { PortfolioEvolutionChart } from "@/components/features/investments/PortfolioEvolutionChart";
import { PortfolioNotes } from "@/components/features/investments/PortfolioNotes";
import { SnapshotList } from "@/components/features/investments/SnapshotList";
import type { AssetCategory } from "@/domain";
import { useAssetValuation } from "@/hooks/useAssetValuation";
import { useBrapiFundamentals } from "@/hooks/useBrapiFundamentals";
import type { BrapiFundamentals } from "@/services/brapi";
import { useExchangeRate } from "@/hooks/useExchangeRate";
import {
  useInvestmentAssetsQuery,
  useInvestmentSnapshotsQuery,
} from "@/hooks/useInvestments";
import { formatCurrency } from "@/lib/dateUtils";
import { useHideValuesStore } from "@/stores/hideValuesStore";
import { PlusIcon, UpdateIcon } from "@radix-ui/react-icons";
import { useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import { useMemo, useState } from "react";
import { maskMoney } from '@/lib/money'


const PARTIAL_WARNING = "conversão USD indisponível — total parcial";


export function InvestmentsPage() {
  const [addOpen, setAddOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { hideValues } = useHideValuesStore();
  const queryClient = useQueryClient();
  const { data: snapshots = [], isLoading: snapshotsLoading } =
    useInvestmentSnapshotsQuery();
  const { data: assets = [], isLoading: assetsLoading } =
    useInvestmentAssetsQuery();
  const {
    isFetching: rateFetching,
    refetch: refetchRate,
  } = useExchangeRate();
  const {
    total,
    byCategory,
    incomplete,
    usdRate,
    rateLoading,
    rateError,
  } = useAssetValuation(assets);


  const fundamentalsTickers = assets
    .filter((a) => (["acoes", "fiis"] as AssetCategory[]).includes(a.category))
    .map((a) => a.name.toUpperCase().trim());

  const { data: fundamentalsData = [] } = useBrapiFundamentals(fundamentalsTickers);

  const fundamentalsMap = useMemo(
    () => new Map<string, BrapiFundamentals>(
      fundamentalsData.map((f) => [f.symbol.toUpperCase(), f])
    ),
    [fundamentalsData],
  );

  async function handleRefreshAll() {
    setRefreshing(true);
    await Promise.all([
      refetchRate(),
      queryClient.invalidateQueries({ queryKey: ["brapi_quotes"] }),
      queryClient.invalidateQueries({ queryKey: ["brapi_crypto_quotes"] }),
    ]);
    setRefreshing(false);
  }

  const isLoading =
    snapshotsLoading || assetsLoading || rateLoading || refreshing;


  return (
    <div className="flex flex-col gap-6">
      {/* What the portfolio is worth, and the two things you do to it. The
          number is kept quiet on purpose: the allocation gap below is what
          this screen is actually for. */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-xs text-muted-foreground">Patrimônio investido</p>
          {isLoading ? (
            <div className="mt-1.5 h-8 w-48 animate-pulse rounded bg-muted" />
          ) : (
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-foreground">
              {maskMoney(total, hideValues)}
            </p>
          )}
          {incomplete && !isLoading && (
            <p className="mt-0.5 text-[11px] text-yellow-600 dark:text-yellow-400">
              {PARTIAL_WARNING}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
            <span>🇺🇸</span>
            <span>Dólar:</span>
            {rateLoading || rateFetching ? (
              <span className="inline-block h-4 w-14 animate-pulse rounded bg-muted" />
            ) : rateError ? (
              <span className="text-red-500">Erro</span>
            ) : usdRate ? (
              <span className="font-semibold tabular-nums text-foreground">
                {formatCurrency(usdRate)}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={refreshing}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
          >
            <UpdateIcon
              className={clsx("h-3.5 w-3.5", refreshing && "animate-spin")}
            />
            {refreshing ? "Atualizando…" : "Atualizar"}
          </button>
        </div>
      </div>

      {!isLoading && total > 0 && (
        <AllocationGapChart byCategory={byCategory} total={total} />
      )}

      {/* Asset list */}
      <AssetList
        assets={assets}
        isLoading={assetsLoading}
        hideValues={hideValues}
        refreshing={refreshing}
        fundamentalsMap={fundamentalsMap}
      />

      {/* Observations */}
      <PortfolioNotes />

      {/* Portfolio evolution chart — only if ≥2 snapshots */}
      {!snapshotsLoading && snapshots.length >= 2 && (
        <PortfolioEvolutionChart snapshots={snapshots} />
      )}

      {/* Snapshot section */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span />
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <PlusIcon className="h-4 w-4" />
            Registrar
          </button>
        </div>
        <SnapshotList snapshots={snapshots} isLoading={snapshotsLoading} />
      </div>

      <InvestmentDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        currentAssets={assets}
      />
    </div>
  );
}
