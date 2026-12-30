begin;
-- Uma linha por obra. Eventos, episódios e arquivos ficam em tabelas próprias.
create table public.yomi_entries (
  user_id uuid references auth.users on delete cascade,
  entry_id text not null,
  position integer not null,
  kind text not null check (kind in ('anime','manga')),
  title text not null check (length(trim(title)) between 1 and 500),
  status smallint not null check (status between 0 and 5),
  favorite boolean not null,
  score smallint not null check (score between 0 and 10),
  extra jsonb not null,
  primary key(user_id,entry_id)
);
create table public.yomi_episodes (
  user_id uuid, entry_id text, number integer check (number between 1 and 50000),
  primary key(user_id,entry_id,number),
  foreign key(user_id,entry_id) references public.yomi_entries on delete cascade
);
create table public.yomi_volumes (
  user_id uuid,entry_id text, file_id text,position integer not null,
  metadata jsonb not null,
  primary key(user_id,entry_id,file_id),
  foreign key(user_id,entry_id) references public.yomi_entries on delete cascade
);
create table public.yomi_collections (
  user_id uuid,entry_id text, name text check (length(trim(name)) between 1 and 80),
  primary key(user_id,entry_id,name),
  foreign key(user_id,entry_id) references public.yomi_entries on delete cascade
);
create table public.yomi_events (
  user_id uuid references auth.users on delete cascade,position integer,
  entry_id text not null, happened bigint not null, event jsonb not null,
  primary key(user_id,position)
);
do $$
declare t text;
begin
  foreach t in array array['yomi_entries','yomi_episodes','yomi_volumes','yomi_collections','yomi_events'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy only_owner on public.%I for select to authenticated using ((select auth.uid())=user_id and (select public.is_yomi_owner()))',t);
  end loop;
end $$;
revoke insert,update on public.personal_library from authenticated;

create function private.yomi_split(owner_id uuid, payload jsonb)
returns void language plpgsql set search_path='' as $$
begin
  if jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_typeof(payload->'history') is distinct from 'array'
      then raise exception 'Biblioteca inválida'; end if;
  delete from public.yomi_entries where user_id=owner_id;
  delete from public.yomi_events where user_id=owner_id;
  insert into public.yomi_entries
    select owner_id, j->>'id', pos, j->>'kind', j->>'title',(j->>'status')::smallint,
      (j->>'favorite')::boolean,(j->>'score')::smallint,
      j - array['id','kind','title','status','favorite','score','volumes','episodes','collections']
    from jsonb_array_elements(payload->'items') with ordinality as items(j,pos);
  insert into public.yomi_episodes
    select owner_id, j->>'id', ep::int from jsonb_array_elements(payload->'items') j,
      lateral jsonb_array_elements_text(j->'episodes') ep;
  insert into public.yomi_volumes
    select owner_id, j->>'id', v->>'id', pos,v from jsonb_array_elements(payload->'items') j,
      lateral jsonb_array_elements(j->'volumes') with ordinality as f(v,pos);
  insert into public.yomi_collections
    select distinct owner_id, j->>'id', c from jsonb_array_elements(payload->'items') j,
      lateral jsonb_array_elements_text(j->'collections') c;
  insert into public.yomi_events
    select owner_id,pos,j->>'id', (j->>'time')::bigint, j from jsonb_array_elements(payload->'history') with ordinality as events(j,pos);
end;
$$;
revoke all on function private.yomi_split(uuid,jsonb) from public, anon, authenticated;

select private.yomi_split(user_id,data) from public.personal_library;
update public.personal_library set data=data||'{"items":[],"history":[]}'::jsonb;

create function private.save_yomi(expected bigint,payload jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare new_revision bigint; owner_id uuid:=auth.uid();
begin
  if owner_id is null or not public.is_yomi_owner() then raise insufficient_privilege; end if;
  insert into public.personal_library(user_id) values(owner_id) on conflict do nothing;
  update public.personal_library set revision=revision+1,updated_at=now(),
    data=payload||'{"items":[],"history":[]}'::jsonb
    where user_id=owner_id and revision=expected returning revision into new_revision;
  if new_revision is null then return null; end if;
  perform private.yomi_split(owner_id,payload);
  insert into public.profiles(user_id,display_name)
    values(owner_id,left(auth.jwt()->'user_metadata'->>'full_name',120))
    on conflict(user_id) do update set display_name=excluded.display_name;
  insert into public.user_settings(user_id,theme)
    values(owner_id,coalesce(payload->>'theme','paper'))
    on conflict(user_id) do update set theme=excluded.theme;
  return new_revision;
end $$;
revoke all on function private.save_yomi(bigint,jsonb) from public,anon;
grant execute on function private.save_yomi(bigint,jsonb) to authenticated;
create or replace function public.save_yomi(expected bigint,payload jsonb)
returns bigint language sql security invoker set search_path='' as $$
  select private.save_yomi(expected,payload)
$$;
revoke all on function public.save_yomi(bigint,jsonb) from public,anon;
grant execute on function public.save_yomi(bigint,jsonb) to authenticated;
create function public.load_yomi() returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('revision',p.revision,'data',p.data||jsonb_build_object(
    'items',coalesce((select jsonb_agg(e.extra||jsonb_build_object(
      'id',e.entry_id,'kind',e.kind,'title',e.title,'status',e.status,'favorite',e.favorite,'score',e.score,
      'episodes',coalesce((select jsonb_agg(number order by number) from public.yomi_episodes x where x.user_id=p.user_id and x.entry_id=e.entry_id),'[]'),
      'volumes',coalesce((select jsonb_agg(metadata order by position) from public.yomi_volumes v where v.user_id=p.user_id and v.entry_id=e.entry_id),'[]'),
      'collections',coalesce((select jsonb_agg(name order by name) from public.yomi_collections c where c.user_id=p.user_id and c.entry_id=e.entry_id),'[]')
    ) order by e.position) from public.yomi_entries e where e.user_id=p.user_id),'[]'),
    'history',coalesce((select jsonb_agg(event order by position) from public.yomi_events a where a.user_id=p.user_id),'[]')
  )) from public.personal_library p where p.user_id=auth.uid()
$$;
revoke all on function public.load_yomi() from public,anon;
grant execute on function public.load_yomi() to authenticated;
commit;
