-- A private, revisioned ciphertext per crew. No service or recovery key in a row.
create table council_preview.archives (
  id text primary key, revision bigint not null, box text not null,
  updated_at timestamptz not null default now()
);
alter table council_preview.archives enable row level security;
revoke all on council_preview.archives from public,anon,authenticated;
grant select,insert,update,delete on council_preview.archives to service_role;
create function public.council_archive_v1(payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 h text:=encode(sha256(convert_to(payload->>'token','UTF8')),'hex');
 r council_preview.archives%rowtype;
 expected bigint:=(payload->>'revision')::bigint;
 action text:=payload->>'action';
begin
 if coalesce(payload->>'token','') !~ '^[0-9a-f]{64}$' then return '{"error":"invalid"}';end if;
 if action='load' then
   select * into r from council_preview.archives where id=h;
   if not found then return '{"error":"missing"}';end if;
   return jsonb_build_object('box',case when expected=r.revision then null else r.box end,'revision',r.revision,'updated',r.updated_at);
 elsif action='save' and length(payload->>'box') between 40 and 3500000 then
   if expected=0 then
     insert into council_preview.archives(id,revision,box) values(h,1,payload->>'box')
       on conflict do nothing returning * into r;
   else
     update council_preview.archives set box=payload->>'box',revision=revision+1,updated_at=now()
       where id=h and revision=expected returning * into r;
   end if;
   if not found then return '{"error":"conflict"}';end if;
   return jsonb_build_object('revision',r.revision,'updated',r.updated_at);
 elsif action='erase' then
   delete from council_preview.archives where id=h and revision=expected;
   if not found then return '{"error":"conflict"}';end if;
   return '{"erased":true}';
 end if;
 return '{"error":"invalid"}';
end
$$;
revoke all on function public.council_archive_v1(jsonb) from public,anon,authenticated;
grant execute on function public.council_archive_v1(jsonb) to service_role;
