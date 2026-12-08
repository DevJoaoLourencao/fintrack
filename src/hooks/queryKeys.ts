export const queryKeys = {
  cards: (userId: string) => ['cards', userId] as const,
  categories: (userId: string) => ['categories', userId] as const,
  installmentsByMonth: (userId: string, month: string) =>
    ['installments', 'month', userId, month] as const,
  installmentsUpcoming: (userId: string) =>
    ['installments', 'upcoming', userId] as const,
  installmentsTrend: (userId: string) =>
    ['installments', 'trend', userId] as const,
  invoices: (userId: string) => ['invoices', userId] as const,
  activeInstallments: (userId: string) => ['installments', 'active', userId] as const,
  subscriptions: (userId: string) => ['transactions', 'subscriptions', userId] as const,
  vehicles: (userId: string) => ['vehicles', userId] as const,
  vehicleSales: (userId: string) => ['vehicle_sales', userId] as const,
  investmentSnapshots: (userId: string) => ['investment_snapshots', userId] as const,
  investmentAssets: (userId: string) => ['investment_assets', userId] as const,
  investmentSnapshotItems: (userId: string) => ['investment_snapshot_items', userId] as const,
  personalAssets: (userId: string) => ['personal_assets', userId] as const,
  allocationTargets: (userId: string) => ['allocation_targets', userId] as const,
  portfolioNotes: (userId: string) => ['portfolio_notes', userId] as const,
  financings: (userId: string) => ['financings', 'list', userId] as const,
  financingInstallments: (userId: string) => ['financings', 'installments', userId] as const,
  financingAmortizations: (userId: string) => ['financings', 'amortizations', userId] as const,
  financingBalanceUpdates: (userId: string) => ['financings', 'balance-updates', userId] as const,
  financingDocuments: (userId: string) => ['financings', 'documents', userId] as const,
  // Prefix matchers, for invalidating every month/variant at once.
  installmentsAll: () => ['installments'] as const,
  // A financing, its schedule and its amortisations always move together:
  // paying or amortising reshapes the other two.
  financingsAll: () => ['financings'] as const,
}
