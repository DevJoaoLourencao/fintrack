# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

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
                    vehicleUtils, financingUtils, precoTetoUtils, supabase client)
src/components/   — ui/ (the design system) and features/<domain>/ (feature dialogs/panels)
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

**Ending a recurrence:** `transactions.recurrence_ends_at` is the first month a
recurrence no longer covers, and the auto-extension never generates on or past
it. `deleteFromDateOnward` sets it whenever it cuts a recurring lançamento but
the transaction survives (its preserved history still points at it) — without
that mark `useEnsureRecurring` reads the row as a recorrente running behind the
horizon and refills exactly the months the user just deleted, so the lançamento
reappears on the next mount. Anything that decides whether a recorrente is
still active — `listSubscriptions` does — has to honour it too.

**Nav visibility:** `useNavStore` (persisted per-user in localStorage) controls which optional routes appear in the sidebar. Configurable from `ConfigurationsPage`. Always-visible: Dashboard, Configurações. Optional: Lançamentos, Loja de Veículos, Investimentos, Meus Bens, Financiamentos.

**Hide values:** `useHideValuesStore` (persisted per-user) toggles monetary value visibility. All screens with monetary values must respect this — check `hideValues` from the store and render `••••` or similar when true. Dialogs may show real values, since they exist to edit them.

**Portfolio valuation:** never value assets by hand. `useAssetValuation(assets)` is the single source of truth for live quotes, USD conversion and per-category totals. `assetToBrl` returns `null` when an asset is in USD and no exchange rate is available, and the totals expose `incomplete` — surface that instead of silently adding a USD figure to a BRL total.

**Vehicle balances:** `lib/vehicleUtils.ts` owns the arithmetic — `saleRemaining` (open installments minus `extra_paid`), `isSaleSettled`, `saleProfit`. Inlining this is what made the dashboard widget, the page summary and the receivables tab disagree.

**Financiamentos:** `lib/financingUtils.ts` owns every figure — `buildSchedule`
(known term, installment follows), `buildScheduleByPayment` (known installment,
term follows), `rebuildAfterAmortization`, `financingSummary`, and
`previewAmortization`, which the dialog uses so the preview comes from the same
functions as the write. Rounding happens per row, in centavos, and the last
installment absorbs the residue — that is why a schedule closes on exactly zero.

**The rate is stored ao mês, but contracts are written ao ano**, and the two
annual conventions disagree: 8,17% a.a. nominal is 0,680833% a.m. (÷12), while
8,17% a.a. efetiva is 0,656595% a.m. (the twelfth root). So the form asks for
the unit instead of assuming one, converts with `toMonthlyRatePct`, and shows
the resulting monthly rate to be checked against the contract. Getting this
wrong is not subtle but it is silent: 8,17 read as monthly turns a 240.000 loan
into a 19.608 parcela that amortises nothing, which is why the dialog warns
whenever the first installment is more than 98% interest.

**O bem financiado vive num jsonb.** An imóvel and a veículo share all of the
arithmetic and none of the paperwork, so `financings.kind` discriminates and
`financings.item` carries the ficha, typed as a union in the domain. The field
list lives once, in `components/features/financings/itemFields.ts`, and is read
by both the wizard step that fills it and the overview that displays it.
Switching kind in the form clears the ficha — a car's placa must not survive on
an imóvel.

**Documents go to a private bucket, metadata to a table.** `financing-docs`
holds the bytes at `<user_id>/<financing_id>/<uuid>.<ext>`, and the bucket's
policy reads that first segment to keep users apart; `financing_documents`
holds name, size, category. Upload writes bytes first and the row second,
removing the object if the row fails — an orphan file is invisible and still
billed. Deletion goes the other way, row first, because a row with no file can
at least be deleted again. The bucket is private, so viewing and downloading
go through short-lived signed URLs.

**What an amortisation saved is measured once, at the write.** The saving is
the interest the replaced tail would have charged minus the interest the new
one does, and that comparison only exists while both tails are in hand — the
old one is overwritten moments later. So `financing_amortizations.interest_saved`
and `months_saved` are written by the service, never recomputed on read. They
are nullable: `null` means "registered before this was measured", which
`amortizationTotals` counts as `unmeasured` rather than folding into the total
as a zero.

It is an estimate, and the UI says so. The measurement runs against the
projection, which an indexed contract does not follow: R$ 600 bought five
months on paper while the Caixa, correcting by TR in the same cycle, shortened
the contract by four. When the statement disagrees, the statement wins — the
figures are plain columns precisely so they can be corrected.

