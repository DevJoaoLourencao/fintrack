-- Reescrever um schedule e registrar o evento numa transacao so.
--
-- Criar um financiamento, amortizar e atualizar pelo extrato eram tres
-- round-trips cada um, sem transacao: o servico escrevia o schedule, podava a
-- cauda e inseria o evento, compensando a mao quando o ultimo passo falhava.
-- Duas coisas davam errado.
--
-- A primeira: a compensacao cobria so o insert do evento. Se a poda falhava, o
-- servico saia com a cauda ja reescrita e as linhas antigas depois dela ainda
-- em aberto — exatamente o estado que a poda existe para evitar — e sem nenhum
-- evento explicando o prazo encurtado. E `restoreTail` engolia os proprios
-- erros, entao uma compensacao que falhasse era invisivel.
--
-- A segunda, e pior: o upsert gravava `paid`, `paid_at` e `paid_amount` em toda
-- linha que escrevia. A cauda gerada e contigua a partir de `from_number`, mas
-- "em aberto" nao e — qualquer parcela pode ser paga ou ter o pagamento
-- desfeito pela tabela. Com a 8, 9 e 10 pagas e a 7 reaberta, amortizar a
-- partir da 7 gerava 7, 8, 9, 10... e o upsert apagava tres pagamentos de
-- verdade, sem erro nenhum na tela.
--
-- Dai as duas defesas aqui. `ON CONFLICT DO UPDATE` nao lista as colunas de
-- pagamento, entao esse caminho nao tem como apagar um pagamento nem se o
-- guard falhar; e o guard recusa a operacao inteira quando existe parcela paga
-- a partir de `from_number`, porque num schedule com buraco a aritmetica nao
-- quer dizer nada: o saldo projetado para a 7 ignora que a 8, 9 e 10 ja sairam.
--
-- As duas juntas tambem fecham a corrida que o guard sozinho deixaria: em READ
-- COMMITTED o SELECT dele nao trava nada, entao um pagamento registrado logo
-- depois ainda cairia dentro da reescrita. O upsert nao mexer nas colunas de
-- pagamento e o que garante que, nesse caso, o pagamento sobrevive.
--
-- As funcoes sao SECURITY INVOKER (o default) de proposito: as policies
-- continuam sendo a guarda autoritativa, como no resto do app. O schedule
-- continua sendo gerado por `lib/financingUtils.ts` e chega aqui pronto, em
-- jsonb — a aritmetica tem uma fonte so, e ela nao e o banco.

-- ── guard ───────────────────────────────────────────────────────────────────
-- Pago depois do inicio da cauda significa schedule com buraco: recusa.
CREATE OR REPLACE FUNCTION financing_assert_open_tail(
  p_financing_id uuid,
  p_from_number  integer
) RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_paid integer[];
BEGIN
  SELECT array_agg(number ORDER BY number) INTO v_paid
  FROM financing_installments
  WHERE financing_id = p_financing_id
    AND paid
    AND number >= p_from_number;

  IF v_paid IS NOT NULL THEN
    RAISE EXCEPTION
      'FINANCING_PAID_IN_TAIL: parcelas pagas a partir da %: %',
      p_from_number, array_to_string(v_paid, ', ')
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

COMMENT ON FUNCTION financing_assert_open_tail(uuid, integer) IS
  'Recusa reescrever a cauda quando existe parcela paga a partir de from_number.';

-- ── reescrita da cauda ──────────────────────────────────────────────────────
-- `p_last_number` nulo nao poda nada: e o caso da criacao, em que o schedule
-- inteiro acabou de ser gerado e nao existe cauda anterior para sobrar.
CREATE OR REPLACE FUNCTION financing_apply_tail(
  p_financing_id uuid,
  p_rows         jsonb,
  p_last_number  integer
) RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- As colunas de pagamento ficam fora do DO UPDATE de proposito: reescrever o
  -- schedule nao e um caminho por onde um pagamento possa desaparecer.
  INSERT INTO financing_installments (
    user_id, financing_id, number, due_date,
    amount, interest, principal, balance_after
  )
  SELECT
    auth.uid(),
    p_financing_id,
    (r->>'number')::integer,
    (r->>'due_date')::date,
    (r->>'amount')::numeric,
    (r->>'interest')::numeric,
    (r->>'principal')::numeric,
    (r->>'balance_after')::numeric
  FROM jsonb_array_elements(COALESCE(p_rows, '[]'::jsonb)) AS r
  ON CONFLICT (financing_id, number) DO UPDATE SET
    due_date      = EXCLUDED.due_date,
    amount        = EXCLUDED.amount,
    interest      = EXCLUDED.interest,
    principal     = EXCLUDED.principal,
    balance_after = EXCLUDED.balance_after;

  -- Encurtar o prazo deixa uma cauda que o schedule novo nao alcanca, e ela
  -- seguiria aparecendo como devida. Linha paga nunca entra nisso.
  IF p_last_number IS NOT NULL THEN
    DELETE FROM financing_installments
    WHERE financing_id = p_financing_id
      AND NOT paid
      AND number > p_last_number;
  END IF;
