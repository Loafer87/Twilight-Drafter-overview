-- Keep legacy reporting and ballot behaviour on existing tables.
alter table council_preview.rooms add column diplomacy boolean not null default false;
create function public.council_live_preview_v3(payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 op text:=payload->>'op';
 rid text:=encode(sha256(convert_to(payload->>'room','UTF8')),'hex');
 r council_preview.rooms%rowtype;
 data jsonb; n int; original int; already boolean;
begin
 if op='create' then
   data:=public.council_live_preview_v2(payload);
   if data?'expires' then update council_preview.rooms set diplomacy=true where room_hash=rid; end if;
   return data;
 end if;
 if op='report' and (payload->>'kind')::int between 8 and 11 then
   select * into r from council_preview.rooms where room_hash=rid and expires>now() for update;
   if not found or not r.diplomacy then return '{"error":"closed"}';end if;
   if payload->>'other' is null then return '{"error":"invalid"}';end if;
   original:=(payload->>'kind')::int;
   -- v2 handles the row lock, validation, rate limit, vote lock and idempotency.
   already:=exists(select 1 from jsonb_array_elements(r.reports) e where e->>'id'=payload->>'id');
   data:=public.council_live_preview_v2(jsonb_set(payload,'{kind}','0'));
   if not already and data?'number' then
     n:=(data->>'number')::int-1;
     update council_preview.rooms set reports=jsonb_set(reports,array[n::text,'kind'],to_jsonb(original)) where room_hash=rid;
   end if;
   return data;
 end if;
 return public.council_live_preview_v2(payload);
end
$$;
revoke all on function public.council_live_preview_v3(jsonb) from public,anon,authenticated;
grant execute on function public.council_live_preview_v3(jsonb) to service_role;