**A generated schedule is a projection, and an indexed contract outruns it.**
A Caixa SFH contract is corrected by TR every month, so the real saldo drifts
from any Price table from the first installment on — it can even rise, with a
negative amortização, when the parcela does not cover juros + correção. TR is
not forecastable, so instead of pretending, `financing_balance_updates` records
"on date D the statement said saldo X over N meses" and `rebuildFromBalance`
regenerates the open tail from those two figures. It is not a payment and never
touches `paidAmount`; paid rows are never rewritten. The same action absorbs an
amortisation the bank applied on its own, because the new term comes straight
from the statement.

**Seguros e taxas live on the contract, not in the schedule.** What the bank
debits is amortização + juros + MIP/DFI + taxa de administração, and only the
first two pay down the debt — so `financings.monthly_charges` is added to every
displayed total (`installmentTotal`, `nextDueTotal`, `chargesAhead`,
`remainingToPay`) and never to `amount`, `balance_after` or the amortisation
math. It is editable after the fact, unlike the contract terms, because banks
recalculate seguros over the years and doing so rewrites nothing.

The schedule is generated on create and stored row per installment, like
`transactions → installments`. **The contract terms are immutable:** principal,
rate, term and first due date generated every row, including the paid ones, so
`update` only touches description/lender/notes and the UI says so. An
amortisation rewrites the unpaid tail by upsert on `(financing_id, number)` and
deletes the open rows the shorter schedule no longer reaches.
`effect: 'prazo'` keeps the installment and shortens the loan; `'parcela'`
keeps the term and lowers the installment. An installment that cannot cover the
month's interest yields an empty schedule — distinguishable from a settling
amortisation only by comparing the amount with the balance.

**Rewriting a schedule is one transaction, and it happens in the database.**
Creating, amortising and re-anchoring each used to be two or three PostgREST
round trips with a hand-rolled compensation, which left two holes: a failure in
the *middle* step exited with the tail already rewritten and nothing undone,
and the upsert wrote `paid`/`paid_at`/`paid_amount` on every row it touched.
That second one lost data. The rebuilt tail is contiguous from
`unpaid[0].number`, but "open" is not — any row can be paid or un-paid from the
schedule table — so with 8, 9 and 10 paid and 7 reopened, amortising from 7
generated 7, 8, 9, 10… and silently erased three real payments. So
`create_financing_with_schedule`, `amortize_financing` and
`sync_financing_balance` (`20261207145349_financing_atomic_writes.sql`) do the
whole write at once, and **paid rows are protected twice over**: the upsert's
`DO UPDATE` does not list the payment columns, and `financing_assert_open_tail`
refuses the operation outright when anything from `from_number` on is already
paid — on a gapped schedule the arithmetic means nothing anyway, since the
balance projected for 7 ignores that 8, 9 and 10 have already left. Both are
needed: the guard alone loses the race against a payment committed just after
it reads. `paidAfterTailStart` is the same check client-side, so
`FinancingSchedule` can close the two actions and explain why instead of
letting the user hit a database error. These three functions take their user
from `auth.uid()`, not from an argument.

