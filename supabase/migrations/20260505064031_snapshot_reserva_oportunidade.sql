-- snapshot_reserva_oportunidade
--
-- Applied straight to the hosted project as migration 20260505064031 and never
-- written down here, which is what left `supabase db push` refusing to run:
-- the remote history carried versions with no local file. This is the SQL the
-- history recorded, with IF NOT EXISTS / policy guards added where a sibling
-- migration covers the same ground, so the whole sequence still replays on a
-- fresh database.

ALTER TABLE investment_snapshots ADD COLUMN IF NOT EXISTS reserva_oportunidade numeric(14,2) NOT NULL DEFAULT 0;
