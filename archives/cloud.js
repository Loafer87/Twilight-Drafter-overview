// A paired host has two independent random values. Only the opaque lookup token
// reaches the server. The second half stays in the browser for AES-GCM.
window.CrewCloud=(()=>{
 const cfgKey='ti4-season-one-link', undoKey='ti4-season-one-before-link';
 const read=()=>{try{return JSON.parse(localStorage.getItem(cfgKey)||'null')}catch{return null}};
 const raw=()=>localStorage.getItem(COUNCIL_STORE_KEY);
 const valid=k=>typeof k==='string'&&/^[a-f0-9]{128}$/.test(k);
 const linked=()=>valid(read()?.key);
 const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(64)),x=>x.toString(16).padStart(2,'0')).join('');
 const notify=()=>window.dispatchEvent(new Event('crew-sync'));
 let status='',running=false,timer;
 function say(s){status=s;notify()}
 function stateOf(){
   const c=read();
   return {linked:linked(),status:status||(c?.conflict?'Two versions · Review':c?.dirty?'Pending save':c?'Synced · v'+c.revision:'On this device'),running,conflict:!!c?.conflict,backup:!!localStorage.getItem(undoKey)};
 }
 function set(c){if(c)localStorage.setItem(cfgKey,JSON.stringify(c));else localStorage.removeItem(cfgKey)}
 function download(data,name){
   const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
   a.href=url;a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
 }
 function encode(bytes){
   let out='';
   for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));
   return btoa(out);
 }
 const keyFor=k=>crypto.subtle.importKey('raw',Uint8Array.from(k.slice(64).match(/../g),b=>parseInt(b,16)),'AES-GCM',false,['encrypt','decrypt']);
 async function seal(k,value){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(k),new TextEncoder().encode(value));
   return encode(iv)+encode(new Uint8Array(bytes));
 }
 async function unseal(k,data){
   const packed=Uint8Array.from(atob(data),x=>x.charCodeAt(0));
   const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:packed.slice(0,12)},await keyFor(k),packed.slice(12));
   const value=new TextDecoder().decode(clear),s=JSON.parse(value);
   if(s.version!==2||s.meta?.season!==1||!['sessions','profiles','events'].every(x=>Array.isArray(s[x]))||!s.achievements)throw Error('format');
   return value;
 }
 async function api(key,action,revision,box){
   if(!valid(key))throw Error('key');
   if(box?.length>3500000)throw Error('size');
   const r=await fetch('/api/council-live',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(20000),
     body:JSON.stringify({op:'archive',action,token:key.slice(0,64),revision,box})});
   const data=await r.json();if(!r.ok||data.error)throw Error(data.error||'offline');return data;
 }
 function changed(){
   const c=read();if(!c)return;
   set({...c,dirty:true});say(c.conflict?'Two versions · Review':'Pending save');
   clearTimeout(timer);timer=setTimeout(()=>sync(),1200);
 }
 function active(){return document.body.classList.contains('drafting')||document.querySelector('#liveCouncil[open]')||window.state?.rehearsing}
 function replace(value){
   if(active())throw Error('busy');
   if(raw()!==value){
     if(raw())localStorage.setItem(undoKey,raw());
     localStorage.setItem(COUNCIL_STORE_KEY,value);
   }
 }
 function refresh(){if(document.querySelector('#historyView.active'))councilRenderArchive()}
 async function sync(mode='auto',pair=''){
   if(running)return;
   let c=read();
   if(mode==='start'&&!c){
     c={key:random(),revision:0,dirty:true};set(c);
   }
   if(!c&&mode!=='join')return;
   if(mode==='join'&&(!valid(pair)||c))return say('Check your pairing code');
   if(c?.conflict&&mode==='auto')return;
   const key=pair||c.key,base=raw();
   if(!base||(!c?.dirty&&active()&&mode==='auto'))return;
   running=true;say('Connecting…');
   let again=false;
   try{
     let revision=c?.revision||0;
     if(mode==='erase'){
       await api(key,'erase',revision);set(null);say('Cloud copy erased');return;
     }
     if(mode==='join'||mode==='pull'||mode==='overwrite'||!c.dirty){
       const remote=await api(key,'load',mode==='auto'?revision:0);
       if(raw()!==base||read()?.key!==c?.key)throw Error('changed');
       revision=remote.revision;
       if(mode!=='overwrite'){
         if(remote.box){
           const value=await unseal(key,remote.box);
           if(raw()!==base||read()?.key!==c?.key)throw Error('changed');
           if(mode==='join'&&!confirm('Load this crew on this browser? Your current season will be saved locally as a recovery copy.')){say('Pairing cancelled');return}
           replace(value);
         }
         set({key,revision});say('Synced · v'+revision);
         if(remote.box)refresh();return;
       }
       if(remote.box)download(await unseal(key,remote.box),'Council-before-overwrite');
     }
     const box=await seal(key,base);
     if(read()?.key!==key)throw Error('changed');
     const saved=await api(key,'save',revision,box);
     if(read()?.key!==key)return;
     again=raw()!==base;set({key,revision:saved.revision,dirty:again});say(again?'Pending save':'Synced · v'+saved.revision);
   }catch(e){
     if(e.message==='conflict'&&read()?.key===key){
       set({...read(),conflict:true});say('Two versions · Review');
     }else say(({busy:'Return to setup to load',changed:'Local changes · Sync again',missing:'Archive unavailable · Check code',size:'Archive too large · Export backup',OperationError:'Check your pairing code'})[e.message]||'Sync unavailable · Retry');
   }finally{running=false;notify();if(again)changed()}
 }
 async function copy(){
   try{await navigator.clipboard.writeText(read().key);say('Private code copied')}
   catch{say('Use the recovery file instead')}
 }
 function disconnect(){if(running)return;set(null);say('On this device')}
 function recover(){
   const val=localStorage.getItem(undoKey);
   if(!val||running||active())return say('Return to setup to restore');
   replace(val);disconnect();refresh();
 }
 window.addEventListener('online',()=>sync());
 window.addEventListener('focus',()=>sync());
 window.addEventListener('storage',e=>{if(e.key===cfgKey){status='';notify()}if(e.key===COUNCIL_STORE_KEY&&!active())refresh()});
 if(linked())setTimeout(()=>sync(),500);
 return {stateOf,linked,changed,sync,copy,disconnect,recover,seal,unseal,random,
  recovery:()=>download(JSON.stringify({crewKey:read().key}),'Council-private-recovery'),
  export:()=>download(raw(),'Galactic-Archives-Season-1')};
})();
