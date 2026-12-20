// Browser access is restricted to the host preview. The RPC checks each capability.
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||'';
  if(!/^https:\/\/twilight-drafter-overview-[a-z0-9-]+-josh-3828s-projects\.vercel\.app$/.test(origin))return new Response(null,{status:403});
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',
    'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  const reply=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers});
  const invalid=()=>reply({error:'invalid'},400);
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>520000)return invalid();
  try{
    const raw=await req.text();if(raw.length>520000)return invalid();
    const payload=JSON.parse(raw);
    if(!['open','tick','approve','revoke','claim','read','send','leave'].includes(payload.op)
      ||Object.values(payload).some(v=>!['string','boolean'].includes(typeof v))
      ||(payload.op!=='tick'&&raw.length>4096))return invalid();
    const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!key)throw Error();
    const auth:Record<string,string>={apikey:key,'Content-Type':'application/json'};
    if(!key.startsWith('sb_secret_'))auth.Authorization='Bearer '+key;
    const response=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/council_remote_v1',
      {method:'POST',headers:auth,body:JSON.stringify({payload}),signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error();
    const data=await response.json();
    return reply(data,data.error?(data.error==='wait'?429:data.error==='closed'?404:400):200);
  }catch{return reply({error:'unavailable'},503)}
});
