-- Binge Theory — Perfil público de outro usuário
-- Rodar UMA vez no Supabase: SQL Editor → colar tudo → Run.
--
-- O que isto faz:
-- 1) Garante leitura pública de profiles, activity, comments e lists
--    públicas (busca de usuários, atividades recentes, contagem de
--    comentários e listas no perfil visitado). Escrita continua só
--    do próprio dono.
-- 2) Cria user_library_public(uid): devolve os títulos assistidos/
--    curtidos/favoritados/avaliados do usuário (id, tipo, título e
--    pôster) para as fileiras Séries/Filmes do perfil público.
--    Sem rodar este SQL, o app monta essas fileiras a partir da
--    atividade pública (funciona, mas pode ficar incompleta).

alter table public.profiles enable row level security;
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles
  for select using (true);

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
