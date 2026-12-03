-- snapshot_items_market_price
--
-- Applied straight to the hosted project as migration 20260505064545 and never
-- written down here, which is what left `supabase db push` refusing to run:
-- the remote history carried versions with no local file. This is the SQL the
-- history recorded, with IF NOT EXISTS / policy guards added where a sibling
-- migration covers the same ground, so the whole sequence still replays on a
-- fresh database.

ALTER TABLE investment_snapshot_items ADD COLUMN IF NOT EXISTS market_price numeric(18,8);
