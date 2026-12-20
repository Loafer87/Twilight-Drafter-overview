// Original visual treatments and possible table stories. Indexed by draft id, independent of rules and turn order.
window.GalaxyProfiles=(()=>{
  const rows={
    base:[
      [2,'First bloom','A quiet garden becomes a garrison while the table argues about something else.'],
      [4,'Dreadnought line','The first arms treaty arrives just after the second dreadnought.'],
      [4,'The wandering forge','A factory moves and someone discovers their safe border has expired.'],
      [0,'Stellar ignition','The War Sun will win its first negotiation without firing a shot.'],
      [5,'The golden exchange','Someone will pay for the fleet that later invades them.'],
      [4,'Orbital deployment','A supposedly empty planet will develop an infantry problem.'],
      [1,'Wormhole transit','Someone will count the distance twice and still be wrong.'],
      [3,'Assimilation online','A conquered dock will start taking orders from its new management.'],
      [4,'Silent running','The first profitable deal will attract an entirely uninvited shareholder.'],
      [2,'The first signal','A perfect plan will unravel before its owner takes a turn.'],
      [3,'Viral contact','The best laboratory in the galaxy may turn out to be a battlefield.'],
      [4,'The swarm descends','Someone will offer a technology lecture to a boarding party.'],
      [3,'Research cascade','The table will remember to check the technology stack one round too late.'],
      [5,'Claim to the throne','A temporary visit to the centre will become a permanent address.'],
      [2,'The long accord','The most persuasive vote of the evening may come from a cannon.'],
      [0,'Sacred detonation','A flagship will make a very convincing argument for social distancing.'],
      [2,'Behind the veil','Just when the last trick is played, another card will appear.']
    ],
    pok:[
      [4,'Spear formation','A squadron of small ships will ruin a very expensive afternoon.'],
      [6,'The dark between','Passage through empty space will come with surprisingly detailed terms.'],
      [5,'Blood of empires','Someone will see their own commander working for the opposition.'],
      [2,'Relic resonance','An archaeological expedition will return with a military budget.'],
      [1,'Temporal entry','Someone will insist the flagship was always part of the deal.'],
      [3,'Ancient signal','A planet written off as quiet will wake up armed.'],
      [6,'Dimensional breach','A missing fleet may return under deeply unsettling circumstances.']
    ],
    te:[
      [5,'Council mandate','The first jurisdictional dispute will somehow favour the investigators.'],
      [4,'Last line of defence','A costly defence will look a lot like a recruitment drive.'],
      [2,'Below the surface','An offer to coexist will prompt a frantic rereading of the agreement.'],
      [6,'The red fracture','Someone will mistake the edge of the rift for a safe place to park.'],
      [5,'Trade winds','A shortcut through the market will leave a trail of favours owed.'],
      [1,'Beyond the firmament','A change of identity will leave an old agreement looking rather fragile.']
    ],
    ds:[
      [1,'Veil of visions'],[5,'The silver standard'],[4,'Chitin tide'],[4,'Flotilla inbound'],
      [5,'Letters of authority'],[5,'The asking price'],[4,'Free orbit'],[4,'Red sails'],
      [1,'Far currents'],[3,'The foundry'],[6,'A distant glimmer'],[2,'The expedition'],
      [5,'Judgement day'],[2,'Shared signal'],[6,'Forgotten light'],[5,'Dynastic dawn'],
      [2,'The deep roots'],[3,'Defence grid'],[1,'The still point'],[2,'Sporefall'],
      [0,'Stellar regalia'],[3,'Wreckage field'],[5,'The assembly'],[6,'Echo of the capital'],
      [0,'Wildfire'],[4,'Keel laid'],[0,'Final incandescence']
    ]
  };
  const palettes=['#ff822e','#69e8ff','#8ff695','#bd98ff','#83baff','#ffd474','#ff577e'];
  const readings=['An ultimatum will be remembered long after everyone forgets what started it.',
    'A promise about distance will age badly.','A small concession will grow into an enormous favour.',
    'Someone will quietly benefit from everyone else’s planning.','Expect a very public demonstration of force.',
    'The costliest move may be a handshake.','An innocent question will trigger a closed-door meeting.'];
  function of(f){
    const [group,id]=f.id.split('-'),[kind,signal,forecast]=rows[group]?.[id]||[1,'First contact'];
    const seed=councilHash(f.id),a=palettes[kind],b=f.color;
    const tint='#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*.66+parseInt(b.slice(i,i+2),16)*.34).toString(16).padStart(2,'0')).join('');
    return {id:f.id,kind,signal,seed,tint,warSun:f.id==='base-3',forecast:forecast||readings[kind],rate:.93+(seed%151)/1000};
  }
  function predict(rows,i){
    const {player,f}=rows[i],profile=of(f);
    const rivals=rows.filter((_,j)=>i!==j);
    if(!rivals.length)return profile.forecast;
    const opponent=rivals[profile.seed%rivals.length];
    const foil=of(opponent.f).kind;
    const pivot=['will want a straight answer before the shooting starts','might be closer than anyone thinks',
      'has every reason to let that problem grow','will be taking notes','could turn the dispute into a fleet review',
      'will want a cut of whatever happens','is my pick to make it worse'][foil];
    if(rows.some(r=>r.f.id==='base-10')&&f.id==='base-12')return 'Watch '+rows.find(r=>r.f.id==='base-10').player+'. Every breakthrough offers the Nekro a fresh reason to pick a fight.';
    if(rows.some(r=>r.f.id==='base-8')&&f.id==='base-4')return 'Watch '+rows.find(r=>r.f.id==='base-8').player+'. A Hacan trade boom is practically an invitation to Mentak piracy.';
    return profile.forecast+' '+opponent.player+' '+pivot+'.';
  }
  return {of,predict};
})();
