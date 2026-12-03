-- Schema catch-up.
--
-- Several columns and two whole tables were applied straight to the hosted
-- project and never written down here, so `supabase db push` against a fresh
-- database produced a schema the app crashes on. Everything below is
-- idempotent: a no-op on the project that already has it, complete on a new one.

-- ── investment_assets: currency + preço-teto inputs ──────────────────────────
ALTER TABLE investment_assets
  ADD COLUMN IF NOT EXISTS currency        text NOT NULL DEFAULT 'BRL',
  ADD COLUMN IF NOT EXISTS dividendo_anual numeric(14,4),
  ADD COLUMN IF NOT EXISTS dy_manual       numeric(6,3),
  ADD COLUMN IF NOT EXISTS lpa             numeric(14,4),
  ADD COLUMN IF NOT EXISTS vpa             numeric(14,4);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'investment_assets_currency_check'
  ) THEN
    ALTER TABLE investment_assets
      ADD CONSTRAINT investment_assets_currency_check CHECK (currency IN ('BRL', 'USD'));
  END IF;
END $$;

-- The original CHECK predates the 'reserva_oportunidade' category, which the UI
-- offers — inserting one failed against it.
ALTER TABLE investment_assets DROP CONSTRAINT IF EXISTS investment_assets_category_check;
ALTER TABLE investment_assets
  ADD CONSTRAINT investment_assets_category_check
  CHECK (category IN ('acoes', 'fiis', 'cripto', 'internacional', 'renda_fixa', 'reserva_oportunidade'));

-- ── investment_snapshot_items: same category domain ─────────────────────────
ALTER TABLE investment_snapshot_items DROP CONSTRAINT IF EXISTS investment_snapshot_items_category_check;
ALTER TABLE investment_snapshot_items
  ADD CONSTRAINT investment_snapshot_items_category_check
  CHECK (category IN ('acoes', 'fiis', 'cripto', 'internacional', 'renda_fixa', 'reserva_oportunidade'));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'investment_snapshot_items_currency_check'
  ) THEN
    ALTER TABLE investment_snapshot_items
      ADD CONSTRAINT investment_snapshot_items_currency_check CHECK (currency IN ('BRL', 'USD'));
  END IF;
END $$;

-- ── vehicles: moto/carro split used by the inventory filter ─────────────────
ALTER TABLE vehicles
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'moto';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'vehicles_category_check'
  ) THEN
    ALTER TABLE vehicles
      ADD CONSTRAINT vehicles_category_check CHECK (category IN ('moto', 'carro'));
  END IF;
END $$;

-- ── vehicle_sales: ad-hoc payments that reduce the outstanding balance ──────
ALTER TABLE vehicle_sales
  ADD COLUMN IF NOT EXISTS extra_paid numeric(12,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'vehicle_sales_extra_paid_check'
  ) THEN
    ALTER TABLE vehicle_sales
      ADD CONSTRAINT vehicle_sales_extra_paid_check CHECK (extra_paid >= 0);
  END IF;
END $$;

-- ── allocation_targets: per-category target percentage ──────────────────────
CREATE TABLE IF NOT EXISTS allocation_targets (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category   text NOT NULL CHECK (category IN ('acoes', 'fiis', 'cripto', 'internacional', 'renda_fixa', 'reserva_oportunidade')),
  target_pct numeric(6,3) NOT NULL DEFAULT 0 CHECK (target_pct >= 0 AND target_pct <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- the service upserts on this pair
  UNIQUE (user_id, category)
);

ALTER TABLE allocation_targets ENABLE ROW LEVEL SECURITY;

-- Matched by table, not by policy name: the hosted project created the very
-- same rule under a name of its own, and checking the name would add a second,
-- identical policy next to it. The table is either absent or arrives with its
-- one all-encompassing policy, so "no policy here" is the honest test.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'allocation_targets'
  ) THEN
    CREATE POLICY "users_own_allocation_targets" ON allocation_targets FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- ── portfolio_notes: free-form portfolio observations ───────────────────────
CREATE TABLE IF NOT EXISTS portfolio_notes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE portfolio_notes ENABLE ROW LEVEL SECURITY;

-- Matched by table, not by policy name: the hosted project created the very
-- same rule under a name of its own, and checking the name would add a second,
-- identical policy next to it. The table is either absent or arrives with its
-- one all-encompassing policy, so "no policy here" is the honest test.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'portfolio_notes'
  ) THEN
    CREATE POLICY "users_own_portfolio_notes" ON portfolio_notes FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- ── indexes for the hot read paths ──────────────────────────────────────────
-- Installments are always read by due-date window joined back to transactions.
CREATE INDEX IF NOT EXISTS installments_transaction_id_idx ON installments (transaction_id);
CREATE INDEX IF NOT EXISTS installments_due_date_idx       ON installments (due_date);
CREATE INDEX IF NOT EXISTS transactions_user_id_idx        ON transactions (user_id);
CREATE INDEX IF NOT EXISTS invoices_user_month_idx         ON invoices (user_id, month);
CREATE INDEX IF NOT EXISTS vehicle_sales_user_id_idx       ON vehicle_sales (user_id);
CREATE INDEX IF NOT EXISTS snapshot_items_snapshot_id_idx  ON investment_snapshot_items (snapshot_id);
