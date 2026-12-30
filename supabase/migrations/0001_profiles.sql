begin;
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 120),
  created_at timestamptz not null default now()
);
create table public.user_settings (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  theme text not null default 'paper' check (theme in ('paper','ink','system')),
  locale text not null default 'pt-BR'
);
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
revoke all on public.profiles, public.user_settings from anon, public, authenticated;
grant select, insert, update on public.profiles, public.user_settings to authenticated;
create policy own_profile on public.profiles for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_settings on public.user_settings for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
commit;
