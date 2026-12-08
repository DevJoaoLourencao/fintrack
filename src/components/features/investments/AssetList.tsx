import { ConfirmDialog } from "@/components/features/ConfirmDialog";
import type { AssetCategory, InvestmentAsset } from "@/domain";
import { useAssetValuation } from "@/hooks/useAssetValuation";
import { useRemoveAsset } from "@/hooks/useInvestments";
import { useSelicRate } from "@/hooks/useSelicRate";
import {
  ASSET_CATEGORIES,
  BRAPI_CATEGORIES,
  assetKey,
  assetNativeAmount,
} from "@/lib/assetUtils";
import { formatCurrency } from "@/lib/dateUtils";
import { calcularPrecoTeto, classificarPrecoTeto } from "@/lib/precoTetoUtils";
import type { BrapiFundamentals } from "@/services/brapi";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ChevronDownIcon,
  DotsHorizontalIcon,
  Pencil1Icon,
  PlusIcon,
  QuestionMarkCircledIcon,
  TrashIcon,
} from "@radix-ui/react-icons";
import * as Tooltip from "@radix-ui/react-tooltip";
import { clsx } from "clsx";
import { useState } from "react";
import { AssetDialog } from "./AssetDialog";
import { HIDDEN_SHORT, HIDDEN_VALUE, maskMoney } from '@/lib/money'

function formatQty(q: number): string {
  if (q % 1 === 0) return q.toFixed(0);
  return q < 0.01 ? q.toFixed(4) : q.toFixed(2);
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}


const PARTIAL_WARNING = "conversão USD indisponível — total parcial";

interface Props {
  assets: InvestmentAsset[];
  isLoading: boolean;
  hideValues?: boolean;
  refreshing?: boolean;
  fundamentalsMap?: Map<string, BrapiFundamentals>;
}

