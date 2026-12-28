create table public.profiles (
  id uuid primary key references neon_auth."user" (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  face_photo_path text not null check (starts_with(face_photo_path, id::text || '/profile/')),
  body_photo_path text not null check (starts_with(body_photo_path, id::text || '/profile/')),
  height_cm numeric(5, 1) check (height_cm between 50 and 260),
  chest_cm numeric(5, 1) check (chest_cm between 30 and 250),
  waist_cm numeric(5, 1) check (waist_cm between 30 and 250),
  hip_cm numeric(5, 1) check (hip_cm between 30 and 250),
  onboarded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.items (
  id bigint generated always as identity primary key,
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  name text check (name is null or (name = btrim(name) and char_length(name) between 1 and 80)),
  category text not null check (category in ('top', 'bottom', 'shoes', 'outer_layer', 'one_piece')),
  colour text check (colour is null or char_length(colour) between 1 and 40),
  formality smallint check (formality between 1 and 5),
  warmth smallint check (warmth between 1 and 5),
  rain_safe boolean not null default false,
  status text not null default 'clean' check (status in ('clean', 'laundry')),
  front_photo_path text not null check (starts_with(front_photo_path, user_id::text || '/items/')),
  back_photo_path text not null check (starts_with(back_photo_path, user_id::text || '/items/')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index items_user_id_name_key on public.items (user_id, lower(name)) where name is not null;
create index items_user_id_created_at_idx on public.items (user_id, created_at desc);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger items_set_updated_at before update on public.items
  for each row execute function public.set_updated_at();
