-- personal_assets
--
-- Applied straight to the hosted project as migration 20260429011135 and never
-- written down here, which is what left `supabase db push` refusing to run:
-- the remote history carried versions with no local file. This is the SQL the
-- history recorded, with IF NOT EXISTS / policy guards added where a sibling
-- migration covers the same ground, so the whole sequence still replays on a
-- fresh database.

create table if not exists personal_assets (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  category     text not null,
  purchase_value numeric(12, 2) not null default 0,
  current_value  numeric(12, 2) null,
  notes        text null,
  created_at   timestamptz not null default now()
);

alter table personal_assets enable row level security;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'personal_assets'
  ) THEN
    create policy "Users manage own personal assets"
      on personal_assets
      for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  END IF;
END $$;
