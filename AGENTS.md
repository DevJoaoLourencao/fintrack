# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## Commands

```bash
yarn dev       # dev server (Vite)
yarn build     # tsc + vite build
yarn lint      # eslint
yarn preview   # preview production build
```

No test suite configured.

**Use yarn, not npm.** The project is on yarn 1 (`yarn.lock`); there is no
`package-lock.json`. This matters beyond preference: yarn 1 does not install
peerDependencies, so anything a dependency only declares as a peer must be an
explicit entry in `dependencies`. `react-is` is there for exactly that reason —
recharts needs it at runtime but only declares it as a peer, and an `npm`
operation silently pruned it, breaking the dev server's recharts prebundle.

## Environment

Copy `.env.example` → `.env` and fill in:
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

## Architecture

**Stack:** React 19, Vite, TypeScript, Tailwind CSS v3, Radix UI primitives, TanStack Query v5, Zustand v5, Supabase (auth + DB), React Router v7, Recharts, React Hook Form + Zod.

**Layer structure:**

```
src/domain/       — pure TypeScript types only (no logic)
src/services/     — Supabase calls, one file per entity
src/hooks/        — React Query wrappers around services; mutations with toast + cache invalidation
src/stores/       — Zustand stores (auth, theme, filters, nav, hideValues, toast)
src/lib/          — pure utilities (dateUtils, installmentUtils, invoiceUtils, assetUtils,
                    vehicleUtils, precoTetoUtils, supabase client)
src/components/   — ui/ (primitives) and features/<domain>/ (feature dialogs/panels)
src/pages/        — one component per route, composes feature components
supabase/migrations/ — SQL migrations applied in order
```

Only `src/domain/index.ts` is a barrel. Import everything else by its own path —
the other barrels were removed because they had drifted out of sync with reality.

**Data flow:** `domain types → services → hooks → components`. Components never call services directly.

## Key Patterns

**Query keys** — all keyed by `userId` via `src/hooks/queryKeys.ts`. Always use these constants when invalidating; never inline a key array. `queryKeys.installmentsAll()` is the prefix matcher that covers every month/upcoming/trend/active variant at once.

**Joined data goes stale:** installments embed their card and category through the PostgREST join, so any mutation of a card or category must also invalidate `installmentsAll()`. Deleting a card additionally cascades its invoices away in the database.

**Transaction → Installments:** Creating a transaction also generates installments client-side via `generateInstallments()` (`lib/installmentUtils.ts`) and batch-inserts them. `credit_card` type generates N installments based on `total_installments`; `recurring`/`subscription` generates 12 months. If the installment insert fails, `useAddTransaction` deletes the transaction it just created — a transaction with no installments is invisible in every screen.

**Billing cycle:** due dates come from the card, via `dueDate(purchaseDate, card, monthOffset)`. A purchase made on or before `card.closing_day` lands on the invoice due next month; one made after it skips to the following invoice (`invoiceMonthOffset`). With no `closing_day` it falls back to +1 month. A `subscription` on a card is scheduled on `card.due_day`, so it lines up with the invoice it is part of.

**Month arithmetic:** always use `addMonths`/`isoDate`/`shiftMonths` from `lib/dateUtils`. They clamp the day to the target month's length — raw `setMonth` overflows (31/01 + 1 month = 03/03) and silently skips a month. For "today", use `todayISO()`: `new Date().toISOString()` is UTC and rolls over to tomorrow in BRT after 21:00.

**Recurring auto-extension:** `useEnsureRecurring` (called in `Layout`) checks on mount that each recurring transaction has installments at least 3 months ahead; if not it extends by at least 12 months, and by more when needed to actually clear the horizon. It reads every transaction's last installment in one query (`listLastByTransaction`) and inserts one batch, then invalidates `queryKeys.installmentsAll()`. Uses `createBatchSafe` (upsert with `ignoreDuplicates`) to avoid duplicates.

**Nav visibility:** `useNavStore` (persisted per-user in localStorage) controls which optional routes appear in the sidebar. Configurable from `ConfigurationsPage`. Always-visible: Dashboard, Configurações. Optional: Lançamentos, Loja de Veículos, Investimentos, Meus Bens.

**Hide values:** `useHideValuesStore` (persisted per-user) toggles monetary value visibility. All screens with monetary values must respect this — check `hideValues` from the store and render `••••` or similar when true. Dialogs may show real values, since they exist to edit them.

**Portfolio valuation:** never value assets by hand. `useAssetValuation(assets)` is the single source of truth for live quotes, USD conversion and per-category totals. `assetToBrl` returns `null` when an asset is in USD and no exchange rate is available, and the totals expose `incomplete` — surface that instead of silently adding a USD figure to a BRL total.

**Vehicle balances:** `lib/vehicleUtils.ts` owns the arithmetic — `saleRemaining` (open installments minus `extra_paid`), `isSaleSettled`, `saleProfit`. Inlining this is what made the dashboard widget, the page summary and the receivables tab disagree.

**Dialog state:** seed form state from props with `useState` inside a component that is mounted only while the dialog is open (`{open && <Dialog …/>}`, or state living inside `Dialog.Content`). Do not resync with an effect — `react-hooks/set-state-in-effect` is error-level, and that pattern silently shows stale values when the data arrives after mount.

**Both nav and hideValues stores** use a custom `userStorage` that keys localStorage by `userId`, so preferences are isolated per account and rehydrated via `useEffect` in `Layout` on user change.

**RLS:** Every Supabase table has Row Level Security with `user_id = auth.uid()`. All service methods pass `userId` explicitly but RLS is the authoritative guard.

**Supabase joins:** Services use PostgREST embedded selects (`transaction:transactions!inner(*, category:categories!inner(*), card:cards(*))`) to fetch related data in one query, then reshape into domain types in the hook.

## Routes

| Path | Page | Nav key |
|---|---|---|
| `/dashboard` | DashboardPage | always visible |
| `/lancamentos` | TransactionsPage | `lancamentos` |
| `/motos` | VehiclesPage | `motos` |
| `/investimentos` | InvestmentsPage | `investimentos` |
| `/bens` | AssetsPage | `bens` |
| `/configuracoes` | ConfigurationsPage | always visible |

## Database

Migrations in `supabase/migrations/`. Apply with `supabase db push` or via Supabase MCP. Core tables: `cards`, `categories`, `transactions`, `installments`, `invoices`, `vehicles`, `vehicle_sales`, `investment_snapshots`, `investment_snapshot_items`, `investment_assets`, `allocation_targets`, `portfolio_notes`, `personal_assets`.

**Every schema change must land as a migration here.** Columns and tables had been
applied straight to the hosted project without being written down, so a fresh
`db push` produced a schema the app crashed on; `20261202000000_schema_catchup.sql`
reconciles that and is written to be idempotent.

**Not in this repo:** the Edge Functions the app invokes — `brapi-quotes`,
`crypto-quotes` and `brapi-fundamentals` (see `src/services/brapi.ts`). They live
only in the hosted project, so quotes, fundamentals and preço-teto cannot be
reproduced from a clone. Pull them into `supabase/functions/` with
`supabase functions download <name>`.

`installments` has a unique constraint on `(transaction_id, number)` — used by `createBatchSafe` upsert.
