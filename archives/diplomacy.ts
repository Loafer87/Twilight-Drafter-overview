// The reporter knows only its room key. Creation also requires the preview
// server key, and reading or closing requires a separate per-room host key.
const headers={'Content-Type':'application/json','Cache-Control':'no-store',
  'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers});
const invalid=()=>reply({error:'invalid'},400);
const index=(n:number)=>Number.isInteger(n)&&n>=0&&n<8;
const clean=(s:string)=>s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>6500)return invalid();
  try{
    const text=await req.text();if(text.length>6500)return invalid();
    const input=JSON.parse(text),{op,room,host,after=0,roster,practice,kind,seat,other,note,id}=input;
    if(typeof room!=='string'||!/^[0-9a-f]{32}$/.test(room))return invalid();
    const payload:Record<string,unknown>={op,room};
    if(['create','read','close','openVote','extend','seal'].includes(op)){
      if(typeof host!=='string'||!/^[0-9a-f]{64}$/.test(host)||!Number.isInteger(after)||after<0||after>300)return invalid();
      Object.assign(payload,{host,after});
      if(op==='create'){
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(req.headers.get('x-council-create')||''));
        if(Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')!=='__CREATE_DIGEST__')return reply({error:'denied'},403);
        if(!Array.isArray(roster)||roster.length<2||roster.length>8||!roster.every(p=>typeof p?.name==='string'&&typeof p?.faction==='string'))return invalid();
        payload.roster=roster.map(p=>({name:clean(p.name).slice(0,55),faction:clean(p.faction).slice(0,90)}));
        payload.practice=!!practice;
      }
    }else if(op==='report'){
      const paired=(kind===0||kind===2||kind>=8)&&index(other)&&other!==seat;
      if(!Number.isInteger(kind)||kind<0||kind>11||!index(seat)||!(paired||(other===null&&kind<8))
        ||typeof note!=='string'||note.length>140||typeof id!=='string'||!/^[0-9a-f-]{36}$/.test(id))return invalid();
      Object.assign(payload,{kind,seat,other,note:clean(note),id});
    }else if(op==='vote'||op==='join'){
      if(id!==undefined){if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return invalid();payload.id=id}
      if(op==='vote'){
        const votes=input.votes;
        if(!id||!index(seat)||!Array.isArray(votes)||votes.length!==5||votes.some(v=>v!==null&&(!index(v)||v===seat)))return invalid();
        Object.assign(payload,{seat,votes});
      }
    }else return invalid();
    const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!key)throw Error();
    const auth:Record<string,string>={apikey:key,'Content-Type':'application/json'};
    if(!key.startsWith('sb_secret_'))auth.Authorization='Bearer '+key;
    const response=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/council_live_preview_v3',
      {method:'POST',headers:auth,body:JSON.stringify({payload}),signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error();
    const data=await response.json();
    return reply(data,data.error?(data.error==='wait'?429:data.error==='closed'?404:400):200);
  }catch{return reply({error:'unavailable'},503)}
});
