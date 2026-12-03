-- snapshot_usd_rate
--
-- Applied straight to the hosted project as migration 20260429010451 and never
-- written down here, which is what left `supabase db push` refusing to run:
-- the remote history carried versions with no local file. This is the SQL the
-- history recorded, with IF NOT EXISTS / policy guards added where a sibling
-- migration covers the same ground, so the whole sequence still replays on a
-- fresh database.

alter table investment_snapshots
  add column if not exists usd_rate numeric(10, 4) null;
