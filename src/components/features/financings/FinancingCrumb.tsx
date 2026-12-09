import { useFinancingsQuery } from '@/hooks/useFinancings'

/**
 * The name of the open financing, for the header breadcrumb.
 *
 * Its own component so the query runs only on the detail route: the header is
 * rendered on every screen, and reaching for this data in `Layout` would put
 * a financings fetch behind the dashboard, lançamentos and everything else.
 *
 * Reads the list query rather than `useFinancings`, which also pulls
 * installments, amortisations, balance updates and documents — the crumb
 * needs a description, not a schedule.
 */
export function FinancingCrumb({ id }: { id: string }) {
  const { data: financings = [], isLoading } = useFinancingsQuery()
  const financing = financings.find((f) => f.id === id)

  if (isLoading && !financing) {
    return <span className="inline-block h-4 w-32 animate-pulse rounded-md bg-fill" />
  }

  return <>{financing?.description ?? 'Financiamento'}</>
}
