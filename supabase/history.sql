begin;
set local lock_timeout='5s';

create table if not exists room_private.publications (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('initial','imported_previous','imported_current','publish','restore')),
  snapshot jsonb,
  published_at timestamptz,
  restored_from bigint references room_private.publications(id)
);
alter table room_private.publications enable row level security;
revoke all on room_private.publications from public, anon, authenticated;
alter table room_private.state
  add column if not exists active_publication_id bigint references room_private.publications(id),
  add column if not exists previous_publication_id bigint references room_private.publications(id);

-- Не меняем ни текущую расстановку, ни существующий черновик.
do $backfill$
declare
  s room_private.state;
  baseline_id bigint;
  prior_id bigint;
  current_id bigint;
begin
  select * into strict s from room_private.state where singleton for update;
  if s.active_publication_id is not null then return; end if;
  insert into room_private.publications(kind) values ('initial') returning id into baseline_id;
  if s.can_undo then
    prior_id:=baseline_id;
    if s.previous is not null then
      insert into room_private.publications(kind,snapshot) values ('imported_previous',s.previous) returning id into prior_id;
    end if;
  end if;
  current_id:=baseline_id;
  if s.published is not null then
    insert into room_private.publications(kind,snapshot) values ('imported_current',s.published) returning id into current_id;
  end if;
  update room_private.state set active_publication_id=current_id,previous_publication_id=prior_id where singleton;
end $backfill$;

create or replace function public.room_edit(action text, revision bigint, layout jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_state room_private.state;
  item text;
  pos jsonb;
  target_id bigint;
  new_id bigint;
  target_layout jsonb;
begin
  if not exists(select 1 from room_private.editors where uid=auth.uid()) then
    raise insufficient_privilege using message='forbidden';
  end if;
  select * into strict current_state from room_private.state where singleton for update;
  if action is distinct from 'read' then
    if revision is distinct from current_state.version then raise exception 'conflict'; end if;
    if action='save' then
      if jsonb_typeof(layout) is distinct from 'object' or
         layout - array['bed','chair','desk','wardrobe'] <> '{}'::jsonb then raise exception 'invalid layout'; end if;
      foreach item in array array['bed','chair','desk','wardrobe'] loop
        pos:=layout->item;
        if jsonb_typeof(pos) is distinct from 'object'
          or pos - array['x','z','angle'] <> '{}'::jsonb
          or jsonb_typeof(pos->'x') is distinct from 'number'
          or jsonb_typeof(pos->'z') is distinct from 'number'
          or jsonb_typeof(pos->'angle') is distinct from 'number'
          or (pos->>'x')::numeric not between 0 and 3.47
          or (pos->>'z')::numeric not between 0 and 3.18
          or abs((pos->>'angle')::numeric)>360 then raise exception 'invalid position'; end if;
      end loop;
      current_state.draft:=layout;
    elsif action='publish' and current_state.draft is not null then
      insert into room_private.publications(kind, snapshot, published_at)
        values ('publish', current_state.draft, now()) returning id into new_id;
      current_state.previous:=current_state.published;
      current_state.previous_publication_id:=current_state.active_publication_id;
      current_state.active_publication_id:=new_id;
      current_state.published:=current_state.draft;
      current_state.draft:=null;
      current_state.can_undo:=true;
    elsif action='rollback' and current_state.can_undo then
      insert into room_private.publications(kind, snapshot, published_at, restored_from)
        values ('restore', current_state.previous, now(), current_state.previous_publication_id) returning id into new_id;
      current_state.active_publication_id:=new_id;
      current_state.published:=current_state.previous;
      current_state.previous:=null;
      current_state.previous_publication_id:=null;
      current_state.can_undo:=false;
    elsif action='restore' then
      if jsonb_typeof(layout) is distinct from 'object' or layout - 'id' <> '{}'::jsonb
         or jsonb_typeof(layout->'id') is distinct from 'number'
         or (layout->>'id') !~ '^[1-9][0-9]{0,15}$' then raise exception 'invalid version'; end if;
      target_id:=(layout->>'id')::bigint;
      select snapshot into target_layout from room_private.publications where id=target_id;
      if not found or target_id=current_state.active_publication_id then raise exception 'invalid version'; end if;
      insert into room_private.publications(kind, snapshot, published_at, restored_from)
        values ('restore', target_layout, now(), target_id) returning id into new_id;
      current_state.previous:=current_state.published;
      current_state.previous_publication_id:=current_state.active_publication_id;
      current_state.published:=target_layout;
      current_state.active_publication_id:=new_id;
      current_state.can_undo:=true;
    else raise exception 'invalid action';
    end if;
    update room_private.state set version=version+1,draft=current_state.draft,
      published=current_state.published,previous=current_state.previous,
      can_undo=current_state.can_undo where singleton returning * into current_state;
  end if;
  return to_jsonb(current_state)-'previous'-'singleton';
end $$;

create or replace function public.room_versions(before_id bigint default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $versions$
declare
  result jsonb;
begin
  if not exists(select 1 from room_private.editors where uid=auth.uid()) then
    raise insufficient_privilege using message='forbidden';
  end if;
  with batch as (
    select id,kind,published_at,restored_from from room_private.publications
    where before_id is null or id<before_id order by id desc limit 21
  ), page as (
    select * from batch order by id desc limit 20
  )
  select jsonb_build_object(
    'entries',coalesce((select jsonb_agg(to_jsonb(page) order by id desc) from page),'[]'::jsonb),
    'next_before',case when (select count(*) from batch)>20 then (select min(id) from page) end,
    'active_id',(select active_publication_id from room_private.state where singleton)
  ) into result;
  return result;
end $versions$;

revoke all on function public.room_edit(text,bigint,jsonb), public.room_versions(bigint) from public,anon,authenticated;
grant execute on function public.room_edit(text,bigint,jsonb), public.room_versions(bigint) to authenticated;
notify pgrst, 'reload schema';
commit;
