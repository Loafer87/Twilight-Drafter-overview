-- Separate short-lived, single-controller relay. The browser encrypts state and commands.
create table council_preview.remotes (
  channel text primary key, room_hash text unique not null, owner_hash text not null,
  expires timestamptz not null, seen timestamptz not null default now(),
  pairing_until timestamptz not null default now()+interval '3 minutes',
  phone_hash text, pin text, approved boolean not null default false,
  screen text, pending text, command_id text, sent timestamptz,
  ack text, applied boolean
);
alter table council_preview.remotes enable row level security;
revoke all on council_preview.remotes from public,anon,authenticated;
grant select,insert,update,delete on council_preview.remotes to service_role;

create function public.council_remote_v1(payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  op text:=payload->>'op';
  cid text:=payload->>'channel';
  token text:=encode(sha256(convert_to(payload->>'token','UTF8')),'hex');
  rid text:=encode(sha256(convert_to(payload->>'room','UTF8')),'hex');
  deadline timestamptz;
  r council_preview.remotes%rowtype;
  denied constant jsonb:='{"error":"closed"}';
begin
  if coalesce(cid,'') !~ '^[a-f0-9]{32}$' or coalesce(payload->>'token','') !~ '^[a-f0-9]{64}$' then return denied; end if;
  if op='open' then
    select expires into deadline from council_preview.rooms
      where room_hash=rid and host_hash=token and expires>now() for update;
    if not found then return denied; end if;
    delete from council_preview.remotes where expires<=now() or room_hash=rid or (not approved and pairing_until<=now());
    insert into council_preview.remotes(channel,room_hash,owner_hash,expires) values(cid,rid,token,deadline);
    return '{"ok":true}';
  end if;
  select * into r from council_preview.remotes where channel=cid and expires>now()
    and (approved or pairing_until>now()) for update;
  if not found then return denied; end if;
  if op in ('tick','approve','revoke') then
    if r.owner_hash is distinct from token then return denied; end if;
    if op='revoke' then
      delete from council_preview.remotes where channel=cid;
      return '{"ok":true}';
    end if;
    if op='approve' and (r.phone_hash is null or r.pin is distinct from payload->>'pin') then return denied; end if;
    update council_preview.remotes set approved=approved or op='approve',seen=now(),
      screen=case when approved then coalesce(payload->>'screen',screen) end,
      ack=case when payload->>'ack'=command_id then command_id else ack end,
      applied=case when payload->>'ack'=command_id then payload->>'applied'='true' else applied end,
      pending=case when payload->>'ack'=command_id or sent<now()-interval '10 seconds' then null else pending end
    where channel=cid returning * into r;
    return jsonb_build_object('approved',r.approved,'pin',r.pin,'id',r.command_id,'pending',r.pending);
  end if;
  if op='claim' and r.phone_hash is null and coalesce(payload->>'pin','') ~ '^[0-9]{6}$' then
    update council_preview.remotes set phone_hash=token,pin=payload->>'pin' where channel=cid returning * into r;
  end if;
  if r.phone_hash is distinct from token or op not in ('claim','read','send','leave') then return denied; end if;
  if op='leave' then
    delete from council_preview.remotes where channel=cid;
    return '{"ok":true}';
  end if;
  if r.seen<now()-interval '12 seconds' then return '{"error":"offline"}'; end if;
  if not r.approved then return '{"approved":false}'; end if;
  if op='send' and r.command_id is distinct from payload->>'id' then
    if r.pending is not null or r.screen is null then return '{"error":"busy"}'; end if;
    if coalesce(payload->>'id','') !~ '^[a-f0-9]{32}$' or coalesce(payload->>'command','')='' then return denied; end if;
    update council_preview.remotes set pending=payload->>'command',command_id=payload->>'id',sent=now()
      where channel=cid returning * into r;
  end if;
  return jsonb_build_object('approved',true,'screen',r.screen,'ack',r.ack,'applied',r.applied,'pending',r.pending is not null);
end
$$;
revoke all on function public.council_remote_v1(jsonb) from public,anon,authenticated;
grant execute on function public.council_remote_v1(jsonb) to service_role;
