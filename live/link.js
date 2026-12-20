window.CouncilLink=(()=>{
  const endpoint='https://dwngxrdmpbknjzzphkjd.supabase.co/functions/v1/council-remote-v1';
  const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
  const random=n=>Array.from(bytes(n),b=>b.toString(16).padStart(2,'0')).join('');
  const pack=b=>{
    let s='';
    for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));
    return btoa(s).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  };
  const unpack=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const encoder=new TextEncoder();
  function link(channel,token,secret){
    const key=crypto.subtle.importKey('raw',unpack(secret),'AES-GCM',false,['encrypt','decrypt']);
    const params=(iv,context)=>({name:'AES-GCM',iv,additionalData:encoder.encode(channel+'/'+context)});
    async function seal(value,context){
      const iv=bytes(12),data=await crypto.subtle.encrypt(params(iv,context),await key,encoder.encode(value));
      return pack(iv)+pack(new Uint8Array(data));
    }
    async function unseal(box,context){
      const plain=await crypto.subtle.decrypt(params(unpack(box.slice(0,16)),context),await key,unpack(box.slice(16)));
      return JSON.parse(new TextDecoder().decode(plain));
    }
    async function call(op,fields={}){
      const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...fields,op,channel,token}),cache:'no-store',credentials:'omit',
        signal:AbortSignal.timeout(6200),keepalive:['leave','revoke'].includes(op)});
      const value=await r.json();
      if(!r.ok||value.error)throw Error(value.error||'offline');
      return value;
    }
    return {seal,unseal,call};
  }
  return {random,secret:()=>pack(bytes(32)),link};
})();
