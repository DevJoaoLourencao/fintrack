import type { AssetCategory, InvestmentAsset } from '@/domain'
import type { BrapiQuote } from '@/services/brapi'

export const ASSET_CATEGORIES: { key: AssetCategory; label: string; color: string }[] = [
  { key: 'acoes',                label: 'Ações',                    color: '#6366f1' },
  { key: 'fiis',                 label: 'FIIs',                     color: '#f59e0b' },
  { key: 'cripto',               label: 'Cripto',                   color: '#f97316' },
  { key: 'internacional',        label: 'Internacional',            color: '#8b5cf6' },
  { key: 'renda_fixa',           label: 'Renda Fixa',               color: '#10b981' },
  { key: 'reserva_oportunidade', label: 'Reserva de Oportunidade',  color: '#06b6d4' },
]

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = Object.fromEntries(
  ASSET_CATEGORIES.map((c) => [c.key, c.label])
) as Record<AssetCategory, string>

export const ASSET_CATEGORY_COLORS: Record<AssetCategory, string> = Object.fromEntries(
  ASSET_CATEGORIES.map((c) => [c.key, c.color])
) as Record<AssetCategory, string>

// Categories quoted by the stock endpoint, and all categories that have live quotes.
export const BRAPI_STOCK_CATEGORIES: AssetCategory[] = ['acoes', 'fiis', 'internacional']
export const BRAPI_CATEGORIES: AssetCategory[] = [...BRAPI_STOCK_CATEGORIES, 'cripto']

export function assetKey(asset: Pick<InvestmentAsset, 'name'>): string {
  return asset.name.toUpperCase().trim()
}

export function buildQuoteMap(...groups: BrapiQuote[][]): Map<string, BrapiQuote> {
  const map = new Map<string, BrapiQuote>()
  for (const group of groups) {
    for (const quote of group) map.set(quote.symbol.toUpperCase().trim(), quote)
  }
  return map
}

export function buildPriceMap(...groups: BrapiQuote[][]): Map<string, number> {
  const map = new Map<string, number>()
  for (const group of groups) {
    for (const quote of group) map.set(quote.symbol.toUpperCase().trim(), quote.regularMarketPrice)
  }
  return map
}

// Current worth of the asset **in its own currency**: quantity x live price when
// both are known, otherwise the stored amount.
export function assetNativeAmount(
  asset: InvestmentAsset,
  priceMap?: Map<string, number>,
): number {
  const livePrice = priceMap?.get(assetKey(asset))
  if (livePrice != null && asset.quantity != null) return asset.quantity * livePrice
  return asset.amount
}

// Worth in BRL, or `null` when the asset is in USD and no exchange rate is
// available. Returning null (instead of the raw USD figure) keeps a failed
// quote from silently inflating the portfolio total.
export function assetToBrl(
  asset: InvestmentAsset,
  usdRate: number | undefined,
  priceMap?: Map<string, number>,
): number | null {
  const amount = assetNativeAmount(asset, priceMap)
  if (asset.currency !== 'USD') return amount
  if (!usdRate) return null
  return amount * usdRate
}

export interface AssetTotals {
  total: number
  byCategory: Record<AssetCategory, number>
  // true when at least one USD asset could not be converted, so the totals
  // above are incomplete and the UI must say so.
  incomplete: boolean
}

export function sumAssets(
  assets: InvestmentAsset[],
  usdRate: number | undefined,
  priceMap?: Map<string, number>,
): AssetTotals {
  const byCategory: Record<AssetCategory, number> = {
    acoes: 0, fiis: 0, cripto: 0, internacional: 0, renda_fixa: 0, reserva_oportunidade: 0,
  }
  let total = 0
  let incomplete = false

  for (const asset of assets) {
    const brl = assetToBrl(asset, usdRate, priceMap)
    if (brl == null) {
      incomplete = true
      continue
    }
    total += brl
    byCategory[asset.category] += brl
  }

  return { total, byCategory, incomplete }
}
