// The furnace. A rotating polar armour atlas projected onto a sphere. R is
// reflectance, G is radiant heat, B is habitation light. No image dependencies.
window.WarSun=(()=>{
  const {PI,sin,cos,sqrt,abs}=Math,TAU=2*PI;
  const ramp=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
  function plates(){
    const rand=rngFrom('furnace'),sheet=document.createElement('canvas');
    sheet.width=2048;sheet.height=1024;
    const g=sheet.getContext('2d',{willReadFrequently:true});
    function rect(x,y,w,h,r=0,heat=0,lamp=0){
      g.fillStyle='rgb('+r+','+heat+','+lamp+')';
      g.fillRect(x,y,w,h);
    }
    rect(0,0,2048,1024,8);
    // Radial ribs, recessed conduits and thousands of tiny bays.
    for(let i=0;i<5000;i++)rect(rand()*2048,rand()*1024,1+rand()*15,rand()*25,rand()*55,rand()<.04?170:0);
    const bands=[24,38,50,74,90,117,128,184,201,248,262,277,330,350,420,437,478,498,526,546,587,604,674,694,747,780,826];
    for(let j=0;j<bands.length-1;j++){
      const y=bands[j],h=bands[j+1]-y-2,n=y<90?20:h<22?96:48;
      const gap=2048/n;
      for(let i=0;i<n;i++){
        const x=i*gap+1,w=gap-2,v=42+Math.floor(rand()*85);
        rect(x,y,w,h,21);rect(x+1,y+1,w-2,h-4,v);
        rect(x+1,y,w-2,1,222);rect(x,y,1,h,161);
        for(let k=0;k<18;k++)rect(x+rand()*w,y+rand()*h,rand()*w*.17,rand()*h*.32,v*rand());
        if(i%4===0||h>30){
          rect(x+w*.27,y,w*.46,h*.66,15);
          rect(x+w*.3,y,w*.4,h*.59,v+19);
          rect(x+w*.38,y,w*.24,h*.44,23);
        }
        if(j===1||j===3||j===6||j===10||j===16||j===18){
          rect(x,y+2,w,h-4,6,46);
          rect(x+w*.07,y+3,w*.86,h-6,0,135+rand()*120);
          rect(x+w*.07,y+h*.48,w*.86,1,0,255);
        }else if(rand()<.58){
          for(let k=1;k<w/2-2;k+=3)if(rand()<.74)rect(x+k,y+h-4,1.55,1.85,0,86,230);
        }
      }
    }
    rect(0,0,2048,18,0,255);rect(0,19,2048,5,0,125);
    return g.getImageData(0,0,2048,1024).data;
  }
  function hull(n){
    const sheet=plates(),panel=document.createElement('canvas');
    panel.width=panel.height=n;
    const g=panel.getContext('2d'),frame=g.createImageData(n,n);
    const uv=new Uint32Array(n*n),sun=new Float32Array(n*n),sky=sun.slice(),rim=sun.slice();
    // Ship axis leans towards the viewer, with the star behind the far limb.
    const ax=-.4,ay=-.18,az=sqrt(1-ax*ax-ay*ay),s=sqrt(1-ay*ay);
    for(let i=0;i<n*n;i++){
      const x=2*((i%n)+.5)/n-1,y=2*((i/n|0)+.5)/n-1;
      if(x*x+y*y>=1)continue;
      const z=sqrt(1-x*x-y*y),v=ax*x+ay*y+az*z;
      const u=Math.atan2((y-ay*v)/s,(az*x-ax*z)/s);
      uv[i]=(Math.acos(Math.min(1,v))/PI*1024<<11)|(1024+1024*u/PI&2047);
      const key=Math.max(0,.79*x-.6*y-.41*z),fill=Math.max(0,-.7*x-.68*y+.22*z);
      sun[i]=key**2*2.25+.06;
      sky[i]=.085+fill**4*.61+Math.max(0,-.7*x+.62*y-.2*z)**4*.55;
      rim[i]=(1-z)**4*(65+key*470);
      frame.data[i*4+3]=255*Math.min(1,z*z*n*.29);
    }
    const pixels=frame.data,offsets=new Int16Array(1024);
    return function(t){
      for(let j=0;j<1024;j++)offsets[j]=t*(j<90?-48:j<128?24:j<186?-8:j<262?11:j<350?-14:9);
      const power=.26+.74*ramp((t-2.8)/2);
      for(let i=0;i<uv.length;i++){
        const id=uv[i];if(!id)continue;
        const at=((id&~2047)|((id+offsets[id>>11])&2047))*4;
        const metal=sheet[at],fire=power*sheet[at+1],ice=sheet[at+2],warm=metal*sun[i]+rim[i],blue=metal*sky[i];
        pixels[4*i]=warm+blue*.68+fire*1.7+ice*.5;
        pixels[4*i+1]=warm*.57+blue*.85+fire*.65+ice*.83;
        pixels[4*i+2]=warm*.3+blue*1.08+fire*fire*.0014+ice;
      }
      g.putImageData(frame,0,0);return panel;
    };
  }
  function create({ctx,glow,flare,spark,ship},size){
    const shade=hull(Math.min(660,Math.max(350,Math.ceil(size*2.8))));
    return function(t,r,surface){
      const breach=ramp((t-1.16)/2.62),drift=ramp((t-2.5)/5.6),blast=Math.exp(-(((t-3.61)/.21)**2));
      const sx=r*.85*drift,sy=-r*.62*drift,sr=r*(1.15-.52*drift);
      ctx.save();ctx.translate(sx,sy);
      glow(0,0,sr*3.05,'#ff5a0d',1);
      ctx.drawImage(surface,-sr,-sr,sr*2,sr*2);
      ctx.globalCompositeOperation='lighter';
      glow(0,0,sr*1.54,'#ffb11c',.78);
      // Arcing loops of plasma above the star's surface.
      for(let i=0;i<300;i++){
        const [a,b,c,d]=spark[i],angle=TAU*a+t*.036;
        const height=sr*(1.05+b*b*(.21+.14*sin(c*13+t*2))+.12*blast);
        ctx.strokeStyle=i%3?'#ff491d45':'#ffbb454a';ctx.lineWidth=sr*(.002+.009*d);
        ctx.beginPath();ctx.moveTo(sr*.94*cos(angle),sr*.94*sin(angle));
        ctx.quadraticCurveTo(height*cos(angle+.12),height*sin(angle+.12),sr*.97*cos(angle+.22*c),sr*.97*sin(angle+.22*c));ctx.stroke();
      }
      flare(sr*.64,-sr*.71,sr*.95,'#ffb232');ctx.restore();
      if(!breach)return;
      const X=-r*(.05*breach+.115*drift),Y=r*(.055*drift-.18*(1-breach)),R=r*(.39+.33*breach+.47*drift);
      ctx.save();ctx.translate(X,Y);
      // A moving, turbulent photosphere obscures the underside until breakaway.
      ctx.save();ctx.rotate(.32);
      const edge=i=>R*(-1.1+2.28*breach+.03*sin(i*.4+4*t)+.02*sin(i*1.12-7*t)+.04*sin(i*.12+t));
      function front(){
        ctx.beginPath();
        for(let i=-60;i<=60;i++)ctx.lineTo(R*i/50,edge(i));
      }
      if(breach<1){front();ctx.lineTo(1.2*R,-1.2*R);ctx.lineTo(-1.2*R,-1.2*R);ctx.clip()}
      ctx.rotate(-.32);
      ctx.drawImage(shade(t),-R,-R,2*R,2*R);
      const power=ramp((t-3.45)/1.92);
      ctx.globalCompositeOperation='lighter';
      glow(-.4*R,-.18*R,R*.51,'#ff5118',power*.7);
      flare(-.4*R,-.18*R,R*(.16+power*.26),'#ff8113');
      ctx.restore();
      ctx.save();ctx.rotate(.32);ctx.globalCompositeOperation='lighter';
      if(breach<1){
        front();ctx.lineWidth=.034*R;ctx.strokeStyle='#ffbc4d';ctx.stroke();
        for(let i=-45;i<=45;i+=3)glow(R*i/50,edge(i),R*(.12+.1*sin(i+t*7)),'#ff9324',.87);
      }
      ctx.restore();
      const burst=ramp((t-3.48)/1.7);
      if(burst>0&&burst<1){
        ctx.save();ctx.globalAlpha*=1-burst;ctx.rotate(-.22);
        ctx.strokeStyle='#ffd388aa';ctx.lineWidth=r*.024*(1-burst);
        ctx.beginPath();ctx.ellipse(0,0,R*(1+burst*3),R*(.36+burst),0,0,TAU);ctx.stroke();ctx.restore();
      }
      glow(0,0,r*3.1,'#fff4ce',blast);
      glow(0,0,r*4,'#ffeead',blast,.075);
      if(t>3.4)flare(R*.72,-R*.693,R*(.24+.49*drift),'#ff8c19');
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(const [a,b,c,d] of spark){
        const u=(b+.14*t)%1,angle=a*TAU,l=R*(.84+u*u*2.7+.35*burst);
        ctx.strokeStyle=d>.63?'#fff2beac':'#ff731eac';ctx.lineWidth=r*(.002+.009*c**6);
        const end=l+r*(.003+.033*d+.08*blast);
        ctx.beginPath();ctx.moveTo(l*cos(angle),l*sin(angle));ctx.lineTo(end*cos(angle),end*sin(angle));ctx.stroke();
      }
      ctx.restore();
      // Close escorts pass faster than the distant formation.
      if(t>3.7){
        for(let i=0;i<6;i++){
          const z=i<2?1.8:1,dx=(1.9-.21*(t-3.7)*z+.19*i);
          ship(R*dx,R*(.42+.13*(i%3)+.05*cos(i*7)),R*.049*z,-.13,t);
        }
      }
      ctx.restore();
    };
  }
  return {create};
})();