export function AssetList({
  assets,
  isLoading,
  hideValues = false,
  refreshing = false,
  fundamentalsMap,
}: Props) {
  const [editAsset, setEditAsset] = useState<InvestmentAsset | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<InvestmentAsset | null>(
    null,
  );
  const [addCategory, setAddCategory] = useState<AssetCategory | null>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<
    Set<AssetCategory>
  >(
    new Set([
      "acoes",
      "fiis",
      "cripto",
      "internacional",
      "renda_fixa",
      "reserva_oportunidade",
    ] as AssetCategory[]),
  );
  const remove = useRemoveAsset();
  const { data: selicData } = useSelicRate();

  const {
    byCategory,
    quoteMap,
    priceMap,
    toBrl,
    quotesLoading,
    quotesError,
  } = useAssetValuation(assets);

  function toggleCategory(key: AssetCategory) {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const assetsByCategory = ASSET_CATEGORIES.map((cat) => {
    const catAssets = assets.filter((a) => a.category === cat.key);
    const usdAssets = catAssets.filter((a) => a.currency === "USD");
    const usdTotal =
      usdAssets.length > 0
        ? usdAssets.reduce((s, a) => s + assetNativeAmount(a, priceMap), 0)
        : null;
    return {
      ...cat,
      assets: catAssets
        .slice()
        .sort((a, b) => (toBrl(b) ?? 0) - (toBrl(a) ?? 0)),
      total: byCategory[cat.key],
      // true when a USD asset in this category could not be converted, so the
      // BRL total above leaves it out.
      incomplete: catAssets.some((a) => toBrl(a) == null),
      usdTotal,
    };
  });

  const categoriesWithAssets = assetsByCategory
    .filter((c) => c.assets.length > 0)
    .sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Carteira</h2>
        {quotesError && (
          <span className="text-xs text-red-500">Erro ao buscar cotações</span>
        )}
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-16 rounded-lg border border-border bg-card animate-pulse"
            />
          ))}
        </div>
      )}

      {!isLoading && assets.length === 0 && (
        <div className="py-6 text-center text-sm text-muted-foreground">
          Nenhum ativo cadastrado ainda.
        </div>
      )}

      {!isLoading && (
        <div className="space-y-3">
          {categoriesWithAssets.map((cat) => {
            const isCollapsed = collapsedCategories.has(cat.key);
            return (
              <div
                key={cat.key}
                className="rounded-xl border border-border bg-card overflow-hidden"
              >
                {/* Category header — clicável para colapsar */}
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.key)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 bg-muted/40 hover:bg-muted/60 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm font-semibold text-foreground">
                      {cat.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {cat.incomplete && (
                      <span className="text-[11px] text-yellow-600 dark:text-yellow-400">
                        {PARTIAL_WARNING}
                      </span>
                    )}
                    {cat.usdTotal != null &&
                      (refreshing ? (
                        <div className="h-3.5 w-14 animate-pulse rounded bg-muted" />
                      ) : (
                        <span className="text-xs font-medium tabular-nums text-muted-foreground">
                          {hideValues ? HIDDEN_VALUE : formatUsd(cat.usdTotal)}
                        </span>
                      ))}
                    {refreshing ? (
                      <div className="h-4 w-20 animate-pulse rounded bg-muted" />
                    ) : (
                      <span className="text-sm font-bold tabular-nums text-foreground">
                        {maskMoney(cat.total, hideValues)}
                      </span>
                    )}
                    <ChevronDownIcon
                      className={clsx(
                        "h-3.5 w-3.5 text-muted-foreground transition-transform duration-200",
                        isCollapsed && "-rotate-90",
                      )}
                    />
                  </div>
                </button>

                {/* Individual assets */}
                {!isCollapsed && (
                  <>
                    {/* Sem rótulo as colunas alinhadas não se explicam. Só no
                        layout largo, onde as colunas de fato existem. */}
                    <div className="hidden grid-cols-[minmax(5.5rem,1fr)_4rem_5.5rem_7rem_minmax(7rem,1fr)_4.5rem_1.75rem] items-center gap-x-3 border-b border-border px-4 py-1.5 text-[10px] text-muted-foreground/70 sm:grid">
                      <span>Ativo</span>
                      <span className="text-right">Qtd</span>
                      <span className="text-right">Preço médio</span>
                      <span className="text-right">Cotação</span>
                      <span className="text-right">Valor</span>
                      <span className="text-right">Result.</span>
                      <span />
                    </div>

                    <div className="divide-y divide-border">
                      {cat.assets.map((asset) => {
                        const isUsd = asset.currency === "USD";
                        const quote = BRAPI_CATEGORIES.includes(asset.category)
                          ? quoteMap.get(assetKey(asset))
                          : undefined;
                        const displayAmount = assetNativeAmount(
                          asset,
                          priceMap,
                        );
                        const brlValue = toBrl(asset);
                        const gainPct =
                          asset.quantity != null && asset.avg_price != null
                            ? (() => {
                                const cost = asset.quantity * asset.avg_price;
                                return cost > 0
                                  ? ((displayAmount - cost) / cost) * 100
                                  : null;
                              })()
                            : null;

                        const fundamentals = fundamentalsMap?.get(
                          assetKey(asset),
                        );
                        const precoAtual = quote?.regularMarketPrice ?? null;
                        const dividendoDyManual =
                          asset.dy_manual != null && precoAtual != null
                            ? precoAtual * (asset.dy_manual / 100)
                            : null;
                        const dividendoAnual =
                          fundamentals?.dividendoAnual ??
                          asset.dividendo_anual ??
                          dividendoDyManual;
                        const lpa = fundamentals?.lpa ?? asset.lpa;
                        const vpa = fundamentals?.vpa ?? asset.vpa;
                        const precoTeto = calcularPrecoTeto(
                          asset.category,
                          dividendoAnual,
                          lpa,
                          vpa,
                        );

                        return (
                          <div key={asset.id} className="px-4 py-2.5">
                            <div className="grid grid-cols-[1fr_auto_auto_1.75rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(5.5rem,1fr)_4rem_5.5rem_7rem_minmax(7rem,1fr)_4.5rem_1.75rem]">
                              {/* Ativo */}
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-foreground">
                                  {asset.name}
                                </span>
                                {isUsd && (
                                  <span className="flex-shrink-0 rounded bg-blue-500/10 px-1 py-0.5 text-[10px] font-semibold text-blue-500">
                                    USD
                                  </span>
                                )}
                              </div>

                              {/* Quantidade e preco medio descrevem a posicao de
                                  quem esta olhando, entao somem com os valores. */}
                              <div className="hidden text-right text-xs tabular-nums text-muted-foreground sm:block">
                                {hideValues
                                  ? HIDDEN_SHORT
                                  : asset.quantity != null
                                    ? formatQty(asset.quantity)
                                    : "—"}
                              </div>
                              <div className="hidden text-right text-xs tabular-nums text-muted-foreground sm:block">
                                {hideValues
                                  ? HIDDEN_SHORT
                                  : asset.avg_price != null
                                    ? isUsd
                                      ? formatUsd(asset.avg_price)
                                      : formatCurrency(asset.avg_price)
                                    : "—"}
                              </div>

                              {/* A cotacao e dado publico de mercado, nao a posicao,
                                  entao continua visivel com os valores ocultos. */}
                              <div className="hidden text-right text-xs tabular-nums sm:block">
                                {!BRAPI_CATEGORIES.includes(asset.category) ? (
                                  <span className="text-muted-foreground/40">{"—"}</span>
                                ) : quotesLoading ? (
                                  <span className="ml-auto block h-3 w-14 animate-pulse rounded bg-muted" />
                                ) : quote ? (
                                  <>
                                    <span className="block text-foreground">
                                      {isUsd
                                        ? formatUsd(quote.regularMarketPrice)
                                        : formatCurrency(quote.regularMarketPrice)}
                                    </span>
                                    <span
                                      className={clsx(
                                        "block text-[11px]",
                                        quote.regularMarketChangePercent >= 0
                                          ? "text-green-600 dark:text-green-400"
                                          : "text-red-500 dark:text-red-400",
                                      )}
                                    >
                                      {quote.regularMarketChangePercent >= 0 ? "+" : ""}
                                      {quote.regularMarketChangePercent.toFixed(2)}%
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-muted-foreground/40">{"—"}</span>
                                )}
                              </div>

                              {/* Valor */}
                              <div className="text-right">
                                {hideValues ? (
                                  <p className="text-sm font-semibold tabular-nums text-foreground">
                                    {HIDDEN_VALUE}
                                  </p>
                                ) : refreshing ||
                                  (BRAPI_CATEGORIES.includes(asset.category) &&
                                    quotesLoading) ? (
                                  <div className="ml-auto h-4 w-16 animate-pulse rounded bg-muted" />
                                ) : isUsd ? (
                                  <>
                                    <p className="text-sm font-semibold tabular-nums text-foreground">
                                      {formatUsd(displayAmount)}
                                    </p>
                                    {brlValue != null ? (
                                      <p className="text-[11px] tabular-nums text-muted-foreground">
                                        {"≈"} {formatCurrency(brlValue)}
                                      </p>
                                    ) : (
                                      <p className="text-[11px] text-yellow-600 dark:text-yellow-400">
                                        sem convers{"ã"}o USD
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-sm font-semibold tabular-nums text-foreground">
                                    {formatCurrency(displayAmount)}
                                  </p>
                                )}
                              </div>

                              {/* Resultado */}
                              <div className="text-right text-xs tabular-nums">
                                {gainPct == null || hideValues ? (
                                  <span className="text-muted-foreground/40">{"—"}</span>
                                ) : (
                                  <span
                                    className={clsx(
                                      "font-semibold",
                                      gainPct >= 0
                                        ? "text-green-600 dark:text-green-400"
                                        : "text-red-500 dark:text-red-400",
                                    )}
                                  >
                                    {gainPct >= 0 ? "+" : ""}
                                    {gainPct.toFixed(1)}%
                                  </span>
                                )}
                              </div>

                              <DropdownMenu.Root>
                                <DropdownMenu.Trigger asChild>
                                  <button
                                    type="button"
                                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                                    aria-label={`Opções de ${asset.name}`}
                                  >
                                    <DotsHorizontalIcon className="h-4 w-4" />
                                  </button>
                                </DropdownMenu.Trigger>
                                <DropdownMenu.Portal>
                                  <DropdownMenu.Content
                                    align="end"
                                    sideOffset={4}
                                    className="z-50 min-w-[140px] rounded-lg border border-border bg-card p-1 shadow-lg animate-in fade-in-0 zoom-in-95"
                                  >
                                    <DropdownMenu.Item
                                      onSelect={() => setEditAsset(asset)}
                                      className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground outline-none hover:bg-muted focus:bg-muted"
                                    >
                                      <Pencil1Icon className="h-3.5 w-3.5 text-muted-foreground" />
                                      Editar
                                    </DropdownMenu.Item>
                                    <DropdownMenu.Separator className="my-1 h-px bg-border" />
                                    <DropdownMenu.Item
                                      onSelect={() => setConfirmDelete(asset)}
                                      className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-red-500 outline-none hover:bg-red-500/10 focus:bg-red-500/10"
                                    >
                                      <TrashIcon className="h-3.5 w-3.5" />
                                      Excluir
                                    </DropdownMenu.Item>
                                  </DropdownMenu.Content>
                                </DropdownMenu.Portal>
                              </DropdownMenu.Root>
                            </div>

                            {asset.notes && (
                              <p className="mt-1 truncate text-xs text-muted-foreground/60">
                                {asset.notes}
                              </p>
                            )}

                              {/* Preço teto — segunda linha, quando o ativo tem os dados */}
                              {precoTeto &&
                                (precoTeto.bazin != null ||
                                  precoTeto.graham != null) && (
                                  <Tooltip.Provider delayDuration={200}>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                                      {precoTeto.bazin != null &&
                                        (() => {
                                          const b = quote
                                            ? classificarPrecoTeto(
                                                quote.regularMarketPrice,
                                                precoTeto.bazin!,
                                              )
                                            : null;
                                          return (
                                            <Tooltip.Root>
                                              <Tooltip.Trigger asChild>
                                                <div className="inline-flex items-center gap-1.5 cursor-default">
                                                  <span className="text-[11px] text-muted-foreground">
                                                    Bazin
                                                  </span>
                                                  <QuestionMarkCircledIcon className="h-3 w-3 text-muted-foreground/50 flex-shrink-0" />
                                                  <span className="text-[11px] font-semibold tabular-nums text-foreground">
                                                    {formatCurrency(
                                                      precoTeto.bazin!,
                                                    )}
                                                  </span>
                                                  {b && (
                                                    <span
                                                      className={clsx(
                                                        "rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                                                        b === "comprar" &&
                                                          "bg-green-500/10 text-green-600 dark:text-green-400",
                                                        b === "neutro" &&
                                                          "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
                                                        b === "caro" &&
                                                          "bg-red-500/10 text-red-500 dark:text-red-400",
                                                      )}
                                                    >
                                                      {b === "comprar"
                                                        ? "Comprar"
                                                        : b === "neutro"
                                                          ? "Neutro"
                                                          : "Caro"}
                                                    </span>
                                                  )}
                                                </div>
                                              </Tooltip.Trigger>
                                              <Tooltip.Portal>
                                                <Tooltip.Content
                                                  side="bottom"
                                                  sideOffset={4}
                                                  className="z-50 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-lg animate-in fade-in-0 zoom-in-95"
                                                >
                                                  <p className="font-semibold text-foreground mb-1">Preço Teto — Bazin</p>
                                                  <p className="text-muted-foreground mb-1.5">Focado em <span className="text-foreground font-medium">renda</span>. Indica o preço máximo a pagar para que os dividendos gerem pelo menos 6% a.a. (ações) ou 9% a.a. (FIIs). Ideal para quem investe buscando fluxo de caixa passivo.</p>
                                                  <p className="text-muted-foreground mb-0.5 text-[11px]">Fórmula: Dividendo anual ÷ DY alvo</p>
                                                  <p className="text-muted-foreground/60 text-[10px]">Ex: dividendo R$ 3,00/ação ÷ 6% = teto R$ 50,00</p>
                                                  <Tooltip.Arrow className="fill-border" />
                                                </Tooltip.Content>
                                              </Tooltip.Portal>
                                            </Tooltip.Root>
                                          );
                                        })()}
                                      {precoTeto.graham != null &&
                                        (() => {
                                          const g = quote
                                            ? classificarPrecoTeto(
                                                quote.regularMarketPrice,
                                                precoTeto.graham!,
                                              )
                                            : null;
                                          return (
                                            <Tooltip.Root>
                                              <Tooltip.Trigger asChild>
                                                <div className="inline-flex items-center gap-1.5 cursor-default">
                                                  <span className="text-[11px] text-muted-foreground">
                                                    Graham
                                                  </span>
                                                  <QuestionMarkCircledIcon className="h-3 w-3 text-muted-foreground/50 flex-shrink-0" />
                                                  <span className="text-[11px] font-semibold tabular-nums text-foreground">
                                                    {formatCurrency(
                                                      precoTeto.graham!,
                                                    )}
                                                  </span>
                                                  {g && (
                                                    <span
                                                      className={clsx(
                                                        "rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                                                        g === "comprar" &&
                                                          "bg-green-500/10 text-green-600 dark:text-green-400",
                                                        g === "neutro" &&
                                                          "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
                                                        g === "caro" &&
                                                          "bg-red-500/10 text-red-500 dark:text-red-400",
                                                      )}
                                                    >
                                                      {g === "comprar"
                                                        ? "Comprar"
                                                        : g === "neutro"
                                                          ? "Neutro"
                                                          : "Caro"}
                                                    </span>
                                                  )}
                                                </div>
                                              </Tooltip.Trigger>
                                              <Tooltip.Portal>
                                                <Tooltip.Content
                                                  side="bottom"
                                                  sideOffset={4}
                                                  className="z-50 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-lg animate-in fade-in-0 zoom-in-95"
                                                >
                                                  <p className="font-semibold text-foreground mb-1">Preço Justo — Graham</p>
                                                  <p className="text-muted-foreground mb-1.5">Focado em <span className="text-foreground font-medium">valor</span>. Estima o preço justo com base no lucro e patrimônio da empresa. Comprar abaixo desse valor significa pagar menos do que a empresa vale — margem de segurança para valorização.</p>
                                                  <p className="text-muted-foreground mb-0.5 text-[11px]">Fórmula: √(22,5 × LPA × VPA)</p>
                                                  <p className="text-muted-foreground/60 text-[10px]">Ex: LPA R$ 4,00 · VPA R$ 20,00 → √(22,5 × 4 × 20) = R$ 42,43
                                                  </p>
                                                  <Tooltip.Arrow className="fill-border" />
                                                </Tooltip.Content>
                                              </Tooltip.Portal>
                                            </Tooltip.Root>
                                          );
                                        })()}
                                    </div>
                                  </Tooltip.Provider>
                                )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Selic info — renda_fixa only */}
                    {cat.key === "renda_fixa" && selicData && (
                      <div className="border-t border-border px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 bg-muted/20">
                        <span className="text-xs text-muted-foreground">
                          Selic{" "}
                          <span className="font-semibold text-foreground">
                            {selicData.annual.toFixed(2)}% a.a.
                          </span>
                        </span>
                        <span className="text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            {selicData.monthly.toFixed(3)}% a.m.
                          </span>
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Rendimento estimado:{" "}
                          <span className="font-semibold text-green-600 dark:text-green-400">
                            {hideValues
                              ? HIDDEN_VALUE
                              : `${formatCurrency((cat.total * selicData.monthly) / 100)}/mês`}
                          </span>
                        </span>
                      </div>
                    )}

                    {/* Add asset button for this category */}
                    <div className="border-t border-border px-4 py-2">
                      <button
                        type="button"
                        onClick={() => setAddCategory(cat.key)}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Adicionar ativo
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {/* Add buttons for categories with no assets yet */}
          <div className="flex flex-wrap gap-2 pt-1">
            {assetsByCategory
              .filter((c) => c.assets.length === 0)
              .map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setAddCategory(cat.key)}
                  className="flex items-center gap-1.5 rounded-md border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                >
                  <span
                    className="h-2 w-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <PlusIcon className="h-3 w-3" />
                  {cat.label}
                </button>
              ))}
          </div>
        </div>
      )}

      {editAsset && (
        <AssetDialog
          open={!!editAsset}
          onOpenChange={(o) => {
            if (!o) setEditAsset(null);
          }}
          asset={editAsset}
        />
      )}

      {addCategory && (
        <AssetDialog
          open={!!addCategory}
          onOpenChange={(o) => {
            if (!o) setAddCategory(null);
          }}
          defaultCategory={addCategory}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => {
          if (!o) setConfirmDelete(null);
        }}
        title="Excluir ativo"
        description={`O ativo "${confirmDelete?.name ?? ""}" será excluído permanentemente.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (confirmDelete)
            remove.mutate(confirmDelete.id, {
              onSuccess: () => setConfirmDelete(null),
            });
        }}
        loading={remove.isPending}
      />
    </div>
  );
}
