-- Tirar `anon` das funcoes de escrita de financiamento.
--
-- A migration anterior revogava de PUBLIC, o que nao surtiu efeito: o Supabase
-- tem ALTER DEFAULT PRIVILEGES concedendo EXECUTE a anon, authenticated e
-- service_role *diretamente* em toda funcao nova. Revogar de PUBLIC nao toca
-- num grant explicito, entao `anon=EXECUTE` continuou de pe. Verificado em
-- information_schema.routine_privileges depois de aplicar a 20261207145349.
--
-- Na pratica as policies ja barravam: com auth.uid() nulo o insert viola o
-- NOT NULL de user_id, e o USING das policies (`user_id = auth.uid()`) nunca
-- e verdadeiro, entao nenhuma linha fica visivel nem deletavel. Mas depender
-- disso deixa a intencao so no comentario; aqui ela passa a estar no catalogo.
--
-- `authenticated` continua com EXECUTE nos tres helpers de proposito. Esconder
-- deles exigiria tornar os tres pontos de entrada SECURITY DEFINER, e o
-- desenho escolheu INVOKER justamente para as policies seguirem autoritativas.
-- E nao concede nada novo: chamar `financing_apply_tail` na mao permite
-- escrever um schedule torto no proprio financiamento, que e exatamente o que
-- um UPDATE direto na tabela via PostgREST ja permite. O que ela nao permite,
-- nem chamada direta, e apagar um pagamento — o DO UPDATE nao lista as colunas
-- de pagamento, e e essa a garantia que importa.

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
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', fn);
  END LOOP;
END $$;
