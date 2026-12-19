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
  function make(canvas,reduced){
    const ctx=canvas.getContext('2d',{alpha:true});
    const rnd=rngFrom('observatory');
    const dust=Array.from({length:8500},(_,i)=>{
      const r=rnd()**1.18,a=r*5+i%4*tau/4+(rnd()+rnd()+rnd()-1.5)*.61;
      return [r*cos(a),r*sin(a),(rnd()+rnd()-1)*(.073+.07*(1-r)),rnd()];
    });
    const spark=Array.from({length:730},()=>[rnd(),rnd(),rnd(),rnd()]);
    let raf,stamp=0,start=0,switchTime=0,blend=0,map=false,turn=0,lean=0,drag=null;
    let p,surface,nodes=[],w,h,x,y,R,small,cache,ready=false;
    function resize(){
      w=canvas.clientWidth;h=canvas.clientHeight;
      const dpi=Math.min(devicePixelRatio||1,1.7,2700/w);
      canvas.width=w*dpi;canvas.height=h*dpi;ctx.setTransform(dpi,0,0,dpi,0,0);
      small=(w<760||w<=h)&&!(w>h&&h<=580);
      x=w*(small?.5:.71);y=h*(small?.295:.48);
      R=small?Math.min(w*.248,h*.124):Math.min(w*.156,h*.257);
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
    // Triangulated hulls rotated in camera space. Each face has a separate normal.
    function ship(px,py,size,a){
      ctx.save();ctx.translate(px,py);ctx.rotate(a);ctx.scale(size,size);
      const points=[[-1,0,0],[.65,-.58,0],[.4,0,-.31],[.65,.58,0],[.58,0,.17],[.87,0,0]];
      const projected=points.map(([i,j,k])=>{
        const z=j*.76+k*.65,mag=1/(1+z*.2);return [i*mag,(j*.65-k*.76)*mag];
      });
      const face=(ids,color)=>{ctx.fillStyle=color;ctx.beginPath();for(const n of ids)ctx.lineTo(...projected[n]);ctx.closePath();ctx.fill()};
      face([0,1,4],'#566581');face([0,4,3],'#090d1e');face([1,5,4],'#242e44');face([1,2,0],'#151d30');face([0,2,3],'#090b18');
      ctx.strokeStyle='#afc5d9';ctx.lineWidth=.013;ctx.beginPath();ctx.moveTo(...projected[0]);ctx.lineTo(...projected[1]);ctx.stroke();
      glow(.93,0,.9,p.tint,.9,.09);glow(.71,0,.16,'#f2feff',1,.28);ctx.restore();
    }
    function hero(t,r){
      const {kind,tint,seed}=p;
      ctx.save();ctx.translate(x,y);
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
        ship(px*r,r*(.39+sign*rank*.2+.06*cos(.4*t)),r*(i?.168/(1+.16*rank):kind===0?.48:.33),.17+sign*.04);
      }
      ctx.restore();
    }
    function galaxy(t,amount){
      const tilt=(small?.86:.66)+lean,angle=turn+.13*sin(.15*t),ca=cos(angle),sa=sin(angle);
      const radius=R*(small?1.63:1.51);
      const project=(u,v,z)=>{
        const b=u*sa+v*ca,dist=1/(1-(b*cos(tilt)+z*sin(tilt))*.24);
        return [x+(u*ca-v*sa)*dist*radius,y+(b*sin(tilt)-z*cos(tilt))*dist*radius,dist];
      };
      glow(x,y,radius*1.48,'#6645be',.49,.62);
      ctx.save();ctx.globalCompositeOperation='lighter';
      const inks=['#7862b545','#919bea63','#eccb9c85','#fff0d1c9'];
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
      const t=reduced?7:(now-start)/1000;
      ctx.clearRect(0,0,w,h);
      const travel=reduced?1:ease((now-switchTime)/1150);
      const a=blend+((map?1:0)-blend)*travel;
      cache=a;
      const warp=(1-ease(t/1.15))+.65*sin(Math.PI*travel);
      ctx.save();ctx.strokeStyle='#d9deff7a';
      for(let i=0;i<400;i++){
        const [u,v,z,q]=spark[i],dx=(u-.5)*w*1.65,dy=(v-.5)*h*1.65,
          k=.54+((z+t*.023)%1),px=x+k*dx,py=y+k*dy;
        ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+dx*warp*.14,py+dy*warp*.14+1);ctx.lineWidth=q*1.3+.3;ctx.stroke();
      }
      ctx.restore();
      if(a<1){
        ctx.globalAlpha=1-a;hero(t,R*(.13+.87*ease((t-.08)/1.12))*(1-.95*a));ctx.globalAlpha=1;
        if(!reduced&&t<1.8)glow(x,y,R*3.2,p.tint,Math.exp(-(((t-.86)/.26)**2)));
      }
      if(a>0){ctx.globalAlpha=a;galaxy(t,a);ctx.globalAlpha=1}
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
      if(!chart)surface=globe(p,Math.min(680,Math.max(320,Math.round(R*2.4))));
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
