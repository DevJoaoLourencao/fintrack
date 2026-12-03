-- Financiamentos: contract, its amortisation schedule, and extraordinary payments.
--
-- The schedule is generated client-side by `lib/financingUtils.ts` and stored
-- row per installment, the same way `transactions` generates `installments` —
-- so a screen can read "parcela 7/60, juros, amortização, saldo" with one query
-- instead of replaying the math everywhere.

CREATE TABLE IF NOT EXISTS financings (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  description        text NOT NULL,
  lender             text,
  -- 'price' keeps the installment flat; 'sac' keeps the principal share flat
  -- and the installment falls every month.
  system             text NOT NULL DEFAULT 'price' CHECK (system IN ('price', 'sac')),
  principal          numeric(14,2) NOT NULL CHECK (principal > 0),
  -- Monthly interest as a percentage: 1.25 means 1,25% ao mês.
  monthly_rate       numeric(9,6) NOT NULL DEFAULT 0 CHECK (monthly_rate >= 0),
  total_installments integer NOT NULL CHECK (total_installments > 0),
  first_due_date     date NOT NULL,
  notes              text,
  created_at         timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE financings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'financings'
  ) THEN
    CREATE POLICY "users_own_financings" ON financings FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS financing_installments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  financing_id  uuid NOT NULL REFERENCES financings(id) ON DELETE CASCADE,
  number        integer NOT NULL CHECK (number > 0),
  due_date      date NOT NULL,
  amount        numeric(14,2) NOT NULL,
  interest      numeric(14,2) NOT NULL DEFAULT 0,
  principal     numeric(14,2) NOT NULL DEFAULT 0,
  balance_after numeric(14,2) NOT NULL DEFAULT 0,
  paid          boolean NOT NULL DEFAULT false,
  paid_at       date,
  paid_amount   numeric(14,2),
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- the schedule is rewritten by upsert after an amortisation
  UNIQUE (financing_id, number)
);

ALTER TABLE financing_installments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'financing_installments'
  ) THEN
    CREATE POLICY "users_own_financing_installments" ON financing_installments FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS financing_amortizations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  financing_id uuid NOT NULL REFERENCES financings(id) ON DELETE CASCADE,
  amount       numeric(14,2) NOT NULL CHECK (amount > 0),
  -- 'prazo' keeps the installment and shortens the loan; 'parcela' keeps the
  -- remaining term and lowers the installment.
  effect       text NOT NULL CHECK (effect IN ('prazo', 'parcela')),
  applied_at   date NOT NULL,
  -- first installment the rebuilt tail starts at, so the event can be read back
  -- against the schedule it reshaped
  from_number  integer NOT NULL CHECK (from_number > 0),
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE financing_amortizations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'financing_amortizations'
  ) THEN
    CREATE POLICY "users_own_financing_amortizations" ON financing_amortizations FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- Read paths: every screen loads a user's installments and groups them by
-- financing, and the detail view walks one financing in number order.
CREATE INDEX IF NOT EXISTS financings_user_id_idx                ON financings (user_id);
CREATE INDEX IF NOT EXISTS financing_installments_user_id_idx    ON financing_installments (user_id);
CREATE INDEX IF NOT EXISTS financing_installments_financing_idx  ON financing_installments (financing_id, number);
CREATE INDEX IF NOT EXISTS financing_amortizations_user_id_idx   ON financing_amortizations (user_id);
