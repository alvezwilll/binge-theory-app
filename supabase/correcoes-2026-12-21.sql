-- Binge Theory — correções 21/12/2026 (rodar UMA vez no Supabase:
-- SQL Editor → colar tudo → Run). Idempotente: pode rodar de novo.
--
-- Contexto: moderacao.sql e social-nivel-listas.sql JÁ foram rodados
-- (tabelas/RPC respondem) — não estão aqui de novo. O que falta:
--  1) perfil-publico: user_library_public (hoje responde 404) +
--     leitura pública de profiles/activity/comments/lists;
--  2) foto-perfil: coluna avatar_url + bucket avatars (hoje
--     NoSuchBucket) + policies de escrita/exclusão da própria foto;
--  3) policies DELETE próprias em comments/activity/reports (apagar
--     comentário no app só apaga no servidor com isto);
--  4) user_level_stats com teto razoável por série (defesa extra: a
--     correção principal é o app podar e reenviar o estado limpo;
--     depois do push limpo a RPC volta ao número real sozinha).

-- ===== 1) Perfil público =====
alter table public.profiles enable row level security;
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles
  for select using (true);
drop policy if exists "profiles write own" on public.profiles;
create policy "profiles write own" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

alter table public.activity enable row level security;
drop policy if exists "activity read" on public.activity;
create policy "activity read" on public.activity
  for select using (true);

alter table public.comments enable row level security;
drop policy if exists "comments read" on public.comments;
create policy "comments read" on public.comments
  for select using (true);

alter table public.lists enable row level security;
drop policy if exists "lists read public or own" on public.lists;
create policy "lists read public or own" on public.lists
  for select using (is_public or auth.uid() = user_id);
drop policy if exists "lists write own" on public.lists;
create policy "lists write own" on public.lists
  for insert with check (auth.uid() = user_id);
drop policy if exists "lists update own" on public.lists;
create policy "lists update own" on public.lists
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "lists delete own" on public.lists;
create policy "lists delete own" on public.lists
  for delete using (auth.uid() = user_id);

create or replace function public.user_library_public(uid uuid)
returns table (tmdb_id int, media_type text, title text,
               poster_path text, watched boolean)
language sql
security definer
set search_path = public
as $$
  select split_part(key, '-', 2)::int,
         split_part(key, '-', 1),
         value -> 'meta' ->> 'title',
         value -> 'meta' ->> 'poster_path',
         coalesce((value ->> 'watched')::boolean, false)
  from public.user_state, jsonb_each(state)
  where user_id = uid
    and key ~ '^(movie|tv)-[0-9]+$'
    and ((value ->> 'watched')::boolean is true
         or (value ->> 'favorite')::boolean is true
         or (value ->> 'liked')::boolean is true
         or value ? 'rating');
$$;
grant execute on function public.user_library_public(uuid) to anon, authenticated;

-- ===== 2) Foto de perfil (bucket avatars) =====
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists x_handle text;
alter table public.profiles add column if not exists bg_url text;
alter table public.profiles add column if not exists avatar_emoji text;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars public read" on storage.objects;
create policy "avatars public read" on storage.objects
  for select using (bucket_id = 'avatars');
drop policy if exists "avatars own write" on storage.objects;
create policy "avatars own write" on storage.objects
  for insert with check (bucket_id = 'avatars'
    and auth.uid()::text = split_part(name, '.', 1));
drop policy if exists "avatars own update" on storage.objects;
create policy "avatars own update" on storage.objects
  for update using (bucket_id = 'avatars'
    and auth.uid()::text = split_part(name, '.', 1));
drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars own delete" on storage.objects
  for delete using (bucket_id = 'avatars'
    and auth.uid()::text = split_part(name, '.', 1));

-- ===== 3) DELETE próprio: comments / activity / reports =====
drop policy if exists "comments delete own" on public.comments;
create policy "comments delete own" on public.comments
  for delete using (auth.uid() = user_id);
