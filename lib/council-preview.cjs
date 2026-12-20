// Only the protected rehearsal branch uses the live Council's public services.
// Keep credentials, cookies, request headers and arbitrary URLs out of the relay.
const enabled = process.env.VERCEL_ENV === 'preview' &&
  process.env.VERCEL_GIT_COMMIT_REF === 'feature/council-awakens';
const root = 'https://twilight-drafter-overview.vercel.app/api/';
async function request(service, body, signal) {
  if (!enabled || !['council-voice','council-v7','council-stall-v2'].includes(service))
    throw Error('Unavailable service');
  return fetch(root + service, {
    method:'POST', redirect:'error', signal, headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body)
  });
}

async function forward(service, body, res) {
  res.setHeader('Cache-Control','no-store');
  try {
    const r = await request(service, body, AbortSignal.timeout(20500));
    if (!r.ok) return res.status(r.status).json({code:'council_unavailable'});
    if (service === 'council-voice') {
      const type = r.headers.get('content-type')||'';
      if (!type.startsWith('audio/')) throw Error('Expected speech');
      res.setHeader('Content-Type',type);
      res.setHeader('X-Council-Voice-Provider',r.headers.get('x-council-voice-provider')||'ai');
      return res.status(200).send(Buffer.from(await r.arrayBuffer()));
    }
    const data = await r.json();
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({code:'council_unavailable'});
  }
}

// Production currently supports an opening for one subject, not the new
// batch format. Start two at a time and keep local lines for late responses.
async function introductions(seats,res) {
  res.setHeader('Cache-Control','no-store');
  const lines=seats.map(()=>null);
  const signal=AbortSignal.timeout(12500);
  let cursor=0;
  async function worker(){
    while (cursor<seats.length && !signal.aborted) {
      const i=cursor++, seat=seats[i];
      if (!seat?.title)continue;
      const body={
        mode:'opening',totalPlayers:seats.length,transmissionNonce:crypto.randomUUID(),
        players:[{title:seat.title,history:{tableLore:seat.habits||[],previousFaction:seat.previousFaction}}],
        tableLore:[
          'Private acting direction: '+String(seat.direction||'').slice(0,170),
          'Individual introduction during roll call at Collins Prime. The herald just announced this delegate by name.',
          'For this beat address only this delegate as you. Deliver one concise 18 to 23 word roast about their specific habits or ceremonial title.',
          'The chamber is already open. Skip greetings, seat counts, announcements, scores, names, and claims about the current champion.'
        ]
      };
      try{
        const r=await request('council-v7',body,signal);
        if(!r.ok)continue;
        const {fastOpeningSource,commentary}=await r.json();
        if(fastOpeningSource!=='ai-opening'||typeof commentary!=='string')continue;
        const text=commentary.replace(/\s+/g,' ').trim();
        if(text.length<=235&&!/[<>/#*]/.test(text)&&!text.includes('delegations are seated.'))lines[i]=text;
      }catch{/* Keep the local line for this delegate only. */}
    }
  }
  await Promise.all([worker(),worker()]);
  return res.status(200).json({lines});
}
module.exports={enabled,forward,introductions,request};
