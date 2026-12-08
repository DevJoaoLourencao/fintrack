-- O que foi financiado, e os papéis que comprovam.
--
-- Um financiamento imobiliário e um veicular compartilham toda a aritmética e
-- quase nada da ficha: um tem matrícula e endereço, o outro placa e chassi.
-- Em vez de espalhar uma dúzia de colunas nulas pela tabela, a ficha vive num
-- `item` jsonb, discriminado por `kind` — o domínio modela isso como union e
-- o banco não precisa saber a diferença.

ALTER TABLE financings
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'outro',
  ADD COLUMN IF NOT EXISTS item jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'financings_kind_check'
  ) THEN
    ALTER TABLE financings
      ADD CONSTRAINT financings_kind_check CHECK (kind IN ('imovel', 'veiculo', 'outro'));
  END IF;
END $$;

COMMENT ON COLUMN financings.item IS
  'Ficha do bem financiado, no formato que `kind` determina (ver src/domain/financing.ts).';

-- ── documentos e comprovantes ───────────────────────────────────────────────
-- A linha guarda os metadados; o arquivo vive no Storage sob
-- <user_id>/<financing_id>/<uuid>.<ext>, que é o caminho em que as policies do
-- bucket se apoiam para isolar um usuário do outro.

CREATE TABLE IF NOT EXISTS financing_documents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  financing_id uuid NOT NULL REFERENCES financings(id) ON DELETE CASCADE,
  /** Caminho no bucket; único, porque é a identidade do arquivo. */
  path         text NOT NULL UNIQUE,
  /** Nome original, para exibir e para o download. */
  name         text NOT NULL,
  size_bytes   bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  mime_type    text,
  category     text NOT NULL DEFAULT 'documento'
    CHECK (category IN ('comprovante', 'contrato', 'documento', 'foto')),
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE financing_documents ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'financing_documents'
  ) THEN
    CREATE POLICY "users_own_financing_documents" ON financing_documents FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS financing_documents_user_id_idx
  ON financing_documents (user_id);
CREATE INDEX IF NOT EXISTS financing_documents_financing_idx
  ON financing_documents (financing_id, created_at DESC);

-- ── bucket privado ──────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'financing-docs',
  'financing-docs',
  false,
  10485760, -- 10 MB
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- O primeiro segmento do caminho é o dono do arquivo, e é só isso que separa
-- um usuário do outro dentro do bucket.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'users_own_financing_docs'
  ) THEN
    CREATE POLICY "users_own_financing_docs" ON storage.objects FOR ALL TO authenticated
      USING (
        bucket_id = 'financing-docs'
        AND (storage.foldername(name))[1] = auth.uid()::text
      )
      WITH CHECK (
        bucket_id = 'financing-docs'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;
