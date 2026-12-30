begin;
-- Execute como administrador. Sem dono cadastrado o acesso permanece fechado.
create schema if not exists private;
revoke all on schema private from public;
create table private.yomi_owner (
  singleton boolean primary key default true check (singleton),
  email text not null check (email = lower(trim(email)))
);

alter table private.yomi_owner enable row level security;
revoke all on private.yomi_owner from public,anon,authenticated;
grant usage on schema private to authenticated;

create function private.is_yomi_owner() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists(
    select 1 from auth.users u
    join private.yomi_owner o on lower(u.email)=o.email
    join auth.identities i on i.user_id=u.id and i.provider='google'
    where u.id=auth.uid() and u.email_confirmed_at is not null
      and lower(i.identity_data->>'email')=o.email
      and (auth.jwt()->'app_metadata'->>'provider')='google'
  );
$$;
revoke all on function private.is_yomi_owner() from public,anon;
grant execute on function private.is_yomi_owner() to authenticated;
create function public.is_yomi_owner() returns boolean
language sql stable security invoker set search_path='' as $$
  select private.is_yomi_owner()
$$;
revoke all on function public.is_yomi_owner() from public,anon;
grant execute on function public.is_yomi_owner() to authenticated;
create policy profile_owner_gate on public.profiles as restrictive for all to authenticated
  using ((select public.is_yomi_owner())) with check ((select public.is_yomi_owner()));
create policy settings_owner_gate on public.user_settings as restrictive for all to authenticated
  using ((select public.is_yomi_owner())) with check ((select public.is_yomi_owner()));

-- Revisão atômica por conta para a biblioteca pessoal de pequeno porte.
create table public.personal_library (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null default 0 check(revision>=0),
  data jsonb not null default '{"items":[],"history":[]}'::jsonb
    check(jsonb_typeof(data->'items')='array' and jsonb_typeof(data->'history')='array'),
  updated_at timestamptz not null default now()
);
alter table public.personal_library enable row level security;
revoke all on public.personal_library from public,anon,authenticated;
grant select,insert,update on public.personal_library to authenticated;
create policy personal_access on public.personal_library for all to authenticated
  using ((select public.is_yomi_owner()) and (select auth.uid())=user_id)
  with check ((select public.is_yomi_owner()) and (select auth.uid())=user_id);
create function public.save_yomi(expected bigint, payload jsonb)
returns bigint language plpgsql security invoker set search_path='' as $$
declare new_revision bigint;
begin
  insert into public.personal_library(user_id) values(auth.uid()) on conflict do nothing;
  update public.personal_library set data=payload, revision=revision+1,updated_at=now()
    where user_id=auth.uid() and revision=expected returning revision into new_revision;
  return new_revision;
end;
$$;
revoke all on function public.save_yomi(bigint,jsonb) from public,anon;
grant execute on function public.save_yomi(bigint,jsonb) to authenticated;
commit;
