// Perspective star volume, lit sphere, orbital particles and a low-poly escort fleet.
// All surfaces and geometry are generated here. The nebula is a fixed sky backdrop.
window.GalaxySpace=(()=>{
  const tau=Math.PI*2,cos=Math.cos,sin=Math.sin,clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const alpha=(h,a)=>h+Math.round(clamp(a)*255).toString(16).padStart(2,'0');
  function globe(p,n){
    const panel=document.createElement('canvas');
    panel.width=panel.height=n;
    const g=panel.getContext('2d'),im=g.createImageData(n,n),data=im.data;
    const rnd=rngFrom('terrain'+p.seed),grid=Float32Array.from({length:65536},rnd);
    function field(u,v){
      const i=Math.floor(u),j=Math.floor(v),a=ease(u-i),b=ease(v-j),k=(i+j*256)&65535;
      return (grid[k]*(1-a)+grid[(k+1)&65535]*a)*(1-b)+(grid[(k+256)&65535]*(1-a)+grid[(k+257)&65535]*a)*b;
    }
    const col=rgb(p.tint),solar=p.kind===0,gate=p.kind===1||p.kind===6;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const xx=2*(x+.5)/n-1,yy=2*(y+.5)/n-1,r2=xx*xx+yy*yy;
      if(r2>=1)continue;
      const z=Math.sqrt(1-r2),u=5*Math.atan2(xx,z)+32,v=6*Math.asin(yy)+23;
      const a=field(u,v),b=field(u*2.6+a,v*2.6-a),c=field(u*9+b*3,v*9+a*3),
        d=field(u*24+c,v*24+b),e=field(u*73,v*73),f=.36*a+.27*b+.19*c+.12*d+.06*e;
      const sun=clamp(-.63*xx-.78*yy+.03*z+.21*(c-.5)),edge=(1-z)**3;
      let light=(.055+sun*.99)*(.35+f*.95),white=0,red=0;
      if(solar){
        const hot=clamp(.35+1.7*(f-.5)+.28*(d-.5)+.28*edge);
        light=.1+hot*1.33;white=hot**3*.87;red=.37;
      }else if(gate){
        light=.018+.025*f+(1-z)**7*1.35;white=edge**5*.87;
      }else if(p.kind===3){
        const plate=((Math.floor(u*4)*3+Math.floor(v*4))%7+7)%7;
        light*=.3+plate*.13;
        if((u*4%1<.025||v*4%1<.03)&&b>.46){light+=.82;white=.14}
      }else{
        if(p.kind===2)light*=f>.51?1.32:.33;
        if(p.kind===5)light*=.64+.65*field(u*.27,11*v+1.6*b);
        white=clamp((f+.18*c-.65)*5.4)*sun*.84;
        if(z>.17&&sun===0&&f>.51&&f<.57&&e>.82&&rnd()>.88){light+=.85;red=.27}
      }
      light+=edge*(.24+sun*1.04);
      white+=edge**3*(.23+sun*.77);
      const k=(x+y*n)*4;
      data[k]=col[0]*light+255*(white+red);
      data[k+1]=col[1]*light+237*white;
      data[k+2]=col[2]*light+231*white+(!solar?10:0);
      data[k+3]=255*clamp((1-r2)*n/3);
    }
    g.putImageData(im,0,0);return panel;
  }
  function make(canvas,reduced,still=false){
    const ctx=canvas.getContext('2d',{alpha:true});
    const rnd=rngFrom('observatory');
    const dust=Array.from({length:still?0:8500},(_,i)=>{
      const r=rnd()**.93,a=r*5+i%3*tau/3+(rnd()+rnd()+rnd()-1.5)*.42;
      return [r*cos(a),r*sin(a),(rnd()+rnd()-1)*(.073+.07*(1-r)),rnd()];
    });
    const spark=Array.from({length:730},()=>[rnd(),rnd(),rnd(),rnd()]);
    let raf,stamp=0,start=0,switchTime=0,blend=0,map=false,turn=0,lean=0,drag=null;
    let scene,furnace,p,surface,nodes=[],w,h,x,y,R,small,cache,ready=false;
    function resize(){
      w=canvas.clientWidth;h=canvas.clientHeight;
      const dpi=Math.min(devicePixelRatio||1,1.7,2700/w);
      canvas.width=w*dpi;canvas.height=h*dpi;ctx.setTransform(dpi,0,0,dpi,0,0);
      small=(w<760||w<=h)&&!(w>h&&h<=580);
      x=w*(small?.5:.71);y=h*(small?.295:.48);
      R=small?Math.min(w*.248,h*.124):Math.min(w*.156,h*.257);
      if(still){x=w*.5;y=h*.51;R=Math.min(w*.295,h*.343)}
      if(p)draw(performance.now());
    }
    function glow(x,y,r,tint,k=1,flat=1){
      ctx.save();ctx.translate(x,y);ctx.scale(1,flat);
      const g=ctx.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,alpha(tint,k));g.addColorStop(.17,alpha(tint,k*.53));g.addColorStop(.5,alpha(tint,k*.16));g.addColorStop(1,alpha(tint,0));
      ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
    }
    function flare(x,y,s,tint){
      glow(x,y,s,tint,.8);glow(x,y,s*2.6,tint,.68,.015);
      glow(x,y,s*.31,'#fff8de',1,.33);glow(x,y,s*.095,'#ffffff',1);
    }
    function orbit(r,t,front){
      const {kind,tint,seed}=p,gate=kind===1||kind===6,solar=kind===0;
      const squish=gate?.75:solar?.43:.235;
      ctx.save();ctx.rotate((seed%63-31)*.012+(gate?-.36:0));
      ctx.globalCompositeOperation='lighter';
      for(let i=0;i<(gate?62:29);i++){
        const a=(i*.61803)%1,d=r*(gate?1.08+a*.66:1.35+a*.89);
        const low=front?0:Math.PI;
        ctx.strokeStyle=alpha(tint,(gate?.12:.09)*(1+sin(i*44)*.75));
        ctx.lineWidth=Math.max(.5,r*(gate?.014:.006));
        ctx.beginPath();ctx.ellipse(0,0,d,d*squish,0,low,low+Math.PI);ctx.stroke();
      }
      for(let i=0;i<spark.length;i++){
        const [a,b,c,q]=spark[i],angle=a*tau+t*(gate?.56:.19)/(1+b);
        if((sin(angle)>0)!==front)continue;
        const d=r*(gate?1.05+b*.66:1.35+b*.82);
        const px=d*cos(angle),py=d*sin(angle)*squish+(c-.5)*r*(solar?.43:.09);
        ctx.fillStyle=i%4?tint:'#fffadf';
        const size=(.45+q**6*2.3)*Math.min(1,r/85);
        ctx.fillRect(px,py,size,size);
      }
      ctx.restore();
    }
    // Hull sections are octagonal in cross-section. View from above and aft
    // so that the spars, radiator banks and the pairs of engines read separately.
    function ship(px,py,size,a,t){
      ctx.save();ctx.translate(px,py);ctx.rotate(a);ctx.scale(size,size);
      const bank=.49+.12*sin(t*.36),yaw=.38+.06*cos(t*.19);
      function project(x,y,z){
        const lateral=z*cos(yaw)-x*sin(yaw),depth=lateral*cos(bank)-y*sin(bank);
        const k=1/(1-depth*.14);
        return [(x*cos(yaw)+z*sin(yaw))*k,(y*cos(bank)+lateral*sin(bank))*k];
      }
      function poly(points,color,stroke){
        ctx.fillStyle=color;ctx.beginPath();for(const point of points)ctx.lineTo(...point);
        ctx.closePath();ctx.fill();
        if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.0045;ctx.stroke()}
      }
      function slab(x,y,z,length,height,depth,shade,glint){
        const cross=(u,r)=>[[-.68,-1],[.68,-1],[1,-.64],[1,.58],[.68,1],[-.68,1],[-1,.58],[-1,-.64]].map(([v,w])=>project(u,y+v*height*r,z+w*depth*r));
        const fore=cross(x,.55),mid=cross(x+length*.18,1),aft=cross(x+length,.88);
        const tones=['#14182a','#090c19','#080916','#0c0d19','#101322',shade,'#3e4756',glint];
        for(const j of [0,1,2,3,4,5,7,6]){
          const k=(j+1)%8;
          poly([fore[j],fore[k],mid[k],mid[j]],j===6?'#20283a':'#0a0d1a');
          poly([mid[j],mid[k],aft[k],aft[j]],tones[j],j===6?'#778599':null);
        }
        poly(aft,'#090c16','#424654');
      }
      function engine(y,z){
        const [x0,y0]=project(.91,y,z);
        ctx.save();ctx.translate(x0,y0);ctx.rotate(-.21);ctx.globalCompositeOperation='lighter';
        glow(.44,0,.79,'#487bff',.8,.054);glow(.07,0,.24,'#42eaff',.95,.28);
        glow(.018,0,.083,'#fffefa',1,.45);ctx.restore();
      }
      for(const z of [-.38,.38]){
        slab(-.29,0,z*.59,.65,.045,.2,'#111629','#526477');
        slab(-.59,.018,z,1.46,.069,.103,'#151828','#657282');
        slab(-.69,.008,z,.69,.042,.056,'#242833','#9a9e9b');
        if(z<0)engine(.018,z);
      }
      slab(-1.08,0,0,1.92,.156,.23,'#191e2c','#666f79');
      slab(-1.24,-.04,0,.68,.057,.098,'#111627','#b5b6a7');
      slab(-.65,-.151,0,1.22,.058,.14,'#131827','#555e69');
      slab(.03,-.228,0,.36,.072,.122,'#222633','#a8abac');
      slab(.19,-.32,0,.125,.044,.071,'#0f1017','#a0a8ad');
      if(size>20){
        for(let j=0;j<13;j++){
          const u=-.74+j*.109;
          slab(u,-.031,.215,.094,.073,.036,j%3?'#202535':'#0b0f18','#525867');
          const [x1,y1]=project(u+.055,-.035,.257);
          ctx.fillStyle=j%3?'#fac782':'#c8ebff';ctx.fillRect(x1,y1,.023,.009);
        }
        for(const u of [.19,.24,.29]){
          ctx.strokeStyle='#131723';ctx.lineWidth=.014;ctx.beginPath();ctx.moveTo(...project(u,-.32,0));ctx.lineTo(...project(u,-.4-.045*sin(u*30),0));ctx.stroke();
        }
      }
      for(const z of [-.135,.135]){
        slab(.27,0,z,.635,.102,.116,'#11162b','#687785');engine(0,z);
      }
      slab(-.37,-.016,.38,1.25,.07,.087,'#1a1e2b','#5d7181');
      engine(.018,.38);
      ctx.restore();
    }
    function hero(t,r){
      const {kind,tint,seed}=p;
      ctx.save();ctx.translate(x,y);
      if(scene){scene(t,r,surface);ctx.restore();return}
      if(p.warSun&&furnace){furnace(t,r,surface);ctx.restore();return}
      // Move from an oblique close approach into the orbital establishing shot.
      const approach=1-ease((t-.63)/4.85);
      ctx.translate(.31*r*approach,-.17*r*approach);
      r*=1+.36*approach;
      glow(0,0,r*2.72,tint,kind===0?1:.74);
      ctx.save();ctx.shadowColor=tint;ctx.shadowBlur=Math.min(45,r*.22);
      ctx.fillStyle=tint;ctx.beginPath();ctx.arc(0,0,r*.99,0,tau);ctx.fill();ctx.restore();
      orbit(r,t,false);
      ctx.drawImage(surface,-r,-r,r*2,r*2);
      if(kind===0||kind===2||kind===3){
        ctx.save();ctx.globalCompositeOperation='lighter';
        for(let i=0;i<170;i++){
          const [a,b,c,q]=spark[i],phase=(b+.12*t)%1;
          const ang=a*tau,rad=r*(1+phase*(kind===0?1.11:.6));
          ctx.strokeStyle=alpha(tint,(1-phase)*q);ctx.lineWidth=.6+c*1.2;
          ctx.beginPath();ctx.moveTo(rad*cos(ang),rad*sin(ang));ctx.lineTo((rad+q*9)*cos(ang),(rad+q*9)*sin(ang));ctx.stroke();
        }
        ctx.restore();
      }
      orbit(r,t,true);
      const light=-2.35+sin(.13*t)*.22;
      flare(r*cos(light),r*sin(light),r*.83,tint);
      if(kind===1||kind===6){
        for(let i=0;i<3;i++){const a=t*.61+i*tau/3;flare(r*cos(a),r*sin(a),r*.4,tint)}
      }
      const count=kind===4?11:kind===1||kind===6?0:kind===0?1:3;
      for(let i=count-1;i>=0;i--){
        const sign=i%2?1:-1,rank=Math.ceil(i/2),px=.24+rank*.3-.28*sin(t*.23);
        const near=i===0?1:.35,fly=near*approach;
        ship((px+1.36*fly)*r,r*(.39+sign*rank*.2+.06*cos(.4*t)+.29*fly),
          r*(1+fly*1.35)*(i?.211/(1+.16*rank):kind===0?.51:.42),.085+sign*.04+.16*fly,t);
      }
      ctx.restore();
    }
    function galaxy(t){
      const tilt=(small?.86:.66)+Math.min(small?.12:.19,lean),angle=turn+.13*sin(.15*t),ca=cos(angle),sa=sin(angle);
      const radius=R*(small?1.52:1.39);
      const project=(u,v,z)=>{
        const b=u*sa+v*ca,dist=1/(1-(b*cos(tilt)+z*sin(tilt))*.24);
        return [x+(u*ca-v*sa)*dist*radius,y+(b*sin(tilt)-z*cos(tilt))*dist*radius,dist];
      };
      glow(x,y,radius*1.48,'#6645be',.49,.62);
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(let arm=0;arm<3;arm++){
        for(let j=0;j<26;j++){
          const r=.04+j*.035,a=5*r+arm*tau/3;
          const [px,py,s]=project(r*cos(a),r*sin(a),0);
          glow(px,py,radius*(.08+.11*r)*s,r<.34?'#efbc8d':'#788cf5',.14,.78);
        }
      }
      const inks=['#7862b553','#919bea87','#eccb9c9c','#fff0d1d1'];
      for(const [a,b,c,q] of dust){
        const [px,py,s]=project(a,b,c),size=(.74+q**7*1.31)*s;
        ctx.fillStyle=inks[q<.55?0:q<.92?1:q<.99?2:3];ctx.fillRect(px,py,size,size);
      }
      flare(x,y,radius*.48,'#ebbb79');
      for(let i=0;i<nodes.length;i++){
        const node=nodes[i],ang=tau*i/nodes.length-Math.PI*.5+.22;
        const [px,py,s]=project(.91*cos(ang),.91*sin(ang),.04);
        const color=node.color||'#c7beea';
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+.52*(px-x)-.15*(py-y),y+.52*(py-y)+.15*(px-x),px,py);
        ctx.strokeStyle=alpha(color,node.active?.73:.25);ctx.lineWidth=1;ctx.stroke();
        if(node.color)glow(px,py,radius*.235*s,color,.96);
        node.el.style.transform='translate('+px+'px,'+py+'px) translate(-50%,-50%)';
      }
      ctx.restore();
    }
    function draw(now){
      if(!ready||!w||!h)return;
      // Freeze on the action, before the blast dissipates or the convoy disappears.
      const t=still||reduced?(scene?.poster??(still&&!p.warSun?4.55:7)):(now-start)/1000;
      ctx.clearRect(0,0,w,h);
      const travel=reduced?1:ease((now-switchTime)/1150);
      const a=blend+((map?1:0)-blend)*travel;
      cache=a;
      function foreground(){
        const radius=R*(.13+.87*ease((t-.08)/1.12))*(1-.95*a);
        ctx.globalAlpha=1-a;hero(t,radius);ctx.globalAlpha=1;
        if(scene?.horizon){
          // Fade the entire width of close horizons before adding stars behind them.
          ctx.save();ctx.globalCompositeOperation='destination-out';
          const sky=ctx.createLinearGradient(0,y+.83*radius,0,y+1.48*radius);
          sky.addColorStop(0,'#00000000');sky.addColorStop(1,'#000000');
          ctx.fillStyle=sky;ctx.fillRect(0,y,w,h-y);ctx.restore();
        }
        if(!reduced&&t<1.8)glow(x,y,R*3.2,p.tint,Math.exp(-(((t-.86)/.26)**2)));
      }
      const horizon=a<1&&scene?.horizon;
      if(horizon)foreground();
      const warp=(1-ease(t/1.15))+.65*sin(Math.PI*travel);
      ctx.save();if(horizon)ctx.globalCompositeOperation='destination-over';ctx.strokeStyle='#d9deff7a';
      for(let i=0;i<400;i++){
        const [u,v,z,q]=spark[i],dx=(u-.5)*w*1.65,dy=(v-.5)*h*1.65,
          k=.54+((z+t*.023)%1),px=x+k*dx,py=y+k*dy;
        ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+dx*warp*.14,py+dy*warp*.14+1);ctx.lineWidth=q*1.3+.3;ctx.stroke();
      }
      ctx.restore();
      if(a<1&&!horizon)foreground();
      if(a>0){ctx.globalAlpha=a;galaxy(t);ctx.globalAlpha=1}
    }
    function loop(now){
      if(!ready)return;
      if(now-stamp>32){draw(now);stamp=now}
      if(!reduced)raf=requestAnimationFrame(loop);
    }
    function switchMap(value){
      blend=cache||0;map=value;switchTime=performance.now();draw(switchTime);
    }
    function set(profile,buttons,chart){
      cancelAnimationFrame(raf);p=profile;nodes=buttons;ready=true;
      start=performance.now();switchTime=start-1500;blend=cache=chart?1:0;map=chart;
      scene=chart?null:window.FactionScenes?.create(p,{ctx,glow,flare,ship,spark,alpha});
      if(!chart&&p.warSun&&!furnace&&window.WarSun)furnace=WarSun.create({ctx,glow,flare,spark,ship},R);
      if(!chart)surface=globe(p,still?166:Math.min(680,Math.max(320,Math.round(R*2.4))));
      start=performance.now();
      draw(start);if(!reduced)raf=requestAnimationFrame(loop);
    }
    canvas.onpointerdown=e=>{if(map){drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}};
    canvas.onpointermove=e=>{
      if(!drag)return;
      turn+=(e.clientX-drag[0])*.008;lean=Math.max(-.2,Math.min(.4,lean+(e.clientY-drag[1])*.004));drag=[e.clientX,e.clientY];
      if(reduced)draw(performance.now());
    };
    canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>drag=null;
    window.addEventListener('resize',resize);resize();
    return {set,switchMap,close(){ready=false;cancelAnimationFrame(raf);window.removeEventListener('resize',resize)}};
  }
  return {make};
})();
