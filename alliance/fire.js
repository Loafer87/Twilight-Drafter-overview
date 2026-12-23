// Heat rises from the two glyphs in a fixed-size surface, even on a 4K TV.
// The text above it stays sharp and readable if animation is disabled.
// Do the one-time fuel and turbulence work before the title starts.
window.AllianceFire=canvas=>window.AllianceFire.prepare(canvas)?.();
window.AllianceFire.prepare=function(canvas){
  if(!canvas)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const w=canvas.width=256,h=canvas.height=224;
  const frame=ctx.createImageData(w,h),rgba=frame.data;
  ctx.font='italic 700 96px Rajdhani, sans-serif';
  ctx.textAlign='center';
  ctx.letterSpacing='-4px';
  const m=ctx.measureText('VS');
  ctx.fillText('VS',128,158+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
  const fuel=ctx.getImageData(0,0,w,h).data;
  ctx.clearRect(0,0,w,h);
  const palette=new Uint8ClampedArray(256*4);
  const stops=[[0,120,6,0,0],[30,212,21,1,30],[68,255,42,0,155],[90,255,62,2,232],
    [115,255,123,5,250],[154,255,194,28,255],[200,255,241,138,255],[255,255,255,232,255]];
  for(let j=1;j<stops.length;j++){
    const a=stops[j-1],b=stops[j];
    for(let i=a[0];i<=b[0];i++)for(let c=0;c<4;c++)
      palette[4*i+c]=a[c+1]+(b[c+1]-a[c+1])*(i-a[0])/(b[0]-a[0]);
  }
  // Seamless, multi-scale turbulence. Sampling at different rates gives
  // the tips a sideways curl while the base clings to the letter strokes.
  const flow=new Float32Array(256*256);
  for(const size of [32,16,8,4,2]){
    const rand=Float32Array.from({length:65536},()=>Math.random()*2-1);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const a=x-x%size,b=y-y%size,c=(a+size)&255,d=(b+size)&255;
      const u=x%size/size,v=y%size/size;
      const upper=rand[b*256+a]*(1-u)+rand[b*256+c]*u;
      const lower=rand[d*256+a]*(1-u)+rand[d*256+c]*u;
      flow[y*256+x]+=(upper*(1-v)+lower*v)*Math.sqrt(size/32);
    }
  }
  let heat=new Float32Array(w*h),next=new Float32Array(w*h);
  let raf,last=-Infinity,t=0;
  let start;
  const sparks=[];
  function draw(now){
    if(!canvas.isConnected||motion.matches){ctx.clearRect(0,0,w,h);return}
    raf=requestAnimationFrame(draw);
    if(now<start||now-last<30)return;
    const age=(now-start)/1000,flash=Math.exp(-Math.max(0,age-.28)*3);
    last=now;t++;
    const wind=.55*Math.sin(.15*t);
    for(let y=2;y<h-8;y++){
      const row=((y+4*t)&255)*w,row2=((y+2*t)&255)*w;
      for(let x=8;x<w-8;x++){
        const p=y*w+x,q=4*p;
        const swirl=flow[row+x],eddy=flow[row2+((x+97+t)&255)];
        const dx=wind+2.1*swirl+.5*eddy,dy=3.1+flash*1.6+eddy;
        const ix=Math.floor(dx),iy=Math.floor(dy),base=p+ix+w*iy;
        const u=dx-ix,v=dy-iy;
        const upper=heat[base]*(1-u)+heat[base+1]*u;
        const lower=heat[base+w]*(1-u)+heat[base+w+1]*u;
        const cooling=6.4+swirl*1.8+eddy*1.7;
        const value=Math.max(0,upper*(1-v)+lower*v-cooling,fuel[q+3]*(.83+.18*swirl+.18*flash));
        next[p]=value;
        const k=Math.min(255,value*Math.min(1,y/32,(h-y-8)/18,(x-8)/32,(w-x-8)/32))<<2;
        rgba[q]=palette[k];rgba[q+1]=palette[k+1];rgba[q+2]=palette[k+2];rgba[q+3]=palette[k+3];
      }
    }
    const tmp=heat;heat=next;next=tmp;
    ctx.putImageData(frame,0,0);
    const count=Math.random()*2+flash*4;
    for(let i=0;i<count;i++){
      const x=75+Math.random()*106,y=124+Math.random()*64;
      if(fuel[4*(Math.floor(y)*w+Math.floor(x))+3])
        sparks.push({x,y,dx:(Math.random()-.5)*3,dy:2+Math.random()*3,life:1});
    }
    for(let i=sparks.length-1;i>=0;i--){
      const p=sparks[i];
      p.x+=p.dx+wind;p.y-=p.dy;p.life-=.024;
      if(p.life<=0||p.y<3){sparks.splice(i,1);continue}
      ctx.fillStyle=p.life>.7?'#fff9bb':'#ff992d';
      ctx.globalAlpha=p.life*Math.min(1,p.y/30);ctx.fillRect(p.x,p.y,1.35,p.dy);
    }
    ctx.globalAlpha=1;
  }
  return ()=>{
    start=performance.now();
    raf=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(raf);
  };
};
