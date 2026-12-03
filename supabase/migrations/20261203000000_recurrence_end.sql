-- Where a recurrence stops.
--
-- "Este e próximos" on a lançamento recorrente/assinatura deletes the
-- installments from that month on but keeps the transaction row, because the
-- preserved history still points at it. `useEnsureRecurring` then saw a
-- recurring transaction whose last installment sat in the past — exactly the
-- shape of an account that went unused — and dutifully refilled 12 months, so
-- the deleted charge came back on the next page load.
--
-- This column records the end, so the auto-extension (and the assinaturas
-- list) can tell "ended here" apart from "running behind".

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS recurrence_ends_at date;

COMMENT ON COLUMN transactions.recurrence_ends_at IS
  'First month NOT covered by the recurrence. NULL = open-ended.';

-- Backfill for recurrences truncated before this column existed: a recurring
-- transaction with no installment in the current month or later was either cut
-- by "este e próximos" or belongs to an account unused for months. Marking it
-- as ended just after its last installment stops the refill loop for the
-- former; drop this statement if you would rather let the latter fill back in.
UPDATE transactions t
SET recurrence_ends_at = (
  SELECT (max(i.due_date) + interval '1 month')::date
  FROM installments i
  WHERE i.transaction_id = t.id
)
WHERE t.is_recurring
  AND t.recurrence_ends_at IS NULL
  AND EXISTS (SELECT 1 FROM installments i WHERE i.transaction_id = t.id)
  AND NOT EXISTS (
    SELECT 1 FROM installments i
    WHERE i.transaction_id = t.id
      AND i.due_date >= date_trunc('month', current_date)
  );