END;
$$;

COMMENT ON FUNCTION financing_apply_tail(uuid, jsonb, integer) IS
  'Grava a cauda gerada e poda o que sobrou dela, sem tocar em linha paga.';

-- ── dono ────────────────────────────────────────────────────────────────────
-- As policies ja limitam o SELECT ao proprio usuario, entao nao encontrar a
-- linha e a mesma coisa que ela nao ser dele.
CREATE OR REPLACE FUNCTION financing_assert_owned(p_financing_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM financings WHERE id = p_financing_id) THEN
    RAISE EXCEPTION 'FINANCING_NOT_FOUND: financiamento inexistente ou de outro usuario'
      USING ERRCODE = 'no_data_found';
  END IF;
END;
$$;

-- ── criar contrato + schedule ───────────────────────────────────────────────
-- Um financiamento sem parcelas e ilegivel em toda tela, e era o servico que
-- apagava o contrato quando o insert do schedule falhava — com o delete sem
-- verificacao, entao um delete que falhasse deixava justamente o orfao que a
-- compensacao existia para evitar. Aqui as duas escritas sao uma.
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
    monthly_rate, total_installments, first_due_date, monthly_charges, notes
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
    p_financing->>'notes'
  )
  RETURNING id INTO v_id;

  PERFORM financing_apply_tail(v_id, p_rows, NULL);

  RETURN QUERY SELECT * FROM public.financings WHERE id = v_id;
END;
$$;

COMMENT ON FUNCTION create_financing_with_schedule(jsonb, jsonb) IS
  'Cria o contrato e todo o seu schedule numa transacao — nunca um sem o outro.';

-- ── amortizacao ─────────────────────────────────────────────────────────────
-- O que a amortizacao economizou so da para medir no momento da escrita, com
-- as duas caudas em maos, entao `interest_saved` e `months_saved` chegam
-- medidos pelo servico e sao gravados como vieram.
CREATE OR REPLACE FUNCTION amortize_financing(
  p_financing_id   uuid,
  p_rows           jsonb,
  p_last_number    integer,
  p_amount         numeric,
  p_effect         text,
  p_applied_at     date,
  p_from_number    integer,
  p_interest_saved numeric,
  p_months_saved   integer,
  p_notes          text
) RETURNS uuid
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  PERFORM financing_assert_owned(p_financing_id);
  PERFORM financing_assert_open_tail(p_financing_id, p_from_number);
  PERFORM financing_apply_tail(p_financing_id, p_rows, p_last_number);

  INSERT INTO financing_amortizations (
    user_id, financing_id, amount, effect, applied_at,
    from_number, interest_saved, months_saved, notes
  )
  VALUES (
    auth.uid(), p_financing_id, p_amount, p_effect, p_applied_at,
    p_from_number, p_interest_saved, p_months_saved, p_notes
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

COMMENT ON FUNCTION amortize_financing IS
  'Reescreve a cauda e registra a amortizacao numa transacao so.';

-- ── atualizacao pelo extrato ────────────────────────────────────────────────
-- Nao e pagamento: reancora a projecao no saldo que o banco informa e nunca
-- toca no total ja pago.
CREATE OR REPLACE FUNCTION sync_financing_balance(
  p_financing_id uuid,
  p_rows         jsonb,
  p_last_number  integer,
  p_balance      numeric,
  p_previous     numeric,
  p_term_months  integer,
  p_applied_at   date,
  p_from_number  integer,
  p_notes        text
) RETURNS uuid
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  PERFORM financing_assert_owned(p_financing_id);
  PERFORM financing_assert_open_tail(p_financing_id, p_from_number);
  PERFORM financing_apply_tail(p_financing_id, p_rows, p_last_number);

  INSERT INTO financing_balance_updates (
    user_id, financing_id, balance, previous, term_months,
    applied_at, from_number, notes
  )
  VALUES (
    auth.uid(), p_financing_id, p_balance, p_previous, p_term_months,
    p_applied_at, p_from_number, p_notes
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

COMMENT ON FUNCTION sync_financing_balance IS
  'Reancora a cauda no saldo do extrato e registra a atualizacao numa transacao so.';

-- ── quem pode chamar ────────────────────────────────────────────────────────
-- Funcao nova nasce com EXECUTE para PUBLIC, o que deixaria `anon` chegar nas
-- escritas com auth.uid() nulo. As policies barrariam, mas o erro sairia como
-- violacao de NOT NULL em vez de falta de permissao.
DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'financing_assert_open_tail(uuid, integer)',
    'financing_apply_tail(uuid, jsonb, integer)',
    'financing_assert_owned(uuid)',
    'create_financing_with_schedule(jsonb, jsonb)',
    'amortize_financing(uuid, jsonb, integer, numeric, text, date, integer, numeric, integer, text)',
    'sync_financing_balance(uuid, jsonb, integer, numeric, numeric, integer, date, integer, text)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END $$;