drop policy if exists "comments write own" on public.comments;
create policy "comments write own" on public.comments
  for insert with check (auth.uid() = user_id);

drop policy if exists "activity delete own" on public.activity;
create policy "activity delete own" on public.activity
  for delete using (auth.uid() = user_id);
drop policy if exists "activity write own" on public.activity;
create policy "activity write own" on public.activity
  for insert with check (auth.uid() = user_id);

-- reports: quem denunciou pode apagar a própria denúncia (exclusão de
-- conta). Leitura continua só pelo painel.
do $$
begin
  if to_regclass('public.reports') is not null then
    execute 'alter table public.reports enable row level security';
    execute 'drop policy if exists "reports delete own" on public.reports';
    execute 'create policy "reports delete own" on public.reports
             for delete using (auth.uid() = reporter_id)';
  end if;
  if to_regclass('public.blocks') is not null then
    execute 'alter table public.blocks enable row level security';
    execute 'drop policy if exists "blocks own" on public.blocks';
    execute 'create policy "blocks own" on public.blocks
             for all using (auth.uid() = blocker_id)
             with check (auth.uid() = blocker_id)';
  end if;
end $$;

-- ===== 4) user_level_stats com teto por série =====
-- Teto razoável: no máximo 2000 episódios contados por série e
-- episódio dentro de temporada 1..60 / número 1..200. Isto NÃO
-- substitui a limpeza do app (que valida contra o TMDB e reenvia o
-- estado podado); é só um freio para um blob sujo antigo não mostrar
-- 12.880 episódios no perfil público enquanto a limpeza não roda.
create or replace function public.user_level_stats(uid uuid)
returns table (xp int, episodes int, movies int, series int)
language plpgsql
security definer
set search_path = public
as $$
declare
  st jsonb;
  ep int := 0;
  mv int := 0;
  tv int := 0;
begin
  select state into st from public.user_state where user_id = uid;
  if st is not null then
    select coalesce(sum(least(cnt, 2000)), 0)::int into ep
    from (
      select split_part(key, '-', 2) as sid, count(*) as cnt
      from jsonb_each(st)
      where key ~ '^ep-[0-9]+-[1-9][0-9]*-[0-9]+$'
        and split_part(key, '-', 3)::int between 1 and 60
        and split_part(key, '-', 4)::int between 1 and 200
        and (value->>'watched')::boolean is true
      group by split_part(key, '-', 2)
    ) per_series;
    select
      count(*) filter (where key ~ '^movie-[0-9]+$'
                         and (value->>'watched')::boolean is true),
      count(*) filter (where key ~ '^tv-[0-9]+$'
                         and (value->>'watched')::boolean is true
                         and not exists (
                           select 1 from jsonb_each(st) e
                           where e.key like 'ep-' || split_part(key, '-', 2) || '-%'
                             and (e.value->>'watched')::boolean is true))
    into mv, tv
    from jsonb_each(st);
  else
    select count(*) into ep from public.episode_progress where user_id = uid;
    select count(*) into mv from public.user_titles
      where user_id = uid and media_type = 'movie' and status = 'watched';
    select count(*) into tv from public.user_titles ut
      where ut.user_id = uid and ut.media_type = 'tv' and ut.status = 'watched'
        and not exists (select 1 from public.episode_progress e
                        where e.user_id = uid and e.tmdb_id = ut.tmdb_id);
  end if;
  return query select (ep * 10 + mv * 25 + tv * 100), ep, mv, tv;
end;
$$;
grant execute on function public.user_level_stats(uuid) to anon, authenticated;

-- Pendência fora deste SQL (documentada, sem chave secreta no app):
-- excluir a conta apaga todos os dados, mas o registro em auth.users
-- só some com uma rota administrativa (Edge Function com service
-- role no servidor, nunca embutida no app).
-- Pendência do proxy TMDB: liberar /movie/{id}/recommendations,
-- /tv/{id}/recommendations e /collection/{id} na Edge Function
-- `tmdb` (hoje 400; o app degrada sem gastar a chamada).
