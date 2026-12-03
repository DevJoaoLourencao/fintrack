-- asset_precoteto_manual_fields
--
-- Applied straight to the hosted project as migration 20260514141811 and never
-- written down here, which is what left `supabase db push` refusing to run:
-- the remote history carried versions with no local file. This is the SQL the
-- history recorded, with IF NOT EXISTS / policy guards added where a sibling
-- migration covers the same ground, so the whole sequence still replays on a
-- fresh database.

ALTER TABLE investment_assets
  ADD COLUMN IF NOT EXISTS dividendo_anual numeric(14,4),
  ADD COLUMN IF NOT EXISTS lpa             numeric(14,4),
  ADD COLUMN IF NOT EXISTS vpa             numeric(14,4);
