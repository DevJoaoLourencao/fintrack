-- Leitura do bucket pelos usuarios autenticados.
--
-- `storage.buckets` tem RLS ligado e nenhuma policy, entao nada no banco
-- autoriza um usuario a enxergar o bucket. Na pratica o servidor de Storage
-- resolve o bucket com credencial propria e so as policies de `objects`
-- decidem o acesso aos arquivos — mas um SELECT explicito e barato e remove a
-- unica causa de um "Bucket not found" que nao daria para diagnosticar pela
-- interface. Fica restrito ao bucket deste modulo.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'buckets'
      AND policyname = 'read_financing_docs_bucket'
  ) THEN
    CREATE POLICY "read_financing_docs_bucket" ON storage.buckets FOR SELECT TO authenticated
      USING (id = 'financing-docs');
  END IF;
END $$;
