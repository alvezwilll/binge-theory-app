-- Binge Theory: foto de perfil na conta (rodar uma vez no Supabase > SQL Editor)
alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars public read" on storage.objects;
create policy "avatars public read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars own write" on storage.objects;
create policy "avatars own write" on storage.objects
  for insert with check (bucket_id = 'avatars' and auth.uid()::text = split_part(name, '.', 1));

drop policy if exists "avatars own update" on storage.objects;
create policy "avatars own update" on storage.objects
  for update using (bucket_id = 'avatars' and auth.uid()::text = split_part(name, '.', 1));
