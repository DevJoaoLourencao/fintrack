import type { VehicleSale, RichVehicleSale } from '@/domain'

type SaleBalanceInput = Pick<
  VehicleSale,
  'installments_count' | 'installments_paid' | 'installments_amount' | 'extra_paid'
>

// Gross value of the installments still open, ignoring ad-hoc payments.
export function saleGrossRemaining(sale: SaleBalanceInput): number {
  const open = Math.max(0, sale.installments_count - sale.installments_paid)
  return open * sale.installments_amount
}

// What is actually still owed: open installments minus ad-hoc ("avulso") payments.
// This is the single definition of "a receber" — the dashboard widget, the page
// summary and the receivables tab must all use it or they disagree.
export function saleRemaining(sale: SaleBalanceInput): number {
  return Math.max(0, saleGrossRemaining(sale) - sale.extra_paid)
}

export function sumSalesRemaining(sales: SaleBalanceInput[]): number {
  return sales.reduce((sum, sale) => sum + saleRemaining(sale), 0)
}

// A sale is settled when it has no installments, when every installment was
// received, or when ad-hoc payments already covered the remaining balance.
export function isSaleSettled(sale: SaleBalanceInput): boolean {
  if (sale.installments_count === 0) return true
  if (sale.installments_paid >= sale.installments_count) return true
  return saleRemaining(sale) <= 0
}

// Realised profit. `total_sale_price` already includes `trade_value`, which is a
// vehicle received rather than cash, so it is reported separately.
export function saleProfit(sale: RichVehicleSale): number {
  return sale.total_sale_price - sale.vehicle.purchase_price
}

export function sumSalesProfit(sales: RichVehicleSale[]): number {
  return sales.reduce((sum, sale) => sum + saleProfit(sale), 0)
}
