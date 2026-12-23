-- Isolated transaction, synthetic IDs. No saved session or permanent test room.
do $$
declare
 c text:=replace(gen_random_uuid()::text,'-','');
 rid text:=replace(gen_random_uuid()::text,'-','');
 host text:=repeat(replace(gen_random_uuid()::text,'-',''),2);
 h jsonb:=jsonb_build_object('code',c,'room',rid,'token',host);
 p jsonb:=jsonb_build_object('code',c,'token',repeat('1',64),'seat',0,'id',repeat('2',32),'pin','1234');
 q jsonb:=p||jsonb_build_object('token',repeat('3',64),'id',repeat('4',32));
 cmd jsonb:='{"op":"send","turn":"one","action":"lock","faction":"base-0"}';
 d jsonb;
begin
 insert into council_preview.rooms(room_hash,host_hash,roster,practice) values(encode(sha256(convert_to(rid,'UTF8')),'hex'),encode(sha256(convert_to(host,'UTF8')),'hex'),'[{"name":"Test A"},{"name":"Test B"}]',true);
 assert public.council_terminals_v1(h||'{"op":"open"}') ? 'claims';
 assert public.council_terminals_v1(p||'{"op":"claim"}') ? 'pin';
 assert public.council_terminals_v1(q||'{"op":"claim"}')->>'error'='taken';
 assert public.council_terminals_v1(p||'{"op":"tick"}')->>'error'='closed';
 assert public.council_terminals_v1(p||cmd) ? 'pin';
 perform public.council_terminals_v1(h||jsonb_build_object('op','approve','seat',0,'request',p->>'id'));
 q:=q||'{"seat":1}';
 perform public.council_terminals_v1(q||'{"op":"claim"}');
 perform public.council_terminals_v1(h||jsonb_build_object('op','approve','seat',1,'request',q->>'id'));
 perform public.council_terminals_v1(h||'{"op":"tick","screen":{"phase":"pick","turn":"one","active":0,"actions":["lock"],"hand":[{"id":"base-0"}]}}');
 assert public.council_terminals_v1(q||cmd)->>'error'='stale';
 assert public.council_terminals_v1(p||cmd||'{"turn":"old"}')->>'error'='stale';
 assert public.council_terminals_v1(p||cmd||'{"faction":"other"}')->>'error'='stale';
 assert public.council_terminals_v1(p||cmd) ? 'screen';
 assert public.council_terminals_v1(p||cmd)->>'error'='busy';
 assert public.council_terminals_v1(h||'{"op":"tick"}')->'pending'->>'seat'='0';
 perform public.council_terminals_v1(h||jsonb_build_object('op','tick','ack',p->>'id','ok',true));
 assert public.council_terminals_v1(p||'{"op":"read"}')->'ack'->>'ok'='true';
 perform public.council_terminals_v1(h||jsonb_build_object('op','release','seat',0,'request',p->>'id'));
 assert not (public.council_terminals_v1(p||'{"op":"read"}') ? 'screen');
 delete from council_preview.rooms where room_hash=encode(sha256(convert_to(rid,'UTF8')),'hex') and host_hash=encode(sha256(convert_to(host,'UTF8')),'hex');
 assert public.council_terminals_v1(q||'{"op":"read"}')->>'error'='closed';
end $$;
select 'seat isolation, turn ownership, replay, eviction and close passed' as result;
