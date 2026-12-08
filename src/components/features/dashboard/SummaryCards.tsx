import { Stat, StatRow } from '@/components/ui/Stat'
import { maskMoney } from '@/lib/money'

interface SummaryCardsProps {
  totalGasto: number
  totalPago: number
  totalPendente: number
  isLoading?: boolean
  hideValues?: boolean
}

/**
 * The month in three figures.
 *
 * It used to be three separate cards, each with a 3px coloured bar down its
 * left edge and its number painted to match. Two devices saying the same
 * thing, and a row that read as a traffic light before it read as money.
 * Now it is one island split by hairlines, and colour is spent only where it
 * carries meaning: paid is a gain, pending is something still owed.
 */
export function SummaryCards({
  totalGasto,
  totalPago,
  totalPendente,
  isLoading,
  hideValues = false,
}: SummaryCardsProps) {
  const money = (v: number) => maskMoney(v, hideValues)

  return (
    <StatRow columns={3}>
      <Stat label="Total gasto" value={money(totalGasto)} loading={isLoading} />
      <Stat label="Total pago" value={money(totalPago)} tone="green" loading={isLoading} />
      <Stat
        label="Total pendente"
        value={money(totalPendente)}
        tone={totalPendente > 0 ? 'red' : undefined}
        loading={isLoading}
      />
    </StatRow>
  )
}
