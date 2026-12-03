-- asset_category_reserva
--
-- Applied straight to the hosted project as migration 20260505045715 and never
-- written down here, which is what left `supabase db push` refusing to run:
-- the remote history carried versions with no local file. This is the SQL the
-- history recorded, with IF NOT EXISTS / policy guards added where a sibling
-- migration covers the same ground, so the whole sequence still replays on a
-- fresh database.

ALTER TABLE investment_assets DROP CONSTRAINT IF EXISTS investment_assets_category_check;
ALTER TABLE investment_assets ADD CONSTRAINT investment_assets_category_check
  CHECK (category = ANY (ARRAY['acoes','fiis','cripto','internacional','renda_fixa','reserva_oportunidade']));