**Dialog state:** seed form state from props with `useState` inside a component that is mounted only while the dialog is open (`{open && <Sheet …/>}`, or state living inside the sheet's body, which Radix unmounts on close). Do not resync with an effect — `react-hooks/set-state-in-effect` is error-level, and that pattern silently shows stale values when the data arrives after mount.

**Both nav and hideValues stores** use a custom `userStorage` that keys localStorage by `userId`, so preferences are isolated per account and rehydrated via `useEffect` in `Layout` on user change.

**RLS:** Every Supabase table has Row Level Security with `user_id = auth.uid()`. Service methods pass `userId` explicitly but RLS is the authoritative guard — except the three financing RPCs above, which read `auth.uid()` inside the transaction so a caller cannot name someone else.

**Supabase joins:** Services use PostgREST embedded selects (`transaction:transactions!inner(*, category:categories!inner(*), card:cards(*))`) to fetch related data in one query, then reshape into domain types in the hook.

## Design system

The UI follows Apple's HIG. `src/components/ui/` is the whole vocabulary and
**features must not reinvent it** — a hand-rolled dialog, input or chip is the
thing this layer exists to prevent, and there were twenty-one of each before it.

**Tokens, not colours.** `index.css` defines the semantic layer and
`tailwind.config.js` exposes it. Nothing in `src/` may name a Tailwind palette
colour (`text-red-500`, `bg-green-100`): use `danger`, `success`, `warning`,
`primary`. Surfaces are `background` (the page), `card` (a grouped island),
`elevated` (a sheet or popover) and `material` (translucent chrome, which needs
`backdrop-blur-material` to mean anything). Text runs down the label ladder —
`foreground`, `label-2`, `label-3`, `label-4` — and `fill`/`fill-2`/`fill-3`
are translucent greys that work over any of those surfaces, which is why a chip
or a segmented track never needs a per-context variant. `separator` is the
hairline and is translucent by design.

**The type scale is Apple's**, remapped onto Tailwind's names, so `text-sm` is
13px and `text-lg` is 17px — the sizes the HIG specifies, with the negative
tracking SF is drawn for. Do not add arbitrary sizes.

**The components.** `Page` (large title + toolbar actions) and `EmptyState`;
`Card`/`Section` (header outside the island, never inside it); `List`/`Row`/
`RowIcon` — the inset grouped list, whose separator starts at the label and is
absent on the last row; `Sheet`/`ConfirmSheet`/`SheetActions`; `Form`
(`FieldGroup`/`Field`/`Input`/`Select`/`Picker`/`Switch`) where the label sits
*beside* the control and the control is a fill, not a bordered box;
`SegmentedControl`, whose indicator slides rather than toggling;
`Stat`/`StatRow`/`HeroStat`; `Badge`/`Count`; `PaidToggle`; `Spinner`;
`AuthShell`.

**`Button` has four roles** — `filled`, `tinted`, `plain`, `gray` — plus
`destructive`. No gradients: the press is a scale, not a glow.

**A sheet already offers a way out in its toolbar**, so a form inside one must
not add a second Cancel at the foot. `SheetActions` renders the confirm full
width, which is also where the thumb is.

**`StatRow` pads its children to a full row.** A grid of five cells in three
columns leaves a hole, and the hole shows the separator colour as a solid
block, because the hairlines are the grid's own 1px gap.

**The sidebar redefines its tokens rather than restyling its children.**
`.sidebar-surface` overrides `--foreground`, `--separator`, `--fill` and
`--primary` for the whole subtree, so the rail can be solid verde-garrafa in
light while its rows keep using the same class names as everywhere else. Anything
added to the sidebar gets this for free; anything that hardcodes a colour breaks it.

**Chrome is a material.** The toolbar is translucent and only grows its
hairline once content has scrolled under it, and the page's large title
collapses into it — which is why `Layout`'s `main` owns the scroll, not the
window, and pages are padded for a toolbar they scroll beneath.

## Routes

| Path | Page | Nav key |
|---|---|---|
| `/dashboard` | DashboardPage | always visible |
| `/lancamentos` | TransactionsPage | `lancamentos` |
| `/motos` | VehiclesPage | `motos` |
| `/investimentos` | InvestmentsPage | `investimentos` |
| `/bens` | AssetsPage | `bens` |
| `/financiamentos` | FinancingsPage | `financiamentos` |
| `/configuracoes` | ConfigurationsPage | always visible |

## Database

Migrations in `supabase/migrations/`. Apply with `supabase db push` or via Supabase MCP. Core tables: `cards`, `categories`, `transactions`, `installments`, `invoices`, `vehicles`, `vehicle_sales`, `investment_snapshots`, `investment_snapshot_items`, `investment_assets`, `allocation_targets`, `portfolio_notes`, `personal_assets`, `financings`,
`financing_installments`, `financing_amortizations`, `financing_balance_updates`,
`financing_documents`.

**Every schema change must land as a migration here.** Columns and tables had been
applied straight to the hosted project without being written down, so a fresh
`db push` produced a schema the app crashed on; `20261202000000_schema_catchup.sql`
reconciles that and is written to be idempotent.

Sixteen of those ad-hoc changes were recovered from the hosted project's own
`supabase_migrations.schema_migrations` history and are now files here, under the
versions the hosted project recorded (`20260429010451` … `20260514160357`). Half
of them repeat a change a neighbouring file already makes — the same work applied
twice under two timestamps — which is why those pairs carry `IF NOT EXISTS` and
policy guards: on a fresh database both run, and the second has to be a no-op.
Local and remote histories now match version for version, so `db push` reports
up to date. Note that `20261202000000` predates the last applied version, so a
push that has to replay it needs `--include-all`.

**Not in this repo:** the Edge Functions the app invokes — `brapi-quotes`,
`crypto-quotes` and `brapi-fundamentals` (see `src/services/brapi.ts`). They live
only in the hosted project, so quotes, fundamentals and preço-teto cannot be
reproduced from a clone. Pull them into `supabase/functions/` with
`supabase functions download <name>`.

`installments` has a unique constraint on `(transaction_id, number)` — used by `createBatchSafe` upsert.
