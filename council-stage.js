// Presentation only. No draft actions or storage access.
window.CouncilStage=(()=>{
  const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  function scenery(){
    return `<div class="pc-sky" aria-hidden="true"></div>
    <div class="pc-eclipse" aria-hidden="true"></div>
    <div class="pc-sun" aria-hidden="true"></div>
    <canvas class="pc-flight" aria-hidden="true"></canvas>
    <div class="pc-sentinel" aria-hidden="true">
      <svg viewBox="-150 -74 300 148">
        <defs>
          <radialGradient id="pc-iris"><stop stop-color="#180927"/><stop offset=".42" stop-color="#e4fbff"/><stop offset=".56" stop-color="#81eeff"/><stop offset=".78" stop-color="#7270ff"/><stop offset="1" stop-color="#201438"/></radialGradient>
          <linearGradient id="pc-lid" x2="0" y2="1"><stop stop-color="#a57932"/><stop offset=".45" stop-color="#fff7cb"/><stop offset="1" stop-color="#d5a957"/></linearGradient>
          <clipPath id="pc-slit"><path d="M-94 0Q0 -84 94 0Q0 84 -94 0Z"/></clipPath>
        </defs>
        <g fill="none" stroke="#ecc675">
          <path d="M-148 0H-99M99 0H148M-79 -19Q0 -83 79 -19M-79 19Q0 83 79 19" opacity=".65"/>
          <path d="M-70 -31Q0 -87 70 -31M-70 31Q0 87 70 31" opacity=".32"/>
          <path d="M0 -72L4 -59L0 -46L-4 -59ZM0 72L4 59L0 46L-4 59ZM-136 0L-122 -4L-108 0L-122 4ZM136 0L122 -4L108 0L122 4Z" fill="#ffd88a"/>
        </g>
        <g class="pc-lids">
          <path d="M-100 0Q0 -89 100 0Q0 89 -100 0Z" fill="#070718" stroke="url(#pc-lid)" stroke-width="4"/>
          <g clip-path="url(#pc-slit)">
            <g class="pc-iris">
              <circle r="41" fill="url(#pc-iris)" stroke="#ffe59a" stroke-width="2"/>
              <g class="pc-dial" stroke="white" opacity=".65">${series(72,i=>'<path transform="rotate('+5*i+')" d="M0 -39v'+(5+9*Math.pow(Math.sin(i*7),2))+'"/>')}</g>
              <circle class="pc-pupil" r="19" fill="#020316" stroke="#fff9cc" stroke-width="2"/>
              <path d="M0 -10L3 -2L10 0L3 2L0 10L-3 2L-10 0L-3 -2Z" fill="white"/>
              <circle cx="-15" cy="-18" r="5" fill="white"/>
            </g>
          </g>
        </g>
      </svg>
    </div>`;
  }

  function regalia(){
    return `<svg class="pc-regalia" viewBox="-270 -148 540 280" aria-hidden="true">
      <defs>
        <linearGradient id="pc-foil" x1=".1" y1=".1" x2=".65" y2="1">
          <stop stop-color="#78400a"/><stop offset=".16" stop-color="#fff6bf"/><stop offset=".35" stop-color="#d08a18"/>
          <stop offset=".55" stop-color="#ffda5b"/><stop offset=".7" stop-color="#fff8bf"/><stop offset=".88" stop-color="#bd6d05"/><stop offset="1" stop-color="#733805"/>
        </linearGradient>
        <linearGradient id="pc-plume" x2=".35" y2="1">
          <stop stop-color="#fffedd"/><stop offset=".5" stop-color="#d39a35"/><stop offset="1" stop-color="#794210"/>
        </linearGradient>
        <g id="pc-wing">
          ${series(8,i=>'<path d="M77 4Q120 -22 158 -23Q211 -24 253 -90Q227 -17 178 -5Q124 7 77 20Z" transform="rotate('+(i*5-5)+' 80 0) scale('+(1-i*.045)+' 1)" fill="url(#pc-plume)" stroke="#ffdc84" stroke-width="1.3"/>')}
          <path d="M82 13Q129 -27 178 -19Q134 2 120 41Z" fill="url(#pc-foil)"/>
        </g>
      </defs>
      <g class="pc-wings"><use href="#pc-wing"/><use href="#pc-wing" transform="scale(-1 1)"/></g>
      <g transform="translate(0 15)">
        <circle r="104" fill="#260f03" stroke="url(#pc-foil)" stroke-width="6"/>
        <circle r="87" fill="#451d06" stroke="#ffdc80"/>
        <g class="pc-dial" fill="#ffec99">${series(48,i=>'<path d="M0 -100L2 -94L0 -90L-2 -94Z" transform="rotate('+7.5*i+')"/>')}</g>
        <g transform="scale(1.24)" stroke="#fff2ad" stroke-width="1.1">
          <path d="M-59 14Q-56 8 -48 15C-23 25 24 0 28 -32L30 -51L41 -55L43 -39C70 20 2 71 -52 28Z" fill="url(#pc-foil)"/>
          <path d="M-52 21Q11 51 41 -33Q33 31 -26 31Z" fill="#9b5306" stroke="none"/>
          <path d="M-45 20Q16 28 33 -31M-46 27Q14 59 45 -20" fill="none" stroke-width="1.6"/>
          <path d="M31 -49L40 -53L41 -47L30 -44Z" fill="#985512"/>
        </g>
        ${series(3,i=>'<path fill="white" d="M0 -12L2 -2L10 0L2 2L0 12L-2 2L-10 0L-2 -2Z" transform="translate('+['-47 -21','-15 -43','50 45'][i]+')"/>')}
      </g>
      <g class="pc-diadem" fill="url(#pc-foil)" stroke="#ffefad" stroke-width="1.6">
        <path d="M-64 -120L-31 -99L-32 -124L-14 -107L0 -140L14 -107L32 -124L31 -99L64 -120L46 -76Q0 -86 -46 -76Z"/>
        <path d="M-48 -76Q0 -86 48 -76L46 -65Q0 -76 -46 -65Z"/>
        <path d="M0 -119L9 -102L0 -90L-9 -102Z" fill="#812935"/>
        ${series(5,i=>'<circle cx="'+[-64,-32,0,32,64][i]+'" cy="'+[-120,-124,-140,-124,-120][i]+'" r="4"/>')}
      </g>
    </svg>`;
  }

  function create(root){
    const eye=root.querySelector('.pc-sentinel'),canvas=root.querySelector('canvas');
    const ctx=canvas.getContext('2d'), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rand=Math.random, stars=Array.from({length:540},()=>({x:rand()*2-1,y:rand()*2-1,z:.05+rand(),m:rand()}));
    let width,height,frame,then=performance.now(),jump=-5000,paused=false,level=0,source,analyser;
    let device=false,scene={},lastGlitch=0,burst=[],bus;
    const wave=new Float32Array(1024);
    function resize(){
      width=innerWidth;height=innerHeight;
      const dpr=Math.min(devicePixelRatio||1,1.6,2200/width);
      canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    function listen(input,synthetic=false){
      if(source&&analyser){try{source.disconnect(analyser)}catch{}}
      source=input;device=synthetic;analyser=null;
      if(!source)return;
      try{
        analyser=source.context.createAnalyser();analyser.fftSize=wave.length;
        // Parallel meter. Never feed the detector back into the speaker output.
        source.connect(analyser);
      }catch{analyser=null}
    }
    function meter(now){
      let target=0;
      if(analyser){
        analyser.getFloatTimeDomainData(wave);
        let energy=0;for(const v of wave)energy+=v*v;
        target=Math.min(1,Math.sqrt(energy/wave.length)*6.5);
      }else if(device)target=.35+.18*Math.sin(now/88);
      level+=(target-level)*(level<target?.52:.15);
      const p=reduced?0:level;
      eye.style.setProperty('--aperture',String(1-p*.46));
      eye.style.setProperty('--focus',String(1+p*.15));
      eye.style.setProperty('--lids',String(1-p*(scene.seat?.i>=0?.41:.16)));
      eye.style.setProperty('--aura',(5+level*22)+'px');
      eye.style.setProperty('--lit',String(1+level*.68));
      if(!reduced&&scene.seat&&level>.46&&now-lastGlitch>9500&&scene.seat.i%3===2){
        lastGlitch=now;
        eye.querySelector('svg').animate([{transform:'translate(0)'},{transform:'translate(-4px,1px) skewX(-10deg)',filter:'hue-rotate(95deg)'},{transform:'translate(3px,-1px)'},{transform:'translate(0)'}],{duration:145});
      }
    }
    function draw(now){
      frame=requestAnimationFrame(draw);
      if(paused||now-then<15)return;
      const dt=Math.min(45,now-then);then=now;meter(now);
      if(reduced)return;
      ctx.clearRect(0,0,width,height);
      const warp=Math.sin(Math.PI*Math.min(1,(now-jump)/1140))**3;
      const dz=(.000017+.00145*warp)*dt;
      const gold=scene.gold||scene.rise;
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
        burst.push({x:width*(.5+side*.4),y:height*.86,start:performance.now()+rand()*480,life:2650+rand()*2500,
          color:['#ffb536','#fff3ab','#e59616','#fffce5'][i%4],dx:-side*width*(rand()*.9-.12),
          dy:-height*(2.4+rand()*2.5),gravity:height*5.1,foil:true});
      }
    }
    // The fanfare is synthesised locally. Formant peaks shape a small choir
    // of detuned voices. Everything funnels through a cancellable effects bus.
    let effects=Boolean(councilVoiceEnabled||musicOn);
    const toggle=root.querySelector('[data-score]');
    function setLabel(){
      toggle.textContent=effects?'FX on':'FX off';
      toggle.setAttribute('aria-pressed',String(effects));
    }
    function fade(){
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
        hit();
        const crown=kind==='crown';
        const chord=crown?[98,146.832,196,246.942,293.665,392]:[130.813,196,261.626,329.628,392,523.25];
        chord.forEach((f,i)=>{
          const partials=new Float32Array(32);
          for(let h=1;h<32;h++){
            const peak=(c,w)=>Math.exp(-(((h*f-c)/w)**2));
            partials[h]=(.48+3.7*peak(750,110)+2.8*peak(1160,130)+peak(2760,220))/h;
          }
          const vowel=a.createPeriodicWave(new Float32Array(32),partials);
          for(const offset of [-.004,.003])note(f*(1+offset),i*.048,5.7,.035,vowel,.39,f*(1-offset*.5));
          note(f*2,.25+i*.115,2.5,.021,'triangle',.065);
        });
        if(crown)[783.99,987.77,1174.66,1567.98].forEach((f,i)=>note(f,.12*i,2.7,.028,'sine',.01));
      }catch{/* Continue in text mode on devices without Web Audio. */}
    }
    setLabel();toggle.onclick=()=>{effects=!effects;setLabel();if(!effects)fade();else sound('hit')};
    function leave(target){
      listen(null);fade();dissolve();
      if(!scene.prelude&&!scene.rise&&!target.prelude){
        jump=performance.now();sound('sweep');
      }
      root.classList.add('pc-out');
    }
    function enter(next){
      scene=next;
      root.classList.remove('pc-out');
      root.classList.toggle('pc-awake',scene.icon==='eye');
      root.classList.toggle('pc-blackout',!!scene.prelude);
      root.classList.toggle('pc-rise',!!scene.rise);
      root.classList.toggle('pc-royal',!!(scene.gold||scene.rise));
      if(next.rise||next.gold){sound(next.rise?'choir':'crown',next.rise?.05:.48);confetti()}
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
