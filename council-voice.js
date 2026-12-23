const COUNCIL_VOICE_KEY='ti4-council-ai-voice-v1';
const COUNCIL_VOICE_VOLUME_KEY='ti4-council-ai-voice-volume-v1';
const COUNCIL_VOICE_API=location.hostname==='loafer87.github.io'?'https://twilight-drafter-overview.vercel.app/api/council-voice':'/api/council-voice';
let councilVoiceEnabled=localStorage.getItem(COUNCIL_VOICE_KEY)!=='off';
let councilVoiceVolume=Math.max(.5,Math.min(1.5,Number(localStorage.getItem(COUNCIL_VOICE_VOLUME_KEY))||1.10));
let councilVoiceSource=null,councilVoiceGain=null,councilVoiceController=null,councilVoiceRequest=0;

function councilUpdateVoiceButton(){const btn=$('#voiceBtn');if(!btn)return;btn.textContent=councilVoiceEnabled?'◉ AI Voice On':'◯ AI Voice Off';btn.style.color=councilVoiceEnabled?'var(--gold2)':'';btn.setAttribute('aria-pressed',councilVoiceEnabled?'true':'false');btn.title='Council speech is AI-generated, not a human recording.';const control=$('.voice-volume-control');if(control)control.classList.toggle('muted',!councilVoiceEnabled)}
function councilEnsureVolumeControl(){const btn=$('#voiceBtn');if(!btn||$('.voice-volume-control'))return;const wrap=document.createElement('label');wrap.className='voice-volume-control';wrap.title='Council AI voice playback volume';wrap.innerHTML=`<span id="voiceVolumeLabel">Voice ${Math.round(councilVoiceVolume*100)}%</span><input id="voiceVolume" type="range" min="50" max="150" step="5" value="${Math.round(councilVoiceVolume*100)}" aria-label="Council AI voice volume">`;btn.insertAdjacentElement('afterend',wrap);const slider=$('#voiceVolume');slider.addEventListener('input',()=>{councilVoiceVolume=Math.max(.5,Math.min(1.5,Number(slider.value)/100));localStorage.setItem(COUNCIL_VOICE_VOLUME_KEY,String(councilVoiceVolume));$('#voiceVolumeLabel').textContent=`Voice ${Math.round(councilVoiceVolume*100)}%`;if(councilVoiceGain&&audioCtx){const t=audioCtx.currentTime;councilVoiceGain.gain.cancelScheduledValues(t);councilVoiceGain.gain.setTargetAtTime(councilVoiceVolume,t,.025)}})}
function councilRestoreMusic(){if(typeof restoreMusic==='function'){restoreMusic();return}if(!musicOn||!musicMaster||!audioCtx)return;try{const t=audioCtx.currentTime;musicMaster.gain.cancelScheduledValues(t);musicMaster.gain.setValueAtTime(Math.max(.001,musicMaster.gain.value),t);musicMaster.gain.linearRampToValueAtTime(.16,t+.45)}catch(e){}}
function councilStopVoice(restore=true){window.CouncilLens?.stop();councilVoiceRequest++;if(councilVoiceController){try{councilVoiceController.abort()}catch(e){}councilVoiceController=null}if(councilVoiceSource){try{councilVoiceSource.stop()}catch(e){}try{councilVoiceSource.disconnect()}catch(e){}councilVoiceSource=null}if(councilVoiceGain){try{councilVoiceGain.disconnect()}catch(e){}councilVoiceGain=null}const intel=$('#councilIntel');intel?.classList.remove('voice-speaking','voice-loading','achievement-active');if(restore)councilRestoreMusic()}
function councilVoiceHold(el){if(!el)return;el.style.transition='opacity .13s ease';el.style.opacity='0'}
function councilVoiceReveal(el){if(!el)return;el.style.transition='opacity .13s ease';el.style.opacity='1'}
function councilAchievementHold(el){if(!el)return;$('#councilIntel')?.classList.remove('achievement-active');el.hidden=true;el.classList.remove('council-ach-pop');el.style.opacity=''}
function councilAchievementReveal(el){if(!el)return;el.hidden=false;el.style.opacity='';$('#councilIntel')?.classList.add('achievement-active');el.classList.remove('council-ach-pop');void el.offsetWidth;requestAnimationFrame(()=>el.classList.add('council-ach-pop'))}
function councilVoiceDirectorMode(result){return String(result?.directorMode||result?.performanceShape||'').trim()}
// Use the emotional performances supported by the existing voice service.
// The rate trim is intentionally small. The actor supplies the change of tone.
const councilPerformances={
  ring:{director:'flavor-ambush',rate:1.025},
  blood:{director:'council-meltdown',rate:.945},
  clerk:{director:'deadpan',rate:1.01},
  glitch:{director:'manic-fixation',rate:1.04},
  legend:{director:'solemn',rate:.91},
  composed:{director:'normal-assessment',rate:.98},
  intrigued:{director:'flavor-ambush',rate:1},
  suspicious:{director:'suspicious-approval',rate:.956},
  irritated:{director:'manic-fixation',rate:1},
  unstable:{director:'council-meltdown',rate:1.015},
  gold:{director:'solemn',mode:'verdict',rate:.943}
};
async function councilFetchSpeechBytes(text,mode,signal=null,directorMode='',mood=''){
  const performance=councilPerformances[mood];
  if(performance&&mode!=='achievement'){
    mode=performance.mode||mode;
    directorMode=performance.director;
  }
  const opts={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:String(text).trim(),mode,directorMode:String(directorMode||'').trim()})};if(signal)opts.signal=signal;const r=await fetch(COUNCIL_VOICE_API,opts);if(!r.ok)throw new Error(`voice_${r.status}`);const bytes=await r.arrayBuffer();
  bytes.provider=r.headers.get('X-Council-Voice-Provider')||'ai';
  return bytes}
