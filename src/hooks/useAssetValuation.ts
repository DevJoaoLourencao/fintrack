import { useMemo } from 'react'
import type { InvestmentAsset } from '@/domain'
import type { BrapiQuote } from '@/services/brapi'
import {
  BRAPI_STOCK_CATEGORIES,
  assetKey,
  assetToBrl,
  buildPriceMap,
  buildQuoteMap,
  sumAssets,
  type AssetTotals,
} from '@/lib/assetUtils'
import { useBrapiCryptoQuotes, useBrapiQuotes } from './useBrapiQuotes'
import { useExchangeRate } from './useExchangeRate'

export interface AssetValuation extends AssetTotals {
  usdRate: number | undefined
  /** Live quote per ticker, including change-percent metadata. */
  quoteMap: Map<string, BrapiQuote>
  /** Live price per ticker. */
  priceMap: Map<string, number>
  toBrl: (asset: InvestmentAsset) => number | null
  quotesLoading: boolean
  quotesError: boolean
  rateLoading: boolean
  rateError: boolean
  /** At least one USD asset exists but the exchange rate is unavailable. */
  usdRateMissing: boolean
}

/**
 * Single source of truth for valuing a portfolio: live quotes, USD conversion
 * and per-category totals. Every screen that shows portfolio money must use
 * this, otherwise the same assets get valued differently on each screen.
 */
export function useAssetValuation(assets: InvestmentAsset[]): AssetValuation {
  const {
    data: usdRate,
    isLoading: rateLoading,
    isError: rateError,
  } = useExchangeRate()

  const stockTickers = assets
    .filter((a) => BRAPI_STOCK_CATEGORIES.includes(a.category))
    .map(assetKey)
  const cryptoTickers = assets.filter((a) => a.category === 'cripto').map(assetKey)

  const {
    data: quotes = [],
    isFetching: stockFetching,
    isError: stockError,
  } = useBrapiQuotes(stockTickers)
  const {
    data: cryptoQuotes = [],
    isFetching: cryptoFetching,
    isError: cryptoError,
  } = useBrapiCryptoQuotes(cryptoTickers)

  const quoteMap = useMemo(() => buildQuoteMap(quotes, cryptoQuotes), [quotes, cryptoQuotes])
  const priceMap = useMemo(() => buildPriceMap(quotes, cryptoQuotes), [quotes, cryptoQuotes])

  const totals = useMemo(() => sumAssets(assets, usdRate, priceMap), [assets, usdRate, priceMap])

  const toBrl = useMemo(
    () => (asset: InvestmentAsset) => assetToBrl(asset, usdRate, priceMap),
    [usdRate, priceMap],
  )

  const hasUsdAssets = assets.some((a) => a.currency === 'USD')

  return {
    ...totals,
    usdRate,
    quoteMap,
    priceMap,
    toBrl,
    quotesLoading: stockFetching || cryptoFetching,
    quotesError: stockError || cryptoError,
    rateLoading,
    rateError,
    usdRateMissing: hasUsdAssets && !usdRate,
  }
}
