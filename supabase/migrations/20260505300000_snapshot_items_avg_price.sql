-- Guarded because the hosted project applied this same change earlier, under
-- its own version (20260505051053), and that migration is now recorded here too — so on
-- a fresh database this one runs second and must be a no-op.

ALTER TABLE investment_snapshot_items ADD COLUMN IF NOT EXISTS avg_price numeric(14,4);