async function councilSpeak(text,mode='pick',onEnded=null,onStarted=null,onUnavailable=null,preparedBytesPromise=null,directorMode='',mood=null){
  // Alliance lines already have directed cadence from synthesis. A second
  // playback-rate change would also shift pitch between the lines and shout.
  const arena=mode==='arena';
  if(arena)mode='verdict';
  if(mood===null&&mode!=='achievement')mood=window.CouncilLens?.active()?.dataset?.mood;
  if(!councilVoiceEnabled||!String(text||'').trim()){if(typeof onUnavailable==='function')onUnavailable();return}
  councilStopVoice(false);const requestId=++councilVoiceRequest,el=$('#councilIntel');el?.classList.add('voice-loading');let controller=null;
  try{
    let bytes=null;if(preparedBytesPromise)bytes=await preparedBytesPromise;if(!bytes){controller=new AbortController();councilVoiceController=controller;bytes=await councilFetchSpeechBytes(text,mode,controller.signal,directorMode,mood)}
    if(requestId!==councilVoiceRequest||!councilVoiceEnabled)return;ensureAudio();const buffer=(arena||mode==='fight')&&bytes.buffer?.getChannelData?bytes.buffer:await audioCtx.decodeAudioData(bytes.slice(0));if(requestId!==councilVoiceRequest||!councilVoiceEnabled)return;
    const source=audioCtx.createBufferSource(),gain=audioCtx.createGain(),comp=audioCtx.createDynamicsCompressor();gain.gain.value=Math.min(1.5,councilVoiceVolume*(mode==='achievement'?1.04:1));comp.threshold.value=-8;comp.knee.value=8;comp.ratio.value=3;comp.attack.value=.004;comp.release.value=.16;source.buffer=buffer;
    source.playbackRate.value=arena?1:(councilPerformances[mood]?.rate||1);
    if(window.CouncilLens?.active()?.closest?.('[data-cue="boot"]')){
      // Damaged radio channel resolves to the regular voice on the first line.
      const filter=audioCtx.createBiquadFilter(),t=audioCtx.currentTime;
      filter.type='lowpass';filter.Q.value=.65;
      filter.frequency.setValueAtTime(1450,t);
      filter.frequency.exponentialRampToValueAtTime(16000,t+1.55);
      source.connect(filter);filter.connect(gain);
    }else source.connect(gain);
    gain.connect(comp);comp.connect(audioCtx.destination);councilVoiceSource=source;councilVoiceGain=gain;councilVoiceController=null;
    el?.classList.remove('voice-loading');el?.classList.add('voice-speaking');duckMusic(Math.max(3.5,buffer.duration/source.playbackRate.value+.8));source.onended=()=>{const stillCurrent=requestId===councilVoiceRequest;if(councilVoiceSource===source)councilVoiceSource=null;if(councilVoiceGain===gain)councilVoiceGain=null;el?.classList.remove('voice-speaking');if(!stillCurrent)return;window.CouncilLens?.stop();if(typeof onEnded==='function'&&councilVoiceEnabled){setTimeout(()=>{if(requestId===councilVoiceRequest&&councilVoiceEnabled)onEnded()},110)}else councilRestoreMusic()};
    source.start();window.CouncilLens?.narration(source);if(typeof onStarted==='function')onStarted(bytes.provider,buffer.duration/source.playbackRate.value);
  }catch(e){if(e?.name==='AbortError')return;el?.classList.remove('voice-loading','voice-speaking');if(councilVoiceController===controller)councilVoiceController=null;if(typeof onUnavailable==='function')onUnavailable();console.warn('Council voice unavailable',e);councilRestoreMusic();toast('AI voice uplink unavailable • text mode continues')}
}
function councilToggleVoice(){councilVoiceEnabled=!councilVoiceEnabled;localStorage.setItem(COUNCIL_VOICE_KEY,councilVoiceEnabled?'on':'off');if(!councilVoiceEnabled)councilStopVoice();councilUpdateVoiceButton();toast(councilVoiceEnabled?'AI-generated Council voice enabled':'Council voice muted')}
function councilOfficialAchievement(result,legacy){const raw=legacy||result?.achievement||null;return typeof councilNormalizeAchievement==='function'?councilNormalizeAchievement(raw):raw}
function councilAchievementSpeech(achievement){if(!achievement?.title)return'';const parts=[`ACHIEVEMENT UNLOCKED! ${achievement.title}.`];if(achievement.copy)parts.push(String(achievement.copy));if(achievement.reward)parts.push(`Reward: ${achievement.reward}`);if(achievement.consequence)parts.push(`Consequence: ${achievement.consequence}`);return parts.join(' ').trim()}
function councilSpeakWithAchievement(result,mode,textEl,achievementEl,achievement){
  const text=String(result?.text||'').trim(),achievementSpeech=councilAchievementSpeech(achievement),directorMode=councilVoiceDirectorMode(result),sync=councilVoiceEnabled&&Boolean(text);
  if(sync)councilVoiceHold(textEl);else councilVoiceReveal(textEl);
  if(achievement&&sync)councilAchievementHold(achievementEl);else if(achievement)councilAchievementReveal(achievementEl);
  const revealAll=()=>{councilVoiceReveal(textEl);if(achievement)councilAchievementReveal(achievementEl)};
  const achievementAudio=achievementSpeech&&councilVoiceEnabled?councilFetchSpeechBytes(achievementSpeech,'achievement',null,'achievement-hijack').catch(e=>{console.warn('Council achievement prefetch unavailable',e);return null}):null;
  const speakAchievement=achievementSpeech?()=>councilSpeak(achievementSpeech,'achievement',null,()=>councilAchievementReveal(achievementEl),()=>{councilAchievementReveal(achievementEl);councilRestoreMusic()},achievementAudio,'achievement-hijack'):null;
  councilSpeak(text,mode,speakAchievement,()=>councilVoiceReveal(textEl),revealAll,null,directorMode);
}

const councilVoiceBasePick=showCouncilIntelligence;
showCouncilIntelligence=function(result,ctx,achievement,done){const official=councilOfficialAchievement(result,achievement);councilVoiceBasePick(result,ctx,official,()=>{councilStopVoice();done()});councilSpeakWithAchievement(result,'pick',$('#intelText'),$('#intelAchievement'),official)};
const councilVoiceBaseOpening=showCouncilOpening;
showCouncilOpening=function(result,ctx,done){const official=councilOfficialAchievement(result,null);councilVoiceBaseOpening(result,ctx,()=>{councilStopVoice();done()});councilSpeakWithAchievement(result,'opening',$('#intelText'),$('#intelAchievement'),official)};
const councilVoiceBaseVerdict=showCouncilVerdict;
showCouncilVerdict=function(result,ctx,done){const official=councilOfficialAchievement(result,null);councilVoiceBaseVerdict(result,ctx,()=>{councilStopVoice();done()});councilSpeakWithAchievement(result,'verdict',$('#intelText'),$('#intelAchievement'),official)};

councilEnsureVolumeControl();$('#voiceBtn')?.addEventListener('click',councilToggleVoice);councilUpdateVoiceButton();
