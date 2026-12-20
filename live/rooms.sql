-- Ephemeral transport for the Council preview. The host stores its own archive.
create schema if not exists council_preview;
revoke all on schema council_preview from public, anon, authenticated;
grant usage on schema council_preview to service_role;
create table council_preview.rooms (
  room_hash text primary key,
  host_hash text not null,
  roster jsonb not null,
  practice boolean not null,
  expires timestamptz not null default (now()+interval '18 hours'),
  last_report timestamptz,
  reports jsonb not null default '[]'
);
alter table council_preview.rooms enable row level security;
revoke all on council_preview.rooms from public, anon, authenticated;
grant select,insert,update,delete on council_preview.rooms to service_role;
create function public.council_live_preview_v1(payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  action text:=payload->>'op';
  rid text:=encode(sha256(convert_to(payload->>'room','UTF8')),'hex');
  host text:=encode(sha256(convert_to(payload->>'host','UTF8')),'hex');
  r council_preview.rooms%rowtype;
  n integer;
  existing jsonb;
  item jsonb;
begin
  if coalesce(payload->>'room','') !~ '^[0-9a-f]{32}$' then return '{"error":"closed"}'; end if;
  if action='create' then
    if coalesce(payload->>'host','') !~ '^[0-9a-f]{64}$' or jsonb_array_length(payload->'roster') not between 2 and 8 then return '{"error":"invalid"}'; end if;
    delete from council_preview.rooms where expires<=now();
    insert into council_preview.rooms(room_hash,host_hash,roster,practice)
      values (rid,host,payload->'roster',(payload->>'practice')::boolean) on conflict do nothing;
  end if;
  if action in ('report','close') then
    select * into r from council_preview.rooms where room_hash=rid and expires>now() for update;
  else
    select * into r from council_preview.rooms where room_hash=rid and expires>now();
  end if;
  if not found then return '{"error":"closed"}';end if;
  if action='join' then return jsonb_build_object('roster',r.roster,'practice',r.practice);end if;
  if action='report' then
    select e into existing from jsonb_array_elements(r.reports) as e where e->>'id'=payload->>'id' limit 1;
    if found then return jsonb_build_object('number',existing->'number');end if;
    if r.last_report>now()-interval '3 seconds' then return '{"error":"wait"}';end if;
    n:=jsonb_array_length(r.roster);
    if (payload->>'seat')::int not between 0 and n-1 or (payload->>'kind')::int not between 0 and 7
       or (payload->>'other')::int not between 0 and n-1 or (payload->>'other')=(payload->>'seat')
       then return '{"error":"invalid"}';end if;
    n:=jsonb_array_length(r.reports)+1;
    if n>300 then return '{"error":"full"}';end if;
    item:=jsonb_build_object('number',n,'id',payload->>'id','kind',payload->'kind','seat',payload->'seat',
      'other',payload->'other','note',left(payload->>'note',140),'at',floor(extract(epoch from now())*1000));
    update council_preview.rooms set last_report=now(), reports=reports||jsonb_build_array(item) where room_hash=rid;
    return jsonb_build_object('number',n);
  end if;
  if r.host_hash is distinct from host or action not in ('read','close','create') then return '{"error":"closed"}'; end if;
  if action='close' then delete from council_preview.rooms where room_hash=rid;end if;
  return jsonb_build_object('expires',r.expires,'reports',(
    select coalesce(jsonb_agg(e order by (e->>'number')::int),'[]'::jsonb) from jsonb_array_elements(r.reports) as e
    where (e->>'number')::int>coalesce((payload->>'after')::int,0)));
end
$$;
revoke all on function public.council_live_preview_v1(jsonb) from public,anon,authenticated;
grant execute on function public.council_live_preview_v1(jsonb) to service_role;
