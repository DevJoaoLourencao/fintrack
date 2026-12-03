-- Seguros e taxas cobrados junto da parcela.
--
-- A parcela que o banco debita é amortização + juros + MIP/DFI + taxa de
-- administração. Só os dois primeiros amortizam a dívida, então os encargos
-- ficam no contrato e entram apenas no total exibido — somá-los ao schedule
-- faria o saldo devedor cair mais rápido do que cai de verdade.

ALTER TABLE financings
  ADD COLUMN IF NOT EXISTS monthly_charges numeric(14,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'financings_monthly_charges_check'
  ) THEN
    ALTER TABLE financings
      ADD CONSTRAINT financings_monthly_charges_check CHECK (monthly_charges >= 0);
  END IF;
END $$;

COMMENT ON COLUMN financings.monthly_charges IS
  'Seguros (MIP/DFI) e taxas cobrados com a parcela, fora do calculo de amortizacao.';
