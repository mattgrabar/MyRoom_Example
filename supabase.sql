begin;
create schema if not exists room_private;
revoke all on schema room_private from public, anon, authenticated;
create table if not exists room_private.editors (
  uid uuid primary key references auth.users(id) on delete cascade
);
create table if not exists room_private.state (
  singleton boolean primary key default true check(singleton),
  version bigint not null default 0,
  draft jsonb, published jsonb, previous jsonb, can_undo boolean not null default false
);
insert into room_private.state(singleton) values(true) on conflict do nothing;
alter table room_private.editors enable row level security;
alter table room_private.state enable row level security;
revoke all on all tables in schema room_private from public,anon,authenticated;

create or replace function public.room_public() returns jsonb
language sql stable security definer set search_path = ''
as $$ select published from room_private.state where singleton $$;

create or replace function public.room_edit(action text, revision bigint, layout jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_state room_private.state;
  item text;
  pos jsonb;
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
      current_state.previous:=current_state.published;
      current_state.published:=current_state.draft;
      current_state.draft:=null;
      current_state.can_undo:=true;
    elsif action='rollback' and current_state.can_undo then
      current_state.published:=current_state.previous;
      current_state.previous:=null;
      current_state.can_undo:=false;
    else raise exception 'invalid action';
    end if;
    update room_private.state set version=version+1,draft=current_state.draft,
      published=current_state.published,previous=current_state.previous,
      can_undo=current_state.can_undo where singleton returning * into current_state;
  end if;
  return to_jsonb(current_state)-'previous'-'singleton';
end $$;
revoke all on function public.room_public(),public.room_edit(text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.room_public() to anon,authenticated;
grant execute on function public.room_edit(text,bigint,jsonb) to authenticated;
commit;
