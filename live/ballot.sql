-- One transient ballot per preview room. A seat receipt is separate from
-- aggregate counts. Individual choices are never stored or sent to the host.
alter table council_preview.rooms add column ballot jsonb;
create function public.council_live_preview_v2(payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 op text:=payload->>'op';
 rid text:=encode(sha256(convert_to(payload->>'room','UTF8')),'hex');
 token text:=encode(sha256(convert_to(payload->>'id','UTF8')),'hex');
 r council_preview.rooms%rowtype;
 b jsonb; result jsonb; n int; choice int; i int; voter text:=payload->>'seat';
 stamp timestamptz; deadline timestamptz; accepted boolean:=false;
begin
 if op in ('create','close') then return public.council_live_preview_v1(payload);end if;
 if op in ('join','read') then
   select * into r from council_preview.rooms where room_hash=rid and expires>now();
 else
   select * into r from council_preview.rooms where room_hash=rid and expires>now() for update;
 end if;
 if not found then return '{"error":"closed"}'; end if;
 stamp:=clock_timestamp();
 b:=r.ballot; n:=jsonb_array_length(r.roster);
 if op='report' then
   if b is not null then return '{"error":"voting"}';end if;
   return public.council_live_preview_v1(payload);
 end if;
 if op in ('openVote','extend','seal','read') then
   if r.host_hash is distinct from encode(sha256(convert_to(payload->>'host','UTF8')),'hex') then return '{"error":"closed"}'; end if;
   result:=public.council_live_preview_v1(jsonb_set(payload,'{op}','"read"'));
 elsif op in ('join','vote') then
   result:=jsonb_build_object('roster',r.roster,'practice',r.practice);
 else return '{"error":"invalid"}';end if;
 if b is null then
   if op='openVote' then
     b:=jsonb_build_object('ends',least(stamp+interval '60 seconds',r.expires),'locked',false,
       'receipts','{}'::jsonb,'counts',to_jsonb(array_fill(0,array[5,n])));
   elsif op in ('join','read') then return result;
   else return '{"error":"inactive"}';end if;
 end if;
 deadline:=(b->>'ends')::timestamptz;
 if op='extend' and b->>'locked'='false' then
   deadline:=least(greatest(deadline,stamp)+interval '30 seconds',r.expires);
   b:=jsonb_set(b,'{ends}',to_jsonb(deadline));
 elsif op='seal' then
   b:=jsonb_set(b,'{locked}','true');
 elsif op='vote' then
   if token is null or voter is null or voter !~ '^[0-7]$' or voter::int>=n then return '{"error":"invalid"}';end if;
   if b->'receipts'->>voter=token then accepted:=true;
   elsif b->>'locked'='true' or deadline<=stamp then return '{"error":"ended"}';
   elsif b->'receipts'?voter then return '{"error":"taken"}';
   elsif exists(select 1 from jsonb_each_text(b->'receipts') where value=token) then return '{"error":"duplicate"}';
   else
     if jsonb_array_length(payload->'votes') is distinct from 5 then return '{"error":"invalid"}';end if;
     for i in 0..4 loop
       choice:=(payload->'votes'->>i)::int;
       if choice is null then continue;end if;
       if choice<0 or choice>=n or choice=voter::int then return '{"error":"invalid"}';end if;
       b:=jsonb_set(b,array['counts',i::text,choice::text],to_jsonb((b->'counts'->i->>choice)::int+1));
     end loop;
     b:=jsonb_set(b,array['receipts',voter],to_jsonb(token));accepted:=true;
   end if;
 end if;
 if b is distinct from r.ballot then update council_preview.rooms set ballot=b where room_hash=rid;end if;
 result:=result||jsonb_build_object('ballot',jsonb_build_object('remaining',greatest(0,ceil(extract(epoch from deadline-stamp))::int),'locked',b->'locked'));
 if op in ('join','vote') then
   return result||jsonb_build_object('accepted',accepted or exists(select 1 from jsonb_each_text(b->'receipts') where value=token));
 end if;
 return result||jsonb_build_object('turnout',(select count(*) from jsonb_object_keys(b->'receipts')),
    'counts',case when b->>'locked'='true' then b->'counts' end);
end
$$;
revoke all on function public.council_live_preview_v2(jsonb) from public, anon, authenticated;
grant execute on function public.council_live_preview_v2(jsonb) to service_role;
