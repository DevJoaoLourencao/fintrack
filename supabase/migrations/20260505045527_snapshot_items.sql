-- snapshot_items
--
-- Applied straight to the hosted project as migration 20260505045527 and never
-- written down here, which is what left `supabase db push` refusing to run:
-- the remote history carried versions with no local file. This is the SQL the
-- history recorded, with IF NOT EXISTS / policy guards added where a sibling
-- migration covers the same ground, so the whole sequence still replays on a
-- fresh database.

CREATE TABLE IF NOT EXISTS investment_snapshot_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_id uuid NOT NULL REFERENCES investment_snapshots(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        text NOT NULL,
  category    text NOT NULL,
  amount      numeric(14,2) NOT NULL,
  currency    text NOT NULL DEFAULT 'BRL',
  quantity    numeric(14,6),
  created_at  timestamptz DEFAULT now()
);
ALTER TABLE investment_snapshot_items ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'investment_snapshot_items'
  ) THEN
    CREATE POLICY "users_own_snapshot_items" ON investment_snapshot_items FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;
