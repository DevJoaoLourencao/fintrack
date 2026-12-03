-- O que cada amortização evitou.
--
-- The saving is the difference between the interest the old tail would have
-- charged and the interest the rebuilt one does — a figure that only exists at
-- the moment of the write, because the old tail is replaced right after. Not
-- recording it meant the number showed up in the preview and then vanished.
--
-- Nullable on purpose: NULL means "amortisation registered before this was
-- computed", which is not the same as "saved nothing".

ALTER TABLE financing_amortizations
  ADD COLUMN IF NOT EXISTS interest_saved numeric(14,2),
  ADD COLUMN IF NOT EXISTS months_saved   integer;

COMMENT ON COLUMN financing_amortizations.interest_saved IS
  'Juros evitados, medidos contra o cronograma vigente na data. NULL = nao registrado.';
COMMENT ON COLUMN financing_amortizations.months_saved IS
  'Parcelas a menos no cronograma. NULL = nao registrado.';
