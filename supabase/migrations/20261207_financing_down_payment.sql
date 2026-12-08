-- A entrada dada no financiamento.
--
-- `principal` e o valor financiado, ja descontada a entrada: e dele que o
-- schedule e gerado. A entrada nunca entrou em lugar nenhum, e por isso duas
-- contas sairam erradas desde sempre — o total desembolsado, que ignorava o
-- maior desembolso unico do contrato, e o custo final, que dizia quanto as
-- parcelas custam em vez de quanto o bem custou.
--
-- Ela nao toca no schedule, entao e editavel depois do fato, como
-- `monthly_charges` — e diferente de principal, prazo e taxa, que geraram
-- cada linha e por isso sao imutaveis.

ALTER TABLE financings
  ADD COLUMN IF NOT EXISTS down_payment numeric(14,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'financings_down_payment_check'
  ) THEN
    ALTER TABLE financings
      ADD CONSTRAINT financings_down_payment_check CHECK (down_payment >= 0);
  END IF;
END $$;

COMMENT ON COLUMN financings.down_payment IS
  'Entrada paga no ato. Fora do principal e fora do schedule; entra no total desembolsado e no custo final.';

-- A funcao de criacao le uma allowlist de chaves do jsonb, entao a coluna nova
-- precisa ser lida ali ou nunca chega gravada.
CREATE OR REPLACE FUNCTION create_financing_with_schedule(
  p_financing jsonb,
  p_rows      jsonb
) RETURNS SETOF public.financings
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO financings (
    user_id, description, kind, item, lender, system, principal,
    monthly_rate, total_installments, first_due_date, monthly_charges,
    down_payment, notes
  )
  VALUES (
    auth.uid(),
    p_financing->>'description',
    COALESCE(p_financing->>'kind', 'outro'),
    CASE WHEN jsonb_typeof(p_financing->'item') = 'object'
      THEN p_financing->'item' END,
    p_financing->>'lender',
    COALESCE(p_financing->>'system', 'price'),
    (p_financing->>'principal')::numeric,
    (p_financing->>'monthly_rate')::numeric,
    (p_financing->>'total_installments')::integer,
    (p_financing->>'first_due_date')::date,
    COALESCE((p_financing->>'monthly_charges')::numeric, 0),
    COALESCE((p_financing->>'down_payment')::numeric, 0),
    p_financing->>'notes'
  )
  RETURNING id INTO v_id;

  PERFORM financing_apply_tail(v_id, p_rows, NULL);

  RETURN QUERY SELECT * FROM public.financings WHERE id = v_id;
END;
$$;
