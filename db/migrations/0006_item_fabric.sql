alter table public.items
  add column fabric text check (fabric in ('cotton', 'denim', 'knit', 'linen', 'wool', 'leather', 'silk', 'synthetic'));
