const COUNCIL_STORE_KEY='ti4-council-store-v2';
const COUNCIL_LEGACY_KEY='ti4-council-memory-v1';
const COUNCIL_JOSHUA_SEED_VERSION=1;
const COUNCIL_SHARED_STATE_URL='https://dwngxrdmpbknjzzphkjd.supabase.co/functions/v1/galactic-council-state';
function councilNormalizeName(name){return String(name||'').trim().toLowerCase().replace(/\s+/g,' ')}
function councilNewId(prefix='id'){try{return `${prefix}_${crypto.randomUUID().replace(/-/g,'').slice(0,12)}`}catch(e){return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`}}
function councilEmptyStore(){return{version:2,meta:{},profiles:[],events:[],achievements:{},sessions:[]}}
function councilLoadStore(){
  try{
    const raw=JSON.parse(localStorage.getItem(COUNCIL_STORE_KEY)||'null');
    if(raw&&raw.version===2&&Array.isArray(raw.profiles)&&Array.isArray(raw.events)&&Array.isArray(raw.sessions)){raw.meta=raw.meta||{};raw.achievements=raw.achievements||{};return councilApplyBootstrap(raw)}
  }catch(e){}
  return councilMigrateLegacy();
}
function councilSaveStore(store){try{localStorage.setItem(COUNCIL_STORE_KEY,JSON.stringify(store))}catch(e){}}
function councilMigrateLegacy(){
  const store=councilEmptyStore();let old=null;
  try{old=JSON.parse(localStorage.getItem(COUNCIL_LEGACY_KEY)||'null')}catch(e){}
  if(old&&Array.isArray(old.events)){
    const profileFor=(name,key)=>{
      const norm=councilNormalizeName(name||key||'Unknown');
      let p=store.profiles.find(x=>x.aliasKeys.includes(norm));
      if(!p){p={id:councilNewId('p'),displayName:String(name||key||'Unknown').trim()||'Unknown',aliases:[String(name||key||'Unknown').trim()||'Unknown'],aliasKeys:[norm],createdAt:Date.now()};store.profiles.push(p)}
      return p;
    };
    old.events.forEach(e=>{const p=profileFor(e.player,e.playerKey);store.events.push({...e,playerId:p.id,player:p.displayName,playerKey:p.id})});
    Object.entries(old.achievements||{}).forEach(([legacyKey,list])=>{const event=old.events.find(e=>e.playerKey===legacyKey),p=profileFor(event?.player||legacyKey,legacyKey);store.achievements[p.id]=(list||[]).map(a=>({...a,source:a.source||'legacy'}))});
  }
  try{if(old)localStorage.removeItem(COUNCIL_LEGACY_KEY)}catch(e){}
  return councilApplyBootstrap(store);
}
function councilFindProfile(store,nameOrId){
  const raw=String(nameOrId||'').trim();if(!raw)return null;
  const direct=store.profiles.find(p=>p.id===raw);if(direct)return direct;
  const key=councilNormalizeName(raw);return store.profiles.find(p=>(p.aliasKeys||[]).includes(key)||councilNormalizeName(p.displayName)===key)||null;
}
function councilApplyBootstrap(store){
  store.meta=store.meta||{};if((store.meta.joshuaChampionSeed||0)>=COUNCIL_JOSHUA_SEED_VERSION)return store;
  let joshua=councilFindProfile(store,'Joshua'),josh=councilFindProfile(store,'Josh'),target=joshua||josh;
  if(!target){target={id:councilNewId('p'),displayName:'Joshua',aliases:['Joshua','Josh'],aliasKeys:['joshua','josh'],createdAt:Date.now()};store.profiles.push(target)}
  if(joshua&&josh&&joshua.id!==josh.id){const source=target.id===joshua.id?josh:joshua;store.events.forEach(e=>{if(e.playerId===source.id||e.playerKey===source.id){e.playerId=target.id;e.playerKey=target.id;e.player='Joshua'}});store.sessions.forEach(s=>{s.players?.forEach(p=>{if(p.profileId===source.id){p.profileId=target.id;p.name='Joshua'}});if(s.winnerId===source.id){s.winnerId=target.id;s.winnerName='Joshua'}});store.achievements[target.id]=[...(store.achievements[target.id]||[]),...(store.achievements[source.id]||[])].filter((a,i,arr)=>arr.findIndex(x=>x.title===a.title)===i);delete store.achievements[source.id];target.aliases=[...(target.aliases||[]),source.displayName,...(source.aliases||[])];store.profiles=store.profiles.filter(p=>p.id!==source.id)}
  target.displayName='Joshua';target.aliases=[...(target.aliases||[]),'Joshua','Josh'].filter((a,i,arr)=>arr.findIndex(x=>councilNormalizeName(x)===councilNormalizeName(a))===i);target.aliasKeys=target.aliases.map(councilNormalizeName);target.legacy={...(target.legacy||{}),games:Math.max(Number(target.legacy?.games)||0,2),wins:Math.max(Number(target.legacy?.wins)||0,2),winStreak:Math.max(Number(target.legacy?.winStreak)||0,2),note:'Entered Council records as the verified back-to-back reigning champion before automated session tracking began.'};
  const list=store.achievements[target.id]||[];if(!list.some(a=>a.title==='GOLDEN BANANA DYNASTY'))list.push({title:'GOLDEN BANANA DYNASTY',copy:'Arrived in Council records carrying two consecutive victories. The fruit was already hereditary.',source:'legacy',ts:Date.now()});store.achievements[target.id]=list;store.meta.joshuaChampionSeed=COUNCIL_JOSHUA_SEED_VERSION;councilSaveStore(store);return store;
}
function councilResolveProfile(name,create=true){
  const store=councilLoadStore();let p=councilFindProfile(store,name);if(p||!create)return p;
  const displayName=String(name||'Unknown').trim()||'Unknown',key=councilNormalizeName(displayName);
  p={id:councilNewId('p'),displayName,aliases:[displayName],aliasKeys:[key],createdAt:Date.now()};store.profiles.push(p);councilSaveStore(store);return p;
}
function councilProfileName(id){const store=councilLoadStore(),p=councilFindProfile(store,id);return p?.displayName||String(id||'Unknown')}
function councilBananaHolder(store=councilLoadStore()){const id=store?.meta?.bananaHolderId;if(id){const direct=councilFindProfile(store,id);if(direct)return direct}const byName=store?.meta?.bananaHolderName?councilFindProfile(store,store.meta.bananaHolderName):null;if(byName){store.meta.bananaHolderId=byName.id;return byName}return store?.meta?.bananaHolderName?{id:null,displayName:store.meta.bananaHolderName,sharedOnly:true}:null}
function councilBananaAnchorHolder(store=councilLoadStore()){const id=store?.meta?.bananaAnchorHolderId||store?.meta?.bananaHolderId;if(!id)return null;return councilFindProfile(store,id)}
async function councilFetchSharedState(){
  try{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1800);
    const r=await fetch(COUNCIL_SHARED_STATE_URL,{method:'GET',headers:{Accept:'application/json'},signal:controller.signal});clearTimeout(timer);
    if(!r.ok)return null;return await r.json();
  }catch(e){return null}
}
async function councilPushSharedBanana(profileOrNull){
  try{
    const payload={holderName:profileOrNull?.displayName||null};
    const r=await fetch(COUNCIL_SHARED_STATE_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    return r.ok?await r.json():null;
  }catch(e){return null}
}
async function councilSyncSharedBanana(){
  const shared=await councilFetchSharedState();if(!shared||!Object.prototype.hasOwnProperty.call(shared,'holderName'))return null;
  const store=councilLoadStore();store.meta=store.meta||{};if(store.meta.previewCrown)return null;store.meta.bananaHolderName=shared.holderName||null;
  const local=shared.holderName?councilFindProfile(store,shared.holderName):null;
  store.meta.bananaHolderId=local?.id||null;store.meta.bananaAnchorHolderId=local?.id||null;store.meta.bananaAnchorAt=shared.updatedAt?Math.max(0,Date.parse(shared.updatedAt)||Date.now()):Date.now();
  councilSaveStore(store);
  try{if(document?.querySelector?.('#historyView.active')&&typeof councilRenderArchive==='function')councilRenderArchive()}catch(e){}
  return shared;
}
function councilRebuildBanana(store){
  store.meta=store.meta||{};
  let anchorId=store.meta.bananaAnchorHolderId||store.meta.bananaHolderId||null;const anchorAt=Math.max(0,Number(store.meta.bananaAnchorAt)||0);if(!anchorId&&store.meta.bananaHolderName){const named=councilFindProfile(store,store.meta.bananaHolderName);if(named){anchorId=named.id;store.meta.bananaAnchorHolderId=named.id;store.meta.bananaHolderId=named.id}}
  let holderId=anchorId&&councilFindProfile(store,anchorId)?anchorId:null;
  const ordered=[...(store.sessions||[])].filter(s=>s.status==='complete'&&s.winnerId).sort((a,b)=>(a.completedAt||a.startedAt||0)-(b.completedAt||b.startedAt||0));
  for(const s of ordered){
    const when=Number(s.completedAt||s.startedAt||0);
    if(!holderId||!anchorAt||when<anchorAt)continue
    const before=holderId,atStake=Boolean((s.players||[]).some(p=>p.profileId===before));
    s.bananaAtStake=atStake;s.bananaHolderBeforeId=before;
    if(atStake&&s.winnerId)holderId=s.winnerId;
    s.bananaHolderAfterId=holderId;
  }
  store.meta.bananaHolderId=holderId||null;
  if(holderId){const p=councilFindProfile(store,holderId);store.meta.bananaHolderName=p?.displayName||null}else store.meta.bananaHolderName=null;
  return holderId?councilFindProfile(store,holderId):null;
}
function councilSetBananaHolder(profileId){
  const store=councilLoadStore(),profile=profileId?councilFindProfile(store,profileId):null;
  store.meta=store.meta||{};store.meta.bananaAnchorHolderId=profile?.id||null;store.meta.bananaAnchorAt=Date.now();store.meta.bananaHolderId=profile?.id||null;store.meta.bananaHolderName=profile?.displayName||null;
  councilSaveStore(store);councilPushSharedBanana(profile);return profile;
}
function councilBananaPreviewForSession(session,store=councilLoadStore()){
  const holder=councilBananaHolder(store),seated=Boolean(holder&&(session?.players||[]).some(p=>p.profileId===holder.id));
  return{holder,seated,atStake:Boolean(holder&&seated)};
}
function councilDeleteSession(sessionId){
  const store=councilLoadStore(),session=(store.sessions||[]).find(s=>s.id===sessionId);if(!session)return null;
  const eventIds=new Set((store.events||[]).filter(e=>e.sessionId===sessionId).map(e=>e.id));
  store.events=(store.events||[]).filter(e=>e.sessionId!==sessionId);
  Object.keys(store.achievements||{}).forEach(pid=>store.achievements[pid]=(store.achievements[pid]||[]).filter(a=>a.sourceSessionId!==sessionId&&!eventIds.has(a.sourceEventId)));
  store.sessions=(store.sessions||[]).filter(s=>s.id!==sessionId);
  const holder=councilRebuildBanana(store);councilRebuildResultAchievements(store);councilSaveStore(store);councilPushSharedBanana(holder);
  if(typeof state!=='undefined'&&state.councilSessionId===sessionId)state.councilSessionId=null;
  return session;
}
function councilPlayerKey(name){return councilResolveProfile(name,true).id}
function councilLoadMemory(){const s=councilLoadStore();return{events:s.events,achievements:s.achievements}}
function councilSaveMemory(m){const s=councilLoadStore();if(Array.isArray(m?.events))s.events=m.events;if(m?.achievements)s.achievements=m.achievements;councilSaveStore(s)}
function councilCompletedSessionsFor(profileId){return councilLoadStore().sessions.filter(s=>s.status==='complete'&&(s.players||[]).some(p=>p.profileId===profileId)).sort((a,b)=>(b.completedAt||b.startedAt||0)-(a.completedAt||a.startedAt||0))}
function councilHistoryFor(playerOrId){
  const store=councilLoadStore(),profile=councilFindProfile(store,playerOrId)||councilResolveProfile(playerOrId,true),events=store.events.filter(e=>e.playerId===profile.id||e.playerKey===profile.id),legacy=profile.legacy||{};
  const modernGames=store.sessions.filter(s=>s.status==='complete'&&(s.players||[]).some(p=>p.profileId===profile.id)).sort((a,b)=>(b.completedAt||b.startedAt||0)-(a.completedAt||a.startedAt||0)),modernWins=modernGames.filter(s=>s.winnerId===profile.id),last=modernGames[0]||null;let modernStreak=0;for(const game of modernGames){if(game.winnerId===profile.id)modernStreak++;else break}
  const legacyGames=Math.max(0,Number(legacy.games)||0),legacyWins=Math.max(0,Number(legacy.wins)||0),legacyStreak=Math.max(0,Number(legacy.winStreak)||0),games=modernGames.length+legacyGames,wins=modernWins.length+legacyWins,winStreak=modernGames.length===0?legacyStreak:(modernStreak===modernGames.length?modernStreak+legacyStreak:modernStreak),lastSeat=last?.players?.find(p=>p.profileId===profile.id);
  const holdsBanana=store.meta?.bananaHolderId===profile.id,bananaDefenses=store.sessions.filter(s=>s.status==='complete'&&s.bananaAtStake&&s.bananaHolderBeforeId===profile.id&&s.winnerId===profile.id).length,bananaTakes=store.sessions.filter(s=>s.status==='complete'&&s.bananaAtStake&&s.bananaHolderBeforeId!==profile.id&&s.winnerId===profile.id).length;return{profile,events,total:events.length,factions:events.reduce((a,e)=>(a[e.faction]=(a[e.faction]||0)+1,a),{}),speakerCount:events.filter(e=>e.speaker).length,achievements:store.achievements[profile.id]||[],games,wins,winRate:games?Math.round((wins/games)*100):0,winStreak,holdsBanana,bananaDefenses,bananaTakes,legacyRecord:legacy.note||'',lastGame:last?{date:last.completedAt||last.startedAt,faction:lastSeat?.faction||null,won:last.winnerId===profile.id,winnerName:last.winnerName||councilProfileName(last.winnerId),vp:last.winnerVp??null,note:last.note||''}:null};
}
function councilContext(a,f){
  const player=playerName(a.playerIdx),history=councilHistoryFor(player),profile=history.profile;
  return{seed:state.seed,sessionId:state.councilSessionId||null,player:profile.displayName,playerId:profile.id,playerKey:profile.id,pickNumber:state.current+1,totalPlayers:state.players,speaker:Boolean(a.speaker??a.pos===0),faction:f.name,tag:f.tag,blurb:f.blurb,expansion:E[f.exp]?.name||f.exp,offered:a.options.map(x=>x.name),rejected:a.options.filter(x=>x.name!==f.name).map(x=>x.name),alreadyPicked:state.picks.map(p=>({player:playerName(p.playerIdx),faction:p.faction.name,pick:p.pos+1})),history:{totalDraftPicks:history.total,factions:history.factions,speakerCount:history.speakerCount,achievements:history.achievements,games:history.games,wins:history.wins,winRate:history.winRate,winStreak:history.winStreak,holdsBanana:history.holdsBanana,bananaDefenses:history.bananaDefenses,bananaTakes:history.bananaTakes,legacyRecord:history.legacyRecord,lastGame:history.lastGame}};
}
function councilEventId(ctx){return`${ctx.sessionId||ctx.seed}|${ctx.pickNumber}|${ctx.playerId||ctx.playerKey}`}
function councilCurrentSession(store=councilLoadStore()){return state.councilSessionId?store.sessions.find(s=>s.id===state.councilSessionId)||null:null}
function councilStartSession(){
  const id=councilNewId('s');state.councilSessionId=id;
  const resolved=state.assignments.map((a,i)=>{const p=councilResolveProfile(playerName(a.playerIdx),true);return{profileId:p.id,name:p.displayName,order:i+1,speaker:Boolean(a.speaker??i===0),faction:null}}),store=councilLoadStore();
  store.sessions.push({id,seed:state.seed,startedAt:Date.now(),completedAt:null,status:'drafted',expansions:[...state.exp],players:resolved,winnerId:null,winnerName:null,winnerVp:null,note:''});councilSaveStore(store);return id;
}
function councilSyncSessionPick(ctx,faction){const store=councilLoadStore(),session=store.sessions.find(s=>s.id===(ctx.sessionId||state.councilSessionId));if(!session)return;const seat=session.players.find(p=>p.profileId===(ctx.playerId||ctx.playerKey));if(seat)seat.faction=faction||null;councilSaveStore(store)}
function councilRecordPick(ctx){
  const store=councilLoadStore(),id=councilEventId(ctx),pid=ctx.playerId||ctx.playerKey;store.events=store.events.filter(e=>e.id!==id);store.achievements[pid]=(store.achievements[pid]||[]).filter(a=>a.sourceEventId!==id);
  store.events.push({id,sessionId:ctx.sessionId||state.councilSessionId||null,seed:ctx.seed,player:ctx.player,playerId:pid,playerKey:pid,faction:ctx.faction,pickNumber:ctx.pickNumber,speaker:ctx.speaker,ts:Date.now()});if(store.events.length>500)store.events=store.events.slice(-500);councilSaveStore(store);councilSyncSessionPick(ctx,ctx.faction);
  const h=councilHistoryFor(pid),achievement=councilAchievementFor(ctx,h);if(achievement){const fresh=councilLoadStore(),list=fresh.achievements[pid]||[];if(!list.some(x=>x.title===achievement.title)){list.push({...achievement,source:'draft',sourceEventId:id,ts:Date.now()});fresh.achievements[pid]=list;councilSaveStore(fresh);return achievement}}return null;
}
function councilForgetPick(id){
  if(!id)return;const store=councilLoadStore(),event=store.events.find(e=>e.id===id);store.events=store.events.filter(e=>e.id!==id);if(event){store.achievements[event.playerId]=(store.achievements[event.playerId]||[]).filter(a=>a.sourceEventId!==id);const session=store.sessions.find(s=>s.id===event.sessionId);const seat=session?.players?.find(p=>p.profileId===event.playerId);if(seat)seat.faction=null}councilSaveStore(store);
}
function councilUpdateSessionRoster(){const store=councilLoadStore(),session=councilCurrentSession(store);if(!session)return;state.picks.forEach(p=>{const profile=councilFindProfile(store,playerName(p.playerIdx)),seat=profile?session.players.find(x=>x.profileId===profile.id):null;if(seat)seat.faction=p.faction.name});councilSaveStore(store)}
function councilRebuildResultAchievements(store){
  Object.keys(store.achievements).forEach(pid=>store.achievements[pid]=(store.achievements[pid]||[]).filter(a=>a.source!=='session'));
  const defenses={};[...store.sessions].filter(s=>s.status==='complete'&&s.winnerId&&s.bananaAtStake).sort((a,b)=>(a.completedAt||a.startedAt||0)-(b.completedAt||b.startedAt||0)).forEach(s=>{
    const prior=s.bananaHolderBeforeId,pid=s.winnerId;
    if(pid===prior)defenses[pid]=(defenses[pid]||0)+1;else{if(prior)defenses[prior]=0;defenses[pid]=0}
    if((defenses[pid]||0)===2){const list=store.achievements[pid]||[];if(!list.some(a=>a.title==='GOLDEN BANANA DYNASTY'))list.push({title:'GOLDEN BANANA DYNASTY',copy:'Defend the Golden Banana in two recorded Banana games. The fruit has become hereditary.',source:'session',sourceSessionId:s.id,ts:s.completedAt||Date.now()});store.achievements[pid]=list}
  });
}
function councilCompleteSession(sessionId,{winnerId,vp=null,note='',chamberResults,localOnly=false}){const store=councilLoadStore(),session=store.sessions.find(s=>s.id===sessionId);if(!session)return null;const winner=session.players.find(p=>p.profileId===winnerId);if(!winner)return null;if(session.forecasts&&chamberResults)session.chamberResults=chamberResults;const wasComplete=session.status==='complete';session.status='complete';if(!wasComplete||!session.completedAt)session.completedAt=Date.now();session.winnerId=winnerId;session.winnerName=winner.name;session.winnerVp=vp===''||vp==null?null:Number(vp);session.note=String(note||'').trim().slice(0,500);const holder=councilRebuildBanana(store);councilRebuildResultAchievements(store);if(localOnly)store.meta.previewCrown=true;councilSaveStore(store);if(!localOnly)councilPushSharedBanana(holder);return session}
function councilAddAlias(profileId,alias){
  const clean=String(alias||'').trim(),key=councilNormalizeName(clean);if(!clean||!key)return false;const store=councilLoadStore(),target=store.profiles.find(p=>p.id===profileId);if(!target)return false;const source=store.profiles.find(p=>p.id!==profileId&&((p.aliasKeys||[]).includes(key)||councilNormalizeName(p.displayName)===key));
  if(source){store.events.forEach(e=>{if(e.playerId===source.id||e.playerKey===source.id){e.playerId=target.id;e.playerKey=target.id;e.player=target.displayName}});store.sessions.forEach(s=>{s.players?.forEach(p=>{if(p.profileId===source.id){p.profileId=target.id;p.name=target.displayName}});if(s.winnerId===source.id){s.winnerId=target.id;s.winnerName=target.displayName}});if(store.meta?.bananaHolderId===source.id)store.meta.bananaHolderId=target.id;if(store.meta?.bananaAnchorHolderId===source.id)store.meta.bananaAnchorHolderId=target.id;store.achievements[target.id]=[...(store.achievements[target.id]||[]),...(store.achievements[source.id]||[])].filter((a,i,arr)=>arr.findIndex(x=>x.title===a.title)===i);delete store.achievements[source.id];if(source.legacy)target.legacy={...(target.legacy||{}),games:Math.max(Number(target.legacy?.games)||0,Number(source.legacy.games)||0),wins:Math.max(Number(target.legacy?.wins)||0,Number(source.legacy.wins)||0),winStreak:Math.max(Number(target.legacy?.winStreak)||0,Number(source.legacy.winStreak)||0),note:target.legacy?.note||source.legacy.note||''};target.aliases=[...(target.aliases||[]),source.displayName,...(source.aliases||[])];store.profiles=store.profiles.filter(p=>p.id!==source.id)}
  target.aliases=[...(target.aliases||[]),clean].filter((a,i,arr)=>arr.findIndex(x=>councilNormalizeName(x)===councilNormalizeName(a))===i);target.aliasKeys=target.aliases.map(councilNormalizeName);councilRebuildBanana(store);councilRebuildResultAchievements(store);councilSaveStore(store);return true;
}
function councilClearTestRecords(){const store=councilLoadStore(),isTest=p=>[p.displayName,...(p.aliases||[])].some(n=>/^test(?:\s*\d+)?$/i.test(String(n).trim())||/^test\d+$/i.test(String(n).trim())),ids=new Set(store.profiles.filter(isTest).map(p=>p.id));if(!ids.size)return 0;store.events=store.events.filter(e=>!ids.has(e.playerId));store.sessions=store.sessions.filter(s=>!(s.players||[]).some(p=>ids.has(p.profileId)));ids.forEach(id=>delete store.achievements[id]);store.profiles=store.profiles.filter(p=>!ids.has(p.id));if(ids.has(store.meta?.bananaHolderId)||ids.has(store.meta?.bananaAnchorHolderId)){store.meta.bananaHolderId=null;store.meta.bananaAnchorHolderId=null;store.meta.bananaAnchorAt=0}councilRebuildBanana(store);councilRebuildResultAchievements(store);councilSaveStore(store);return ids.size}
function councilWipeAllMemory(){const store=councilEmptyStore();store.meta.joshuaChampionSeed=COUNCIL_JOSHUA_SEED_VERSION;store.meta.bananaHolderId=null;store.meta.bananaAnchorHolderId=null;store.meta.bananaAnchorAt=0;councilSaveStore(store);state.councilSessionId=null}

try{setTimeout(()=>councilSyncSharedBanana(),120)}catch(e){}
