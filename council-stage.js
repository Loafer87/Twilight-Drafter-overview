// Presentation only. No draft actions or storage access.
window.CouncilStage=(()=>{
  function scenery(){
    return `<div class="pc-sky" aria-hidden="true"></div>
    <div class="pc-eclipse" aria-hidden="true"></div>
    <div class="pc-sun" aria-hidden="true"></div>
    <canvas class="pc-flight" aria-hidden="true"></canvas>
    <div class="pc-sentinel council-lens" data-mood="composed"></div>`;
  }

  function regalia(){
    return '<div class="pc-regalia"><img src="golden-banana.webp" width="1440" height="686" alt="Winged Golden Banana with an amethyst crown"></div>';
  }

  function create(root){
    const core=root.querySelector('.pc-sentinel'),canvas=root.querySelector('.pc-flight');
    const ctx=canvas.getContext('2d'), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rand=Math.random, stars=Array.from({length:540},()=>({x:rand()*2-1,y:rand()*2-1,z:.05+rand(),m:rand()}));
    let width,height,frame,then=performance.now(),jump=-5000,paused=false;
    let scene={},burst=[],bus;
    function resize(){
      width=innerWidth;height=innerHeight;
      const dpr=Math.min(devicePixelRatio||1,1.6,2200/width);
      canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    function listen(input,synthetic=false){
      window.CouncilLens.listen(core,input,synthetic);
    }
    function draw(now){
      frame=requestAnimationFrame(draw);
      if(paused||now-then<15)return;
      const dt=Math.min(45,now-then);then=now;
      if(reduced)return;
      ctx.clearRect(0,0,width,height);
      const warp=Math.sin(Math.PI*Math.min(1,(now-jump)/1140))**3;
      const dz=(.000017+.00145*warp)*dt;
      const gold=scene.gold;
      ctx.fillStyle=ctx.strokeStyle=gold?'#ffdf80':'#dcd5ff';
      for(const s of stars){
        s.z-=dz;if(s.z<.045)s.z+=1;
        const x=s.x*width*.65/s.z,y=s.y*height*.65/s.z;
        if(Math.abs(x)>width*.51||Math.abs(y)>height*.51)continue;
        const px=x+width/2,py=y+height*.47;
        ctx.globalAlpha=Math.min(1,(1.1-s.z)*(.4+s.m)+warp*.38);
        const size=(.7+s.m)*Math.min(2,1/s.z);
        if(warp>.12){
          const k=Math.min(.32,warp*.09/s.z);
          ctx.beginPath();ctx.lineWidth=size*.54;ctx.moveTo(px-x*k,py-y*k);ctx.lineTo(px,py);ctx.stroke();
        }else ctx.fillRect(px,py,size,size);
      }
      for(const b of burst){
        const t=(now-b.start)/b.life;if(t<0||t>=1)continue;
        ctx.globalAlpha=Math.sin(t*Math.PI)**.6;
        ctx.fillStyle=b.color;
        const x=b.x+b.dx*t, y=b.y+b.dy*t+b.gravity*t*t;
        if(b.foil){
          ctx.save();ctx.translate(x,y);ctx.rotate(b.dx*.04+t*7);
          ctx.fillRect(-4,-2,9,5*Math.sin(t*15));ctx.restore();
        }else ctx.fillRect(x,y,b.size,b.size);
      }
      ctx.globalAlpha=1;
      burst=burst.filter(b=>now<b.start+b.life);
    }
    function dissolve(){
      const el=root.querySelector('article h2');if(!el||reduced)return;
      const rect=el.getBoundingClientRect(), style=getComputedStyle(el);
      const mask=document.createElement('canvas');mask.width=Math.ceil(rect.width);mask.height=Math.ceil(rect.height);
      if(!mask.width||!mask.height)return;
      const c=mask.getContext('2d');
      c.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      c.textAlign='center';c.textBaseline='middle';c.fillText(el.textContent,rect.width/2,rect.height/2,rect.width);
      const pixels=c.getImageData(0,0,mask.width,mask.height).data;
      for(let i=0;i<4500;i++){
        const x=Math.floor(rand()*mask.width),y=Math.floor(rand()*mask.height);
        if(pixels[(y*mask.width+x)*4+3]<90)continue;
        burst.push({x:x+rect.left,y:y+rect.top,start:performance.now()+70+rand()*110,life:390+rand()*450,
          color:rand()>.5?'#fff8cb':'#ffc55f',size:rand()*2+1,dx:(rand()-.5)*150,dy:-rand()*125,gravity:0});
      }
    }
    function confetti(){
      if(reduced)return;
      for(let i=0;i<245;i++){
        const side=i%2?1:-1;
        burst.push({x:width*(.5+side*.4),y:height*.86,start:performance.now()+720+rand()*480,life:2650+rand()*2500,
          color:['#ffb536','#fff3ab','#e59616','#fffce5'][i%4],dx:-side*width*(rand()*.9-.12),
          dy:-height*(2.4+rand()*2.5),gravity:height*5.1,foil:true});
      }
    }
    // Prepare during the spoken prelude. A late decode must never start a
    // second reveal or play the impact over the name.
    let score=null,scoreToken=0;
    function prepareScore(){
      if(score)return;
      try{
        ensureAudio();
        score=fetch('coronation.mp3').then(r=>{
          if(!r.ok)throw Error('Score unavailable');
          return r.arrayBuffer();
        }).then(bytes=>audioCtx.decodeAudioData(bytes)).catch(()=>null);
      }catch{}
    }
    async function coronation(){
      if(paused||!effects)return;
      prepareScore();
      const token=++scoreToken,started=performance.now();
      const buffer=await score;
      if(token!==scoreToken||paused||!effects)return;
      const offset=(performance.now()-started)/1000;
      if(!buffer||offset>.7){toggle.title='Coronation score unavailable';return}
      const player=audioCtx.createBufferSource();
      player.buffer=buffer;
      bus=audioCtx.createGain();
      bus.gain.value=.38+Math.min(.52,soundtrackVolume*.74);
      player.connect(bus);bus.connect(audioCtx.destination);
      player.start(0,offset);
      toggle.title='Coronation score playing';
      player.onended=()=>{player.disconnect();if(token===scoreToken)toggle.title='Ceremony sound effects'};
    }
    let effects=Boolean(councilVoiceEnabled||musicOn);
    const toggle=root.querySelector('[data-score]');
    function setLabel(){
      toggle.textContent=effects?'FX on':'FX off';
      toggle.setAttribute('aria-pressed',String(effects));
    }
    function fade(){
      scoreToken++;toggle.title='Ceremony sound effects';
      if(!bus)return;
      const last=bus,t=audioCtx.currentTime;bus=null;
      last.gain.setTargetAtTime(.00001,t,.022);
      setTimeout(()=>last.disconnect(),160);
    }
    function sound(kind,delay=0){
      if(!effects||paused)return;
      try{
        ensureAudio();const a=audioCtx, t=a.currentTime+delay;
        if(!bus){
          bus=a.createGain();bus.gain.value=.5+Math.min(.5,soundtrackVolume);
          const limiter=a.createDynamicsCompressor();limiter.threshold.value=-14;
          bus.connect(limiter);limiter.connect(a.destination);
        }
        function note(f,when,len,peak,shape='sine',attack=.035,end=f){
          const o=a.createOscillator(),g=a.createGain(),start=t+when;
          if(typeof shape==='string')o.type=shape;else o.setPeriodicWave(shape);
          o.frequency.setValueAtTime(f,start);o.frequency.exponentialRampToValueAtTime(end,start+len);
          g.gain.setValueAtTime(.00001,start);
          g.gain.exponentialRampToValueAtTime(peak,start+attack);
          g.gain.exponentialRampToValueAtTime(.00001,start+len);
          o.connect(g);g.connect(bus);o.start(start);o.stop(start+len+.02);
        }
        function hit(){
          note(113,0,1.15,.19,'sine',.03,37);
          note(98,0,1.5,.06,'triangle',.04,65.4);
        }
        if(kind==='hit'){hit();return}
        if(kind==='sweep'){
          const b=a.createBuffer(1,a.sampleRate*.95,a.sampleRate),samples=b.getChannelData(0);
          for(let i=0;i<samples.length;i++)samples[i]=2*rand()-1;
          const noise=a.createBufferSource(),filter=a.createBiquadFilter(),g=a.createGain();
          filter.type='bandpass';filter.Q.value=1.5;
          filter.frequency.setValueAtTime(240,t);filter.frequency.exponentialRampToValueAtTime(2100,t+.55);
          filter.frequency.exponentialRampToValueAtTime(155,t+.92);
          g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.066,t+.52);
          g.gain.linearRampToValueAtTime(0,t+.95);noise.buffer=b;noise.connect(filter);filter.connect(g);g.connect(bus);noise.start(t);
          return;
        }
      }catch{/* Continue in text mode on devices without Web Audio. */}
    }
    setLabel();toggle.onclick=()=>{effects=!effects;setLabel();if(!effects)fade();else if(scene.prelude)prepareScore();else if(!scene.gold)sound('hit')};
    function leave(target){
      listen(null);fade();dissolve();
      if(!scene.prelude&&!scene.gold&&!target.prelude){
        jump=performance.now();sound('sweep');
      }
      root.classList.add('pc-out');
    }
    function enter(next){
      scene=next;
      window.CouncilLens.set(core,window.CouncilLens.ceremony(next));
      root.classList.remove('pc-out');
      root.classList.toggle('pc-awake',scene.icon==='eye');
      root.classList.toggle('pc-blackout',!!scene.prelude);
      root.classList.toggle('pc-royal',!!scene.gold);
      if(next.prelude&&effects)prepareScore();
      if(next.gold){coronation();confetti()}
      else if(next.seat)sound('hit',reduced?0:.55);
    }
    resize();window.addEventListener('resize',resize);
    frame=requestAnimationFrame(draw);
    return {listen,leave,enter,reduced,
      pause(value){paused=value;root.classList.toggle('pc-paused',value);if(value){listen(null);fade()}},
      close(){listen(null);fade();cancelAnimationFrame(frame);window.removeEventListener('resize',resize)}
    };
  }
  return {create,scenery,regalia};
})();
