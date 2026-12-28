create table public.outfit_previews (
  id bigint generated always as identity primary key,
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  -- Hash of the photos used, so the same outfit on the same person is generated once.
  cache_key text not null,
  source_paths text[] not null,
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  photo_path text check (photo_path is null or starts_with(photo_path, user_id::text || '/previews/')),
  error text,
  attempt uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, cache_key),
  check (status <> 'ready' or photo_path is not null)
);

create index outfit_previews_source_paths_idx on public.outfit_previews using gin (source_paths);
create trigger outfit_previews_set_updated_at before update on public.outfit_previews
  for each row execute function public.set_updated_at();
