-- Binge Theory — Social: nível/ranking de outro usuário + listas públicas
-- Rodar UMA vez no Supabase: SQL Editor → colar tudo → Run.
-- Não expõe títulos nem o estado pessoal: a função devolve só totais
-- (episódios, filmes, séries) e o XP na mesma curva 1–100 do app
-- (episódio = 10 XP, filme = 25 XP, série inteira sem episódios = 100 XP).

-- 1) Itens de lista pública legíveis por qualquer pessoa logada/visitante;
--    escrita só pelo dono da lista.
alter table public.list_items enable row level security;
drop policy if exists "list_items read public or own" on public.list_items;
create policy "list_items read public or own" on public.list_items
  for select using (
    exists (select 1 from public.lists l
            where l.id = list_items.list_id
              and (l.is_public or l.user_id = auth.uid())));
drop policy if exists "list_items write own" on public.list_items;
create policy "list_items write own" on public.list_items
  for insert with check (
    exists (select 1 from public.lists l
            where l.id = list_items.list_id and l.user_id = auth.uid()));
drop policy if exists "list_items delete own" on public.list_items;
create policy "list_items delete own" on public.list_items
  for delete using (
    exists (select 1 from public.lists l
            where l.id = list_items.list_id and l.user_id = auth.uid()));

-- 2) Totais de nível de um usuário (agregado, sem revelar títulos).
--    Com teto por série (21/12): freio contra blob sujo antigo; a
--    limpeza de verdade é o app validar, podar e reenviar o estado.
--    Lê o estado sincronizado (user_state); se não houver, usa as
--    tabelas episode_progress/user_titles.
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
