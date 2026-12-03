-- vehicle_sales_extra_paid
--
-- Applied straight to the hosted project as migration 20260514160357 and never
-- written down here, which is what left `supabase db push` refusing to run:
-- the remote history carried versions with no local file. This is the SQL the
-- history recorded, with IF NOT EXISTS / policy guards added where a sibling
-- migration covers the same ground, so the whole sequence still replays on a
-- fresh database.

ALTER TABLE vehicle_sales ADD COLUMN IF NOT EXISTS extra_paid numeric(12,2) NOT NULL DEFAULT 0;
