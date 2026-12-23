// The RPC checks the private room owner or seat credential for each request.
const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{headers,status});
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>52000)return reply({error:'invalid'},400);
  try{
    const raw=await req.text();
    if(raw.length>52000)return reply({error:'invalid'},400);
    const data=JSON.parse(raw);
    if(!['open','tick','approve','release','claim','read','send','leave'].includes(data.op)||
      (data.op!=='tick'&&raw.length>900)||!/^[0-9a-f]{32}$/.test(data.code)||!/^[0-9a-f]{64}$/.test(data.token))return reply({error:'invalid'},400);
    const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!key)throw Error();
    const auth:Record<string,string>={apikey:key,'Content-Type':'application/json'};
    if(!key.startsWith('sb_secret_'))auth.Authorization='Bearer '+key;
    const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/council_terminals_v1',{
      method:'POST',headers:auth,body:JSON.stringify({payload:data}),signal:AbortSignal.timeout(6500)});
    if(!r.ok)throw Error();
    return reply(await r.json());
  }catch{return reply({error:'offline'},503)}
});
