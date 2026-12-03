-- Saldo devedor informado pelo extrato.
--
-- A Price table is a projection, and an indexed contract never follows it: the
-- Caixa corrects the balance by TR every month, so the real saldo drifts from
-- the generated schedule from the first installment on — it can even rise,
-- with a negative amortização, when the parcela does not cover juros + TR.
--
-- This records "on date D the bank said the balance is X", and the open tail is
-- rebuilt from that figure. It is not a payment: nothing here counts as money
-- out, which is why it does not live in `financing_amortizations`.

CREATE TABLE IF NOT EXISTS financing_balance_updates (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  financing_id uuid NOT NULL REFERENCES financings(id) ON DELETE CASCADE,
  /** The balance the statement shows, before the next open installment. */
  balance      numeric(14,2) NOT NULL CHECK (balance >= 0),
  -- What the projection said at that point, so the drift stays visible.
  previous     numeric(14,2) NOT NULL DEFAULT 0,
  -- "Meses restantes" as the statement reports it: the tail is regenerated with
  -- exactly this many installments, which is also how a term-reducing
  -- amortisation already applied by the bank gets reflected.
  term_months  integer NOT NULL CHECK (term_months > 0),
  applied_at   date NOT NULL,
  from_number  integer NOT NULL CHECK (from_number > 0),
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE financing_balance_updates ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'financing_balance_updates'
  ) THEN
    CREATE POLICY "users_own_financing_balance_updates" ON financing_balance_updates FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS financing_balance_updates_user_id_idx
  ON financing_balance_updates (user_id);
CREATE INDEX IF NOT EXISTS financing_balance_updates_financing_idx
  ON financing_balance_updates (financing_id, applied_at DESC);
