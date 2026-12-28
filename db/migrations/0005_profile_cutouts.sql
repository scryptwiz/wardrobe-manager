alter table public.profiles
  add column face_cutout boolean not null default false,
  add column body_cutout boolean not null default false;
