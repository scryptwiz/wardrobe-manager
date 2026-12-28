alter table public.profiles
  add column skin_tone text check (skin_tone in ('fair', 'light', 'medium', 'tan', 'deep', 'rich')),
  add column undertone text check (undertone in ('warm', 'cool', 'neutral')),
  add column style text check (style in ('classic', 'minimal', 'bold', 'relaxed'));

alter table public.items
  add column fit text check (fit in ('slim', 'regular', 'relaxed')),
  add column length text check (length in ('short', 'regular', 'long')),
  add column pattern text check (pattern in ('solid', 'striped', 'checked', 'printed'));

create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  type text not null check (type in ('casual', 'work', 'date', 'party', 'wedding', 'church', 'formal', 'sport')),
  starts_at timestamptz not null,
  location text check (location is null or char_length(location) between 1 and 120),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  setting text not null check (setting in ('indoor', 'outdoor')),
  indoor_climate text check (indoor_climate in ('strong_ac', 'mild_ac', 'no_ac')),
  formality smallint not null check (formality between 1 and 5),
  temperature_override numeric(4, 1) check (temperature_override between -30 and 50),
  temperature_c numeric(4, 1) not null check (temperature_c between -60 and 60),
  temperature_source text not null check (temperature_source in ('manual', 'forecast', 'indoor', 'default')),
  rain_chance smallint check (rain_chance between 0 and 100),
  notes text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index events_user_id_starts_at_idx on public.events (user_id, starts_at desc);
create trigger events_set_updated_at before update on public.events
  for each row execute function public.set_updated_at();

create table public.outfits (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  event_id bigint not null,
  rank smallint not null check (rank between 1 and 3),
  score smallint not null check (score between 0 and 100),
  reason text not null,
  -- Superseded outfits stay so their feedback keeps informing later suggestions.
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (event_id, user_id) references public.events (id, user_id) on delete cascade
);

create index outfits_event_id_user_id_idx on public.outfits (event_id, user_id);
create index outfits_user_id_idx on public.outfits (user_id);

create table public.outfit_items (
  outfit_id bigint not null references public.outfits (id) on delete cascade,
  item_id bigint not null references public.items (id) on delete cascade,
  position smallint not null,
  primary key (outfit_id, item_id)
);

create index outfit_items_item_id_idx on public.outfit_items (item_id);

create table public.feedback (
  outfit_id bigint primary key,
  user_id uuid not null,
  verdict text check (verdict in ('liked', 'rejected')),
  worn_at timestamptz,
  updated_at timestamptz not null default now(),
  foreign key (outfit_id, user_id) references public.outfits (id, user_id) on delete cascade
);

create index feedback_user_id_idx on public.feedback (user_id);
create trigger feedback_set_updated_at before update on public.feedback
  for each row execute function public.set_updated_at();
