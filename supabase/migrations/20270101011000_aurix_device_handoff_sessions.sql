create table if not exists public.aurix_device_handoffs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_device_id uuid not null references public.aurix_devices(id) on delete cascade,
  target_device_id uuid not null references public.aurix_devices(id) on delete cascade,
  track_id text,
  position_ms bigint not null default 0 check (position_ms >= 0),
  is_playing boolean not null default false,
  queue jsonb not null default '[]'::jsonb check (jsonb_typeof(queue) = 'array'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 minutes'),
  consumed_at timestamptz,
  check (source_device_id <> target_device_id)
);
create index if not exists aurix_device_handoffs_target_idx
  on public.aurix_device_handoffs(user_id,target_device_id,expires_at desc);
alter table public.aurix_device_handoffs enable row level security;
drop policy if exists aurix_device_handoffs_select on public.aurix_device_handoffs;
create policy aurix_device_handoffs_select on public.aurix_device_handoffs
  for select to authenticated using (user_id = auth.uid());
