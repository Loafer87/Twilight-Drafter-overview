-- Phone picks are requests to the existing TV, never direct writes to a game.
-- The parent is a dedicated preview room. Closing it removes all pairings.
create table council_preview.draft_terminals (
  code_hash text primary key,
  parent text unique not null references council_preview.rooms(room_hash) on delete cascade,
  seats jsonb not null default '{}',
  screen jsonb not null, pending jsonb, sent timestamptz,
  ack jsonb, seen timestamptz not null default now()
);
alter table council_preview.draft_terminals enable row level security;
revoke all on council_preview.draft_terminals from public,anon,authenticated;
grant select,insert,update,delete on council_preview.draft_terminals to service_role;

create function public.council_terminals_v1(payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  op text:=payload->>'op';
  code text:=encode(sha256(convert_to(payload->>'code','UTF8')),'hex');
  auth text:=encode(sha256(convert_to(payload->>'token','UTF8')),'hex');
  cid text:=payload->>'id';
  idx text:=payload->>'seat';
  mine text;
  r council_preview.draft_terminals%rowtype;
  parent_room text;
  owner_id text;
  board jsonb:=payload->'screen';
  roster jsonb;
  pins jsonb;
  entry jsonb;
  denied constant jsonb:='{"error":"closed"}';
begin
  if coalesce(payload->>'code','') !~ '^[a-f0-9]{32}$' or coalesce(payload->>'token','') !~ '^[a-f0-9]{64}$' then return denied;end if;
  if op='open' then
    parent_room:=encode(sha256(convert_to(payload->>'room','UTF8')),'hex');
    if not exists(select 1 from council_preview.rooms where room_hash=parent_room and host_hash=auth and expires>now()) then return denied;end if;
    insert into council_preview.draft_terminals(code_hash,parent,screen) values(code,parent_room,'{"phase":"lobby"}') on conflict do nothing;
  end if;
  if op in ('read','list') then
    select * into r from council_preview.draft_terminals where code_hash=code;
  else
    select * into r from council_preview.draft_terminals where code_hash=code for update;
  end if;
  if not found then return denied;end if;
  select h.host_hash,h.roster into owner_id,roster from council_preview.rooms h where h.room_hash=r.parent and h.expires>now();
  if not found then return denied;end if;
  if op in ('open','tick','approve','release') then
    if auth is distinct from owner_id then return denied;end if;
    if op='tick' then
      if board is not null then
        if jsonb_typeof(board)<>'object' or octet_length(board::text)>45000 then return denied;end if;
        r.screen:=board;
      end if;
      if r.pending is not null then
        if r.pending->>'id'=payload->>'ack' then
          r.ack:=jsonb_build_object('id',r.pending->>'id','ok',payload->>'ok'='true');r.pending:=null;
        elsif r.sent<now()-interval '9 seconds' or r.pending->>'turn' is distinct from r.screen->>'turn' then
          r.ack:=jsonb_build_object('id',r.pending->>'id','ok',false);r.pending:=null;
        end if;
      end if;
    elsif op in ('approve','release') then
      entry:=r.seats->idx;
      if entry is null or entry->>'request' is distinct from payload->>'request' then return '{"error":"changed"}';end if;
      if op='approve' then
        r.seats:=jsonb_set(r.seats,array[idx,'approved'],'true');
      else
        r.seats:=r.seats-idx;
        if r.pending->>'seat'=idx then r.pending:=null;end if;
      end if;
    end if;
    update council_preview.draft_terminals set screen=r.screen,seats=r.seats,pending=r.pending,ack=r.ack,seen=now() where code_hash=code;
    select coalesce(jsonb_object_agg(key,value-'owner'),'{}') into pins from jsonb_each(r.seats);
    return jsonb_build_object('claims',pins,'pending',r.pending);
  end if;
  if r.seen<now()-interval '25 seconds' then return '{"error":"offline"}';end if;
  select key into mine from jsonb_each(r.seats) where value->>'owner'=auth;
  if op='claim' and mine is null then
    if coalesce(idx,'') !~ '^[0-7]$' or idx::int>=jsonb_array_length(roster) or coalesce(cid,'') !~ '^[0-9a-f]{32}$'
      or coalesce(payload->>'pin','') !~ '^[0-9]{4}$' then return denied;end if;
    if r.seats ? idx then return '{"error":"taken"}';end if;
    mine:=idx;
    r.seats:=jsonb_set(r.seats,array[idx],jsonb_build_object('owner',auth,'request',cid,'pin',payload->>'pin','approved',false));
    update council_preview.draft_terminals set seats=r.seats where code_hash=code;
  end if;
  if op='leave' and mine is not null then
    update council_preview.draft_terminals set seats=r.seats-mine,pending=case when r.pending->>'seat'=mine then null else r.pending end where code_hash=code;
    return '{"left":true}';
  end if;
  if mine is null then
    return jsonb_build_object('names',(select jsonb_agg(item->>'name' order by n) from jsonb_array_elements(roster) with ordinality a(item,n)),
      'taken',(select coalesce(jsonb_agg(key),'[]') from jsonb_each(r.seats)));
  end if;
  if r.seats->mine->>'approved' is distinct from 'true' then
    return jsonb_build_object('seat',mine::integer,'pin',r.seats->mine->>'pin','name',roster->(mine::integer)->>'name');
  end if;
  if op='send' then
    if coalesce(cid,'') !~ '^[a-f0-9]{32}$' or r.screen->>'active' is distinct from mine
      or coalesce(payload->>'turn','')='' or r.screen->>'turn' is distinct from payload->>'turn'
      or coalesce(payload->>'action','') not in ('lock','mulligan','next','accept')
      or (r.screen->'actions' ? (payload->>'action')) is not true then return '{"error":"stale"}';end if;
    if payload->>'action' in ('lock','mulligan') and
      not exists(select 1 from jsonb_array_elements(r.screen->'hand') f where f->>'id'=payload->>'faction') then return '{"error":"stale"}';end if;
    if r.pending is not null or r.ack->>'id'=cid then return '{"error":"busy"}';end if;
    r.pending:=jsonb_build_object('id',cid,'seat',mine::integer,'turn',payload->>'turn','action',payload->>'action','faction',left(payload->>'faction',24));
    update council_preview.draft_terminals set pending=r.pending,sent=now() where code_hash=code;
  end if;
  return jsonb_build_object('seat',mine::integer,'screen',r.screen,'ack',r.ack);
end $$;
revoke all on function public.council_terminals_v1(jsonb) from public,anon,authenticated;
grant execute on function public.council_terminals_v1(jsonb) to service_role;
