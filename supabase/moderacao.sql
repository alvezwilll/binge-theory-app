-- Binge Theory — moderação (denúncias e bloqueios)
-- Rodar uma única vez no Supabase: SQL Editor → colar tudo → Run.
-- Sem isto o app continua funcionando (denúncia/bloqueio valem só no aparelho);
-- com isto, denúncias chegam ao banco e bloqueios sincronizam entre aparelhos.

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete cascade,
  kind text not null check (kind in ('comment', 'list', 'profile')),
  target_id text,
  target_user_id uuid,
  reason text,
  created_at timestamptz default now()
);

create table if not exists public.blocks (
  blocker_id uuid references auth.users(id) on delete cascade,
  blocked_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (blocker_id, blocked_id)
);

alter table public.reports enable row level security;
alter table public.blocks enable row level security;

-- Denúncia: usuário logado só insere a própria; leitura só pelo painel (service role).
drop policy if exists "reports insert own" on public.reports;
create policy "reports insert own" on public.reports
  for insert with check (auth.uid() = reporter_id);

-- Bloqueio: cada usuário vê e gere só os próprios bloqueios.
drop policy if exists "blocks own" on public.blocks;
create policy "blocks own" on public.blocks
  for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);
