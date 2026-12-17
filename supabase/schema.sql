-- Binge Theory — esquema inicial (Supabase/Postgres)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  bio text,
  instagram_handle text,
  created_at timestamptz default now()
);
create table if not exists public.user_titles (
  user_id uuid references auth.users(id) on delete cascade,
  tmdb_id int not null,
  media_type text check (media_type in ('movie','tv')),
  status text check (status in ('want','watching','watched','dropped','favorite')),
  rating int check (rating between 1 and 5),
  updated_at timestamptz default now(),
  primary key (user_id, tmdb_id, media_type)
);
create table if not exists public.episode_progress (
  user_id uuid references auth.users(id) on delete cascade,
  tmdb_id int not null,
  season int not null,
  episode int not null,
  watched_at timestamptz default now(),
  primary key (user_id, tmdb_id, season, episode)
);
create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  is_public boolean default true,
  created_at timestamptz default now()
);
create table if not exists public.list_items (
  list_id uuid references public.lists(id) on delete cascade,
  tmdb_id int not null,
  media_type text check (media_type in ('movie','tv')),
  primary key (list_id, tmdb_id, media_type)
);
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  tmdb_id int not null,
  media_type text check (media_type in ('movie','tv')),
  season int, episode int,
  body text not null,
  spoiler boolean default false,
  created_at timestamptz default now()
);
create table if not exists public.follows (
  follower_id uuid references auth.users(id) on delete cascade,
  following_id uuid references auth.users(id) on delete cascade,
  primary key (follower_id, following_id)
);
create table if not exists public.activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null,
  tmdb_id int, media_type text,
  payload jsonb default '{}',
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;
alter table public.user_titles enable row level security;
alter table public.episode_progress enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.activity enable row level security;
-- Leitura pública do social; escrita só do próprio utilizador.
create policy "profiles read" on public.profiles for select using (true);
create policy "profiles write own" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "user_titles own" on public.user_titles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "episodes own" on public.episode_progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "lists read public or own" on public.lists for select using (is_public or auth.uid() = user_id);
create policy "lists write own" on public.lists for insert with check (auth.uid() = user_id);
create policy "lists update own" on public.lists for update using (auth.uid() = user_id);
create policy "lists delete own" on public.lists for delete using (auth.uid() = user_id);
create policy "comments read" on public.comments for select using (true);
create policy "comments write own" on public.comments for insert with check (auth.uid() = user_id);
create policy "follows read" on public.follows for select using (true);
create policy "follows write own" on public.follows for all using (auth.uid() = follower_id) with check (auth.uid() = follower_id);
create policy "activity read" on public.activity for select using (true);
create policy "activity write own" on public.activity for insert with check (auth.uid() = user_id);
