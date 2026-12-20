// Server-to-server only. The preview authorizes requests. The browser encrypts records.
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
Deno.serve(async request=>{
 try{
  if(request.method!=='POST')return reply({error:'denied'},403);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(request.headers.get('x-council-create')||''));
  if(Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')!=='__CREATE_DIGEST__')return reply({error:'denied'},403);
  const {action,token,revision,box}=await request.json();
  if(!['save','load','erase'].includes(action)||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)
    ||!Number.isSafeInteger(revision)||revision<0||(action==='save'&&(typeof box!=='string'||box.length>3500000)))return reply({error:'invalid'},400);
  const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!key)throw Error();
  const headers:Record<string,string>={apikey:key,'Content-Type':'application/json'};
  if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
  const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/council_archive_v1',
   {method:'POST',headers,body:JSON.stringify({payload:{action,token,revision,box}}),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error();
  const out=await r.json();return reply(out,out.error?409:200);
 }catch{return reply({error:'unavailable'},503)}
});
