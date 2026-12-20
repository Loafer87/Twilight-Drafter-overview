// Original orbital vignettes. Positions are in planet radii. Perspective
// projections and camera movement share the clock with the galaxy fly-out.
window.FactionScenes=(()=>{
  const {PI,sin,cos,sqrt,abs,max,min}=Math,TAU=PI*2;
  const ease=x=>(x=max(0,min(1,x)),x*x*(3-2*x));
  function create(p,{ctx:g,glow,flare,ship,spark,alpha}){
    if(p.warSun||!p.id||p.id.startsWith('ds-'))return null;
    let t,r,surface;
    const C=p.tint,W='#fff1c3',B='#76deff',G='#ffc666',red='#ff4626';
    const phase=(a,b)=>ease((t-a)/(b-a)),hit=(a,b=.22)=>Math.exp(-(((t-a)/b)**2));
    function place(x,y,s,a,fn,opacity=1){
      if(s<=.001||opacity<=0)return;
      g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);g.globalAlpha*=opacity;fn();g.restore();
    }
    function stroke(col,w){g.strokeStyle=col;g.lineWidth=w;g.stroke()}
    function path(x,y,X,Y){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y)}
    function arc(x,y,s,ratio,a,start,end,col,w){
      g.beginPath();g.ellipse(x,y,s,s*ratio,a,start,end);stroke(col,w);
    }
    function beam(x,y,X,Y,c=C,intensity=1){
      if(intensity<.005)return;
      path(x,y,X,Y);stroke(alpha(c,.15*intensity),.056);stroke(alpha(c,.72*intensity),.015);stroke(alpha(W,intensity),.004);
    }
    function world(x=0,y=0,s=1,a=0){
      place(x,y,s,a,()=>{
        glow(0,0,2.2,C,.65);
        g.drawImage(surface,-1,-1,2,2);
        arc(0,0,1,1,0,3.05,4.88,alpha(C,.75),.009);
        flare(-.69,-.724,.52,C);
      });
    }
    function vessel(x,y,size,a=0,opacity=1){
      if(size<.002)return;
      g.save();g.globalAlpha*=opacity;g.scale(1/r,1/r);ship(x*r,y*r,size*r,a,t);g.restore();
    }
    function ring(x,y,s,k,a,c=C,n=64,rate=.22,half=0){
      const lo=half===1?0:half===-1?PI:0,len=half?PI:TAU;
      place(x,y,s,a,()=>{
        arc(0,0,1,k,0,lo,lo+len,'#151322',.06);
        arc(0,0,1.024,k,0,lo,lo+len,alpha(c,.88),.006);
        for(let i=0;i<n;i++){
          const v=((i/n+1+t*rate/TAU)%1)*TAU;
          if(v<lo||v>=lo+len)continue;
          const end=min(lo+len,v+.88*TAU/n);
          arc(0,0,1,k,0,v,end,i%5?'#555562':'#151628',i%4?.043:.088);
          arc(0,0,.99,k,0,v,end,alpha(c,.53+.4*cos(v*6)),i%3?.008:.023);
          if(i%8===0)glow(cos(v),k*sin(v),.12,c,.84);
        }
      });
    }
    function spray(x,y,size,c,start,speed=1,n=185){
      const dt=(t-start)*speed;if(dt<0)return;
      place(x,y,size,0,()=>{
        for(let i=0;i<n;i++){
          const [a,b,h,d]=spark[i],v=a*TAU,u=dt*(.25+b*1.33);
          if(u>2.6)continue;
          const z=u+.065*h;
          path(u*cos(v),u*sin(v),z*cos(v),z*sin(v));stroke(alpha(i%4?c:W,(1-u/2.6)*d),.004+.01*h**4);
        }
        glow(0,0,1.12,c,max(0,1-dt));flare(0,0,.9/(.8+dt*3),c);
      });
    }
    // Emissive layers stay translucent through the transition to the map.
    function light(fn,k=1){
      if(k<.001)return;
      g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=min(1,k);fn();g.restore();
    }
    function disk(x,y,r,c){
      g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
    }
    function facet(c,...points){
      g.beginPath();for(const point of points)g.lineTo(...point);
      g.closePath();g.fillStyle=c;g.fill();
    }
    function impact(x,y,at,c,scale=1){
      const dt=t-at;if(dt<-.5||dt>1.9)return;
      const flash=hit(at,.22),s=max(0,dt);
      light(()=>{
        glow(x,y,scale*(1.6+s),c,.8*flash);
        flare(x,y,scale*(.035+flash),c);
        if(s>0)for(let i=0;i<3;i++){
          const R=scale*(.055+sqrt(s)*(1.26-i*.08));
          arc(x,y,R,.33,-.24,0,TAU,alpha(i?c:W,(1-ease(s/1.9))*(i?.34:.7)),i?.026:.009);
        }
      });
    }
    // Turbulent accretion filaments, with a hot inner edge and scattered ion trails.
    function vortex(size,k,col,spin){
      g.save();g.scale(size*k,size);
      glow(0,0,2.1,col,.8);disk(0,0,.97,'#020310');
      light(()=>{
        for(let i=0;i<410;i++){
          const [a,b,d,q]=spark[i],v=a*TAU+spin*(1.75-b),l=.96+(b-.48)*(.09+.56*d*d),
            h=l+.026*sin(a*19+spin)+.022*cos(q*64+spin),end=v+.16+.81*q;
          g.beginPath();g.moveTo(l*cos(v),l*sin(v));
          g.quadraticCurveTo(h*cos((v+end)/2)*1.09,h*sin((v+end)/2)*1.09,h*cos(end),h*sin(end));
          stroke(alpha(i%9?col:W,.05+.35*(1-d)*q),.002+.013*d*d);
          if(i%3===0)disk(l*cos(v),l*sin(v),.003+.007*q,alpha(W,.8*b));
        }
        for(let j=0;j<5;j++){
          const v=spin+j*TAU/5;
          glow(.96*cos(v),.96*sin(v),.33,col,.79);
        }
      });g.restore();
    }
    // Broken slabs with a sunlit crust, deep shadow and a tumbling profile.
    function rock(x,y,s,a,index,c){
      place(x,y,s,a,()=>{
        const verts=[];
        for(let j=0;j<9;j++){
          const v=j*TAU/9,d=.62+spark[(index*9+j)%710][1]*.51;
          verts.push([d*cos(v)*.86,d*sin(v)]);
        }
        facet('#080717',...verts);
        const center=[-.21+.23*sin(a),-.26];
        for(let j=0;j<9;j++){
          const A=verts[j],D=verts[(j+1)%9],sun=.05+.88*max(0,cos(j*TAU/9+a+2.62));
          facet(alpha(c,sun*(.35+.64*spark[index+j][2])),A,D,center);
          path(...A,...D);stroke(alpha(W,sun),.035);
        }
      });
    }
    // Laminated mineral with suspended slivers, different reflections on each face.
    function shard(x,y,s,a,c=C,turn=0){
      place(x,y,s,a,()=>{
        for(let i=0;i<6;i++){
          const u=i*TAU/6+turn,v=u+TAU/6;
          if(sin((u+v)*.5)<0)continue;
          const A=[cos(u)*.46,sin(u)*.15],D=[cos(v)*.46,sin(v)*.15];
          for(const h of [-1,.74]){
            const gradient=g.createLinearGradient(...A,0,h),f=.5+.5*cos(u-.25);
            gradient.addColorStop(0,alpha(c,.16+.63*f));
            gradient.addColorStop(.12,alpha(c,.06+.26*f));
            gradient.addColorStop(.73,alpha(c,.12+(h<0?.77:.34)*f));
            gradient.addColorStop(1,alpha(W,.89));
            facet('#050616',A,[0,h],D);facet(gradient,A,[0,h],D);stroke(alpha(c,.81),.009);
            if(s>.2)for(let j=0;j<14;j++){
              const [q,b,l]=spark[i*14+j],k=1-q;
              path(k*A[0],k*A[1]+q*h,k*(A[0]+(D[0]-A[0])*b),k*(A[1]+(D[1]-A[1])*b)+q*h);
              stroke(alpha(W,.32*l),.003+.022*l**5);
            }
          }
        }
        light(()=>{glow(0,0,.7,c,.43);glow(0,-.95,.21,W,.73)});
      });
    }
    function well(x,y,s,rot,k,c=C){
      place(x,y,s,rot,()=>{
        vortex(1,k,c,t*.66);
        g.scale(k,1);
        for(let j=0;j<7;j++){
          const u=(j/7+t*.31)%1;
          arc(0,0,.1+.78*u**2,1,0,0,TAU,alpha(c,.44*u),.008);
        }
        glow(0,0,.83,c,.54);
      });
    }
    function lance(x,y,s,a,c=C){
      place(x,y,s,a,()=>{
        for(const j of [-1,1]){
          facet('#0f192f',[-1,0],[.86,j*.61],[.37,j*.09]);
          facet(alpha(c,j<0?.94:.56),[-1,0],[.86,j*.61],[.46,j*.38]);
          facet('#515976',[-.68,0],[.46,j*.38],[.24,j*.12]);
          path(-.96,0,.86,j*.61);stroke(W,.025);
          light(()=>glow(.93,j*.22,1.19,c,.95,.06));
        }
        facet('#090c1d',[-1,0],[.17,-.15],[.46,0],[.17,.15]);
        path(-.73,0,.27,0);stroke(W,.038);glow(.46,0,.47,c,.91);
      });
    }
    function node(x,y,s,c=C){if(s>0){glow(x,y,s,c,.98);glow(x,y,s*.28,'#ffffff',1)}}

    // Parallax groups cross in front of and behind the focal plane.
    function fleetDust(front){
      const direction=(p.seed%2?1:-1),speed=front?.39:.094;
      light(()=>{
        for(let i=front?0:90;i<(front?90:390);i++){
          const [a,b,d,q]=spark[i],z=.22+d*d;
          const x=(((a+3+direction*t*speed*z*.19)%1)-.5)*4.2;
          const y=(b-.5)*3.2-x*.21,tail=speed*.09*z;
          path(x,y,x+tail,y-.21*tail);
          stroke(alpha(i%4?C:W,q*(front?.54:.39)),(front?.003:.002)+.011*q**7);
        }
      });
    }
    // Architectural ribs, vertical furnace and paired rows of habitation lights.
    function obelisk(x,y,size,angle,c,key){
      place(x,y,size,angle,()=>{
        const width=.17,peak=[0,-1.27],edge=[-.052,-.86];
        facet('#0b0c20',peak,[width,-.79],[width,.2],[-width,.2],[-width,-.79]);
        facet(alpha(c,.49),peak,edge,[-.046,.2],[-width,.2],[-width,-.79]);
        facet(alpha(c,.25),edge,peak,[width,-.79]);
        for(let j=0;j<24;j++){
          const [a,b,d]=spark[key*24+j],y=.15-j*.04;
          g.fillStyle=alpha('#03041a',.38+b*.59);g.fillRect(-width,y,.34,.032);
          g.fillStyle=alpha(c,.29+.64*d);g.fillRect(-.157,y,.105,.006);
          if(a>.33){g.fillStyle=W;g.fillRect(.047,y,.016+b*.069,.008)}
        }
        path(-.044,-.86,-.044,.15);stroke(c,.018);
        path(-.17,-.79,...peak);stroke(W,.008);
        flare(0,-1.24,.29,c);
      });
    }
    function explosion(x,y,z,at,c){
      const dt=t-at;if(dt<0)return;
      const cool=1-ease(dt/3.4);
      light(()=>{
        for(let i=0;i<107;i++){
          const [a,b,d,q]=spark[i],v=a*TAU,l=(1-Math.exp(-dt*1.44))*b*z;
          const X=x+l*cos(v),Y=y+l*sin(v)*.85;
          glow(X,Y,(.07+.39*d)*z,i%2?G:c,cool*(.26+q*.59));
          if(i%3===0)glow(X,Y,.18*z,W,cool*.61);
        }
      });
      for(let j=0;j<64;j++){
        const [a,b,d,q]=spark[j],l=sqrt(dt)*(.41+b)*z;
        rock(x+l*cos(a*TAU),y+l*sin(a*TAU),d**3*.082*z*cool,j+q*t,j,G);
      }
      spray(x,y,z,c,at,.72,365);impact(x,y,at+.16,G,z);
    }
    function station(x,y,s,a,c=C){
      place(x,y,s,a,()=>{
        ring(0,0,1,.64,0,c,60,.26);
        for(let i=0;i<6;i++){
          const v=i*PI/3+t*.26;
          const X=cos(v),Y=sin(v)*.64;
          path(0,0,X,Y);stroke('#161624',.107);stroke('#a2a1a1',.017);
          shard(X,Y,.18,v,c,t);
        }
        ring(0,0,.49,.64,0,c,30,-.44);
        shard(0,0,.87,0,c,t*.35);flare(0,0,.41,c);
      });
    }
    const scenes={
      'base-0'(){ // A world tree grows past the atmosphere. Sap lights each new fork.
        const age=phase(.52,4.94),fire=phase(2.68,5.38);
        world(.04,1.38,1.4,.47);
        glow(0,.05,1.5,'#95ff54',age*.78);
        function limb(x,y,a,len,j,n,age,root){
          if(age<=0)return;
          const [u,v,w,q]=spark[n%730],d=len*min(1,age),b=a+(u-.5)*.8;
          const X=x+cos(b)*d,Y=y+sin(b)*d*(root?.68:1);
          const midX=x+cos(a)*d*.65,midY=y+sin(a)*d*.65;
          const width=.002+j*j*(root?.0012:.0019);
          g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(midX,midY,X,Y);
          stroke('#123324',width);stroke(alpha('#97ff79',.43),width*.61);stroke('#fff9b4',width*.09);
          if(!root&&j<3){
            const a1=.026+.083*w;
            g.beginPath();g.ellipse(X,Y,a1*min(1,age),a1*.35,b,0,TAU);
            g.fillStyle=alpha(n%3?'#58fa74':'#e3ff78',.17+v*.42);g.fill();
            disk(X,Y,.005+q*.021,W);
            if(j===1&&n%3!==0)glow(X,Y,.21,C,.51);
          }
          if(j<=1)return;
          limb(X,Y,b-.23-.43*w,len*(.64+q*.22),j-1,n*2,age-.72,root);
          limb(X,Y,b+.25+.42*v,len*(.63+u*.21),j-1,n*2+1,age-.82,root);
        }
        g.save();g.lineCap='round';
        for(let i=0;i<6;i++)limb(0,.25,.27+i*.52,.4,5,i+7,age*8,true);
        for(let i=-2;i<=2;i++)limb(0,.27,-1.57+i*.25,.37,7,13+i,age*7.2-abs(i)*.38,false);
        g.restore();
        light(()=>{
          for(let i=0;i<350;i++){
            const [a,b,d,q]=spark[i],v=a*TAU+t*.06;
            const x=cos(v)*b*1.48,y=-.48+sin(v)*b*.88-.21*fire;
            disk(x,y,.002+.011*d*d,alpha(i%3?C:W,fire*q));
          }
          flare(0,.21,.28+.33*age+.26*hit(3.6,.56),G);
        });
      },
      'base-1'(){ // Letnev: capital line, twin broadsides.
        world(.53,-.32,.79);
        for(let i=-2;i<=2;i++)if(i)vessel(.53+abs(i)*.28-.14*t,.44*i,.27-.045*abs(i),.12);
        const x=1.8-1.93*phase(.3,4.7)+.082*hit(3.62)+.062*hit(5.06);
        vessel(x,.02,1.15,.16);
        for(const z of [-1,1]){
          const pulse=hit(3.47+z*.18,.19)+hit(4.91+z*.15,.2);
          beam(x-.62,z*.24,-2.14,-.56+z*.25,red,pulse);
          light(()=>{
            glow(x-.62,z*.24,1.24,red,pulse*.61);
            flare(x-.62,z*.24,.64*pulse+.024,G);
            for(let j=0;j<3;j++)beam(x-.3-j*.22,z*.18,-1.63,-.48+z*.32-.083*j,G,pulse*.63);
          });
        }
      },
      'base-2'(){ // Saar: mobile shipyard crossing an asteroid belt.
        world(-.85,-.47,.38);
        for(let j=0;j<2;j++){
          for(let i=0;i<92;i++){
            const [a,b,d]=spark[i],v=TAU*a+.14*t;
            if((sin(v)>0)!==!!j)continue;
            rock(1.48*cos(v),sin(v)*.66+.48*cos(v)+.35*(b-.5),.021+.21*d**5,v+t*.21,i,'#d3aa81');
          }
          if(!j){
            const x=.87-.21*t;
            station(x,0,.89,.31,G);
            vessel(x+.27,.58,.48,.23);
            for(let k=0;k<3;k++){
              const q=phase(1.16+k*.51,4.7+k*.38);
              vessel(x+.24-q*1.48,.12+k*.18-q*.81,.085+.15*q,.58,q);
            }
          }
        }
      },
      'base-4'(){ // Hacan: three suns bridged by a surge of gold.
        const ports=[[-.98,.36,.43],[.06,-.66,.56],[.96,.46,.34]];
        ports.forEach(([x,y,s],i)=>{
          const [X,Y]=ports[(i+1)%3];world(x,y,s);glow(x,y,s*1.48,G,.64);
          const link=phase(.86+i*.73,2.42+i*.73);
          impact(X,Y,2.42+i*.73,G,.54);
          g.save();g.globalAlpha*=link;
          for(let j=0;j<32;j++){
            const u=(j/32+t*.23)%1,v=.29*sin(PI*u);
            node(x+(X-x)*u-(Y-y)*v,y+(Y-y)*u+(X-x)*v,.024+.057*u,G);
          }
          g.restore();
        });ring(0,0,1.38,.77,.21,G,93,-.13);
        for(let i=0;i<3;i++)vessel(1.41-.36*t+.39*i,.27-.24*i,i?.142:.42,-.14);
        light(()=>glow(0,0,1.8,G,.52*phase(2,4)));
      },
      'base-5'(){ // Sol: troop pods streak down from the carrier.
        world(-.05,.97,1.38,.39);
        vessel(.8-.22*t,-.81,.93,.04);
        for(let i=0;i<24;i++){
          const [a,b,h]=spark[i],u=(t*.39+b)%1,X=(a-.5)*1.4+.4-u*.6,Y=-.68+u*u*(.84+h*.81);
          beam(X+.12,Y-.33,X,Y,B,u);node(X,Y,.106,B);
          if(u>.62){
            const heat=ease((u-.62)/.38);
            light(()=>{beam(X+.085,Y-.22,X,Y,G,heat);glow(X,Y,.39,G,heat)});
          }
        }
      },
      'base-6'(){ // A distant ship dives into the small gate and breaks through the near one.
        const open=phase(1.26,3.02),exit=phase(2.62,5.04),shock=hit(2.9,.32);
        well(-.92,-.48,.46,.37,.51,B);
        if(t<2.63){
          const u=phase(.6,2.65);
          vessel(-1.84+.92*u,-.13-.35*u,.33-.23*u,PI-.2,1-phase(2.22,2.64));
        }
        beam(-.92,-.48,.44,.06,B,hit(2.57,.3));
        const x=.44+exit*.19,y=.06-.28*exit;
        well(x,y,.04+1.05*open,.37,.61,'#23b9ff');
        light(()=>{flare(x,y,.13+shock*1.38,B);glow(x,y,2,B,shock)});
        if(t>2.62){
          const scale=1/(1-.87*exit),sx=x-.168*(scale-1),sy=y+.091*(scale-1);
          vessel(sx,sy,.133*scale,-.27+.19*exit,phase(2.62,2.91));
          light(()=>{
            for(let i=0;i<160;i++){
              const [a,b,d]=spark[i],v=a*TAU,L=.24+(b+exit)*(1.1+d);
              path(x+L*cos(v),y+L*sin(v),x+(L+.27*d)*cos(v),y+(L+.27*d)*sin(v));
              stroke(alpha(i%3?B:W,d*(1-exit)*open*.83),.003+.008*b);
            }
            flare(sx+.107*scale,sy-.027*scale,.42*exit+.05,B);
          });
        }
      },
      'base-7'(){ // A moving scan front converts the station into an assimilation cube.
        world(.69,.44,.73);
        const y=1.06-2.25*phase(.78,4.48);
        g.save();g.beginPath();g.rect(-2,-2,4,2+y);g.clip();
        station(-.21,-.09,.94,-.33,B);g.restore();
        g.save();g.beginPath();g.rect(-2,y,4,3);g.clip();
        const angle=.45+.36*phase(1.4,6),p0=(a,b,c)=>{
          const z=c*cos(angle)-a*sin(angle);
          return [-.23+.72*(a*cos(angle)+c*sin(angle)),.51*b+.32*z];
        };
        for(const axis of [0,1,2]){
          const pt=(a,b)=>axis===0?p0(-1,b,a):axis===1?p0(a,-1,b):p0(a,b,1);
          facet('#040814',pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1));
          for(let j=0;j<196;j++){
            const [a,b,d]=spark[axis*196+j],x=(j%14)/7-1,h=(j/14|0)/7-1;
            facet(alpha(C,(.1+.69*a)*[.5,1,.32][axis]),pt(x,h),pt(x+.13,h),pt(x+.13,h+.13),pt(x,h+.13));
            path(...pt(x,h),...pt(x+.12,h));stroke(alpha(b>.79?B:W,.65*d),.008);
            if(d>.83){path(...pt(x+.02,h+.08),...pt(x+.085,h+.08));stroke(B,.018)}
          }
        }
        g.restore();
        if(y> -1.15){beam(-1.39,y,.94,y,C);flare(-.19,y,.53,B)}
        vessel(1.28-.17*t,-.77,.41,.16);
      },
      'base-8'(){ // Mentak: an eclipse conceals an ambush.
        glow(-.23,0,1.98,G,1);
        const sun=phase(1.7,5.68);
        glow(-.59,-.36,1.69,G,.76);
        disk(-.26-.24*sun,-.15-.18*sun,.66,G);
        disk(-.23,0,.92,'#060611');
        arc(-.23,0,.92,1,0,2.87,5.26,'#ffdf98',.009);
        light(()=>flare(-.95,-.57,.45+sun*.68,G));
        const x=.49-.18*t;flare(-.93,-.56,.74,G);vessel(x,.36,.51,.06);
        for(let i=0;i<5;i++){
          const u=phase(1+.28*i,4.4+.26*i),a=i*1.23+.4;
          vessel(x+(1.72-u)*cos(a),.36+(1.54-u)*sin(a),.24,a,u);
          if(i===3)explosion(x,.36,.52,4.56,G);
          beam(x+.68*cos(a),.36+.55*sin(a),x,.36,G,hit(3.35+i*.3,.19));
        }
      },
      'base-9'(){ // Naalu: a serpentine ribbon of fighters answers a pulse.
        world(.18,.02,.77);
        for(let k=0;k<3;k++)arc(0,0,.14+((t*.38+k/3)%1)*1.4,.74,-.35,0,TAU,alpha(C,.36),.008);
        for(let i=42;i>=0;i--){
          const v=t*.97-i*.096,a=sin(v);
          lance(1.24*cos(v),.91*sin(v*2),(.105+.057*a)*(i===0?2:1),Math.atan2(-1.82*cos(v*2),1.24*a),i%3?C:W);
        }
      },
      'base-10'(){ // The assimilation front runs around the sphere in angular circuits.
        const u=phase(1.36,5.18);
        world(-.14,.16,1.04);
        g.save();g.translate(-.14,.16);g.beginPath();g.arc(0,0,1.04,0,TAU);g.clip();
        const radius=2.13*u;
        disk(.41,-.41,radius,'#130417d6');
        for(let i=0;i<86;i++){
          const [a,b,d,q]=spark[i],v=i*TAU/86;
          const l=radius*(.71+.37*q),x=.41+cos(v)*l,y=-.41+sin(v)*l;
          g.beginPath();g.moveTo(.41,-.41);
          for(let j=1;j<=7;j++){
            const w=j/7,swivel=v+.13*sin(1.44*j+q*8)*(1-w);
            g.lineTo(.41+cos(swivel)*l*w,-.41+sin(swivel)*l*w);
          }
          stroke(alpha(red,.31+b*.62),.003+.012*d**3);
          if(i%3===0)node(x,y,.14*u,G);
          const k=(a+t*.42)%1;
          g.fillStyle=i%2?W:red;g.fillRect(.41+cos(v)*l*k,-.41+sin(v)*l*k,.018*u,.028*u);
        }
        g.restore();
        const X=1.48-.98*phase(.8,3.65);
        vessel(X,-.78,.55+.11*u,.13);
        beam(X-.24,-.66,.27,-.25,red,phase(1.07,1.33)*(1-phase(4.45,4.94)));
        light(()=>{glow(.27,-.25,1.55,red,u*.64);flare(.27,-.25,.24+hit(1.63,.24)*.89,red)});
        for(let i=0;i<14;i++){
          const a=i*TAU/14-.14*t,q=phase(3+i*.068,4.72+i*.068);
          rock(-.14+cos(a)*1.1,.16+sin(a)*1.1,.135*q,a,i,'#c7494b');
          if(q>.1)node(-.14+cos(a)*1.03,.16+sin(a)*1.03,.12*q,red);
        }
      },
      'base-11'(){ // Sardakk: independent swarms funnel down out of orbit.
        world(.35,.48,.89);
        const attack=phase(1.52,4.65);
        for(let j=-2;j<=2;j++){
          const k=abs(j),x=.65*j*(1-.34*attack),y=-1.53+attack*1.68-.32*k;
          lance(x,y,(.51-k*.15)*attack,-1.57+.24*j,'#ff642c');
        }
        for(let i=0;i<172;i++){
          const [a,b,d]=spark[i],u=(a+t*.155)%1,z=.25+.99*u*u;
          const v=b*TAU+t*.71,rad=.22+z;
          lance(cos(v)*rad,sin(v)*rad*.74+.68-u*1.24,.014+z*z*d*.127,v-.9,i%5?C:red);
        }
      },
      'base-12'(){ // Jol-Nar: three orbital accelerators converge.
        world(0,0,.48);
        for(let i=0;i<3;i++){
          const a=i*PI/3+t*.12,v=t*(.94+.21*i)+i;
          ring(0,0,1.24,.33,a,B,52,(i+1)*.36);
          const X=cos(a)*1.24*cos(v)-sin(a)*.41*sin(v),Y=sin(a)*1.24*cos(v)+cos(a)*.41*sin(v);
          flare(X,Y,.41,C);beam(X,Y,0,0,B,phase(2,4));
        }
        impact(0,0,4.05,B,1.38);flare(0,0,.41+.78*hit(4.08,.44),B);
        light(()=>{glow(0,0,1.51,B,.58*phase(3.1,4.1));beam(0,-1.52,0,1.52,B,hit(4.17,.5))});
      },
      'base-13'(){ // Winnu: a crown assembles over the capital.
        world(0,.34,.84);
        ring(0,.23,1.23,.33,-.16,G,96);
        for(let j=-3;j<=3;j++){
          const u=phase(.83+abs(j)*.32,3.44+abs(j)*.32);
          obelisk(j*.25,-.49+j*j*.039-(1-u)*1.51,.61-abs(j)*.087,j*.29,G,3+j);
        }
        arc(0,-.51,.86,.39,0,0,PI,G,.052);
        impact(0,-.39,4.32,G,.93);flare(0,-.45,.51+.55*hit(4.32),G);
      },
      'base-14'(){ // A kinetic shell ripples outward from each point of contact.
        world(0,0,.89);
        const u=phase(.71,2.32);
        light(()=>{
          g.save();g.rotate(.32);
          const project=(a,b)=>[1.17*sin(a)*cos(b),1.17*sin(b)];
          for(let i=-12;i<13;i++)for(let j=-6;j<7;j++){
            const a=i*.135+(t*.13)%.135,b=j*.25;
            if(abs(a)>1.51)continue;
            const v=hit(2.71+.3*cos(a)*sin(b),.39);
            const shine=.12+.31*(1-cos(a)*cos(b))+.34*v;
            g.beginPath();
            for(let k=0;k<6;k++){
              const q=k*TAU/6;
              g.lineTo(...project(a+.089*cos(q),b+.086*sin(q)+.125*(i&1)));
            }
            g.closePath();stroke(alpha(C,u*shine),.004);
            if(v>.2){g.fillStyle=alpha(B,.13*v);g.fill()}
          }
          g.restore();
          arc(0,0,1.17,1,0,0,TAU,alpha(C,u),.017);
        });
        for(let j=0;j<6;j++){
          const a=2.68+j*.41,at=2+j*.61,d=at-t,x=1.17*cos(a),y=1.17*sin(a);
          if(d>0)beam(x+4*d*cos(a),y+4*d*sin(a),x+(4*d+.62)*cos(a),y+(4*d+.62)*sin(a),G,hit(at,.58));
          else{impact(x,y,at,C,.54);spray(x,y,.47,B,at,2.7,35)}
        }
      },
      'base-15'(){ // The flash clears to a widening cloud of incandescent wreckage.
        world(.71,-.54,.48);
        const u=phase(.5,3.81);
        if(t<3.28){
          vessel(1.83-u*1.35,.07,.72,.28);
          vessel(-1.62+u*1.24,-.04,.49,PI+.25);
          glow(.06,0,1.65,G,phase(2.52,3.37));
        }
        explosion(0,0,1.14,3.22,'#ff5328');
      },
      'base-16'(){ // Yssaril: refracting cloaks reveal a hidden flotilla.
        world(0,0,.93);
        for(let j=0;j<7;j++){
          const a=j*TAU/7+.12*t,x=1.04*cos(a),y=.86*sin(a),d=sin(2*t+j*1.22);
          vessel(x,y,.29,a-.83,.07+.93*ease(d+.52));
          const s=.22+.19*d;
          arc(x,y,s,.53,a,0,TAU,alpha(C,.5*(1-d*d)),.012);
          glow(x,y,s*1.42,C,.6*(1-d*d));
        }
        // The lead ship appears strip by strip as its cloak fails.
        const u=phase(2.35,4.48),x=1.19-.26*t;
        g.save();g.beginPath();
        for(let j=0;j<66;j++){
          const w=max(0,1.57*u-.57*spark[j][0]);
          g.rect(x-.99,j*.016-.48,2.1*w,.017);
        }
        g.clip();vessel(x,.06,.79,-.1);g.restore();
        light(()=>flare(x-.92+u*1.66,.1,.05+.69*hit(3.4,.59),C));
      },
      'pok-0'(){ // Argent: the wings lock into a spearhead.
        world(.71,-.31,.65);
        const x=1.96-2.75*phase(.1,5.27);
        for(let j=-5;j<=5;j++){
          const d=abs(j),y=.18*j+Math.sign(j)*1.84*(1-phase(.75,2.9+d*.32));
          lance(x+d*.34,y,.26-.019*d,.04,W);
          if(j%2===0)lance(x+.5+d*.28,y,.099,.04,B);
        }
        vessel(x,0,.49,.04);impact(x+.49,0,4.45,B,.69);
      },
      'pok-1'(){ // The far side of a hot accretion disk bends up over the event horizon.
        const u=phase(.8,4.46),s=.3+.45*u;
        place(0,0,s,-.29,()=>{
          glow(0,0,3.7,'#ad4aff',.77);
          vortex(1.12,1,'#bd67ff',-.27*t);
          function band(front){
            light(()=>{
              for(let i=0;i<545;i++){
                const [a,b,d,q]=spark[i],v=((a+t*.51/(1+2*b))%1)*PI+(front?0:PI),
                  l=1.08+1.79*b*b,y=(d-.5)*(.05+.21*b);
                const pt=w=>{
                  const x=l*cos(w),lens=(front?.17:-1.05)*max(0,1-x*x/1.78)**1.65;
                  return [x,y+.18*l*sin(w)+lens*(1-.58*b)];
                };
                g.beginPath();g.moveTo(...pt(v));for(let j=1;j<7;j++)g.lineTo(...pt(v+j*.041*q));
                stroke(alpha(i%5?i%3?'#ff9260':'#e85af8':W,(.08+.68*q)*(1-.6*b)),.004+.046*d*d);
              }
            });
          }
          band(false);disk(0,0,1,'#01010a');
          arc(0,0,1,1,0,0,TAU,'#ffd6c2',.017);band(true);
          flare(-1.02,.13,.81,G);flare(.98,.06,.56,C);
        });
        const k=phase(.78,4.77);
        vessel(1.54*(1-k),.48*sin(5*k)-.32,.43*(1-k),.3+k*3,1-phase(3.29,4.5));
      },
      'pok-2'(){ // Mahact: rival command seals spiral into the central prism.
        world(0,0,.83);
        for(let i=0;i<7;i++){
          const a=i*TAU/7+t*.48,u=phase(.41+i*.47,2.22+i*.48),d=.18+(1-u)*1.27;
          const x=d*cos(a),y=d*sin(a),c=[G,B,red,C,'#ad6bff','#74ffa9',W][i];
          beam(x,y,0,0,red,.82*u);ring(x,y,.21-.1*u,.77,a,c,14,1.55);
          node(x,y,.27,c);impact(0,0,2.16+i*.48,c,.4);
        }
        const power=phase(1.85,5.6);
        shard(0,0,.21+.96*power,-.14,red,t);
        ring(0,0,.38+power,.22,-.21,G,86,-.24,1);
        light(()=>flare(0,0,.26+power*.66,red));
      },
      'pok-3'(){ // Naaz-Rokha: scattered relic fragments form a crystal.
        world(-.67,.62,.64);
        for(let j=0;j<8;j++){
          const a=j*PI/4+t*.22,d=1.82-1.17*phase(.66+j*.19,2.8+j*.19);
          shard(d*cos(a),d*sin(a),.38,a+PI*.5,C,a+t);
        }
        impact(0,0,4.19,G,.91);
        shard(0,0,.75*phase(2.1,4.25),-.25,G,t*.85);flare(0,0,.55+.55*hit(4.2),G);
        spray(0,0,.73,C,4.1);
      },
      'pok-4'(){ // Nomad: delayed copies collapse into one flagship.
        well(.45,-.12,.88,.4,.72,B);
        for(let j=6;j>=0;j--){
          const u=phase(.55+j*.33,4.03+j*.3);
          vessel(.8-u*1.17,-.25+u*.46+sin(j*1.27)*.76*(1-u),.16+u*.79,-.11,j?.52*(1-u):1);
        }
        impact(.14,.06,3.41,B,.93);
        for(let j=0;j<4;j++){
          const d=(j/4+t*.25)%1;arc(.32-d*.7,0,.4+.87*d,.55,.32,0,TAU,alpha(C,(1-d)*.74),.014);
        }
      },
      'pok-5'(){ // Buried machines break through the surface, the central one last.
        world(0,1.28,1.36,.68);
        const wake=phase(2.34,4.55);
        for(let j=-4;j<=4;j++){
          const a=j*.257,at=.39+(4-abs(j))*.44,h=phase(at,at+2.24);
          const x=1.28*sin(a),y=1.28-1.28*cos(a);
          obelisk(x,y,(j?.66-.067*abs(j):1.06)*h,a,C,j+5);
          if(h>0)glow(x,y,.56,C,h*.7);
          if(j%2===0)spray(x,y,.56,C,at+.31,1.11,40);
        }
        if(wake>0){beam(0,-1.28*wake,0,-2,C,hit(4.44,.46));impact(0,-1.21,4.27,C,.65)}
        vessel(1.45-.45*t,.36,.21,.12);
      },
      'pok-6'(){ // The rift breathes, opens its jaws and pulls the last frigate inside.
        const u=phase(.77,3.12),bite=phase(4.25,4.91)-.68*phase(4.95,6.2);
        const width=.23+.61*u-.41*bite;
        place(0,0,.31+.78*u,-.4,()=>{
          vortex(1.11,width,'#f02b53',t*.45);
          for(let i=0;i<8;i++){
            const d=1-(i/8+t*.31)%1;
            arc(.06*sin(6*d),0,d*.99,width,PI/2,0,TAU,alpha(red,.36*d),.028*d);
          }
          glow(0,0,.88,'#db1133',.77);
          // Concentric rows of curved enamel, rooted in a moving muscular rim.
          for(let row=0;row<2;row++)for(let j=0;j<34;j++){
            const a=j*TAU/34+.08*row+.065*sin(t*1.7+row),[b,d,h]=spark[j+row*37];
            const l=.81+.23*row+.066*sin(9*a+t*3),x=width*l*cos(a),y=l*sin(a);
            place(x,y,(.17+b*.34)*(.72+.28*row),Math.atan2(y,x),()=>{
              const f=g.createLinearGradient(0,0,-1,.07);
              f.addColorStop(0,'#33081f');f.addColorStop(.28,'#962733');
              f.addColorStop(.72,row?'#ffa387':'#a33a3d');f.addColorStop(1,'#fff8d1');
              g.beginPath();g.moveTo(.12,-.25);g.quadraticCurveTo(-.52,-.32,-1,.25);
              g.quadraticCurveTo(-.41,.023,.16,.26);g.closePath();g.fillStyle=f;g.fill();
              stroke(alpha('#ffbd95',.31+h*.43),.016);
              path(0,-.06,-.65,.035);stroke('#42051d',.033);
            });
          }
          for(let j=0;j<16;j++){
            const v=j*PI/8;
            g.beginPath();g.moveTo(width*cos(v),sin(v));
            for(let i=1;i<=22;i++){
              const q=i/22,a=v+.45*q+.09*sin(q*7+t*3+v)*q;
              g.lineTo(width*(1+q*.82)*cos(a),(1+q*.42)*sin(a));
            }
            stroke('#430d2c',.037);stroke(alpha(C,.77),.009);
          }
        });
        for(let j=0;j<4;j++){
          const q=phase(.1+j*.48,2.4+j*.88),a=j*2.17+q*2.78;
          vessel(1.81*(1-q)*cos(a),1.24*(1-q)*sin(a),(.31+j*.11)*(1-q*q),a+.87,1-ease((q-.83)/.16));
        }
        impact(0,0,4.81,red,.68);spray(0,0,.92,red,4.77,1.12);
      },
      'te-0'(){ // Keleres: three delegations seal an orbital tribunal.
        world(0,0,.72);
        ring(0,0,1,.91,.45,G,90,-.21);
        for(let j=0;j<3;j++){
          const a=j*TAU/3+t*.12-.77,b=a+TAU/3,l=1.73-.6*phase(1,3.1);
          const x=l*cos(a),y=l*sin(a);
          beam(x,y,l*cos(b),l*sin(b),G,phase(1.92,3.6));
          vessel(x,y,.21,a);flare(x,y,.34,B);
        }
        const seal=phase(2.67,4.24);
        if(seal>0)station(0,0,.61*seal,-.13,G);
        impact(0,0,4.02,G,1.15);
      },
      'te-1'(){ // Bastion: orbital wall absorbs a bombardment.
        world(.48,.11,.95);
        for(let j=-6;j<=6;j++){
          const a=PI+j*.181,x=.48+1.27*cos(a),y=.11+1.27*sin(a);
          vessel(x,y,.136,a+PI/2);node(x,y,.14,B);
          if(j<6)beam(x,y,.48+1.27*cos(a+.181),.11+1.27*sin(a+.181),B,.82);
          const at=.85+(j*7+42)%13*.37;
          if(t<at)beam(x-3*(at-t)-.39,y-.03,x-3*(at-t),y,G,hit(at,.53));
          spray(x,y,.82,G,at,2.31,48);
          if(j===3)explosion(x,y,.54,at,G);
        }
        vessel(.23,.22,.54,.16);
      },
      'te-2'(){ // A translucent abyssal giant ascends above the submerged towers.
        const rise=phase(.56,5.89),Y=.84-rise*1.53,cyan='#66fff1';
        glow(0,-.78,2.21,'#00ccdd',.79);
        for(let i=0;i<55;i++){
          const [a,b,d]=spark[i],x=(a-.5)*2.22+.19*sin(t*.54+d*2);
          const shaft=g.createLinearGradient(x,-1.41,x-.76,1);
          shaft.addColorStop(0,alpha(B,0));shaft.addColorStop(.26,alpha(B,.022+.115*b));shaft.addColorStop(1,alpha(B,0));
          path(x,-1.44,x-.76,1);stroke(shaft,d*.087);
        }
        for(let i=0;i<23;i++){
          const [a,b,d]=spark[i];
          obelisk((i-11)*.126,1.07+.17*b,.12+.61*a,.08*(d-.5),B,i);
        }
        const pulse=sin(t*4);
        place(0,Y,.56+rise*.57,.19,()=>{
          light(()=>{
            for(let j=0;j<53;j++){
              const [a,b,d]=spark[j],x=(a-.5)*1.15,L=.52+b*.91;
              g.beginPath();
              for(let n=0;n<=27;n++){
                const q=n/27;
                g.lineTo(x*(1+.16*pulse)+q*(.14*sin(7*q-t*3+b*3)+.18*cos(q*4+t)),L*q+.12);
              }
              stroke(alpha(j%4?cyan:'#c28eff',.13+.44*d),.003+.016*d**4);
            }
            glow(0,.04,1.12,'#07bdea',.82);
            for(let i=0;i<56;i++){
              const v=i*TAU/56+t*.28;
              g.beginPath();
              for(let j=0;j<18;j++){
                const a=j*.094,rad=(.71+.085*pulse)*sin(a);
                g.lineTo(rad*cos(v),.21-(.58-.08*pulse)*cos(a)+rad*.18*sin(v));
              }
              stroke(alpha(i%5?cyan:W,.11+.21*abs(cos(v))),i%5?.006:.013);
              disk((.71+.085*pulse)*cos(v),.21+.13*sin(v),.014,cyan);
            }
            glow(0,.13,.36,cyan,.96);
          });
        });
        for(let j=0;j<143;j++){
          const [a,b,d]=spark[j],y=1.3-((b+t*.089)%1)*2.6;
          node(2.83*(a-.5)+.07*sin(y*7+t),y,.008+.052*d*d,cyan);
        }
      },
      'te-3'(){ // Continental plates part along a molten, irregular fault.
        const gap=.51*phase(2.15,5.65),charge=phase(.68,2.58);
        glow(0,0,2.2,red,.27+.69*charge);
        place(0,0,1,-.44,()=>{
          for(const side of [-1,1]){
            place(side*gap,side*gap*.19,1,side*gap*.29,()=>{
              function seam(){
                g.beginPath();
                for(let j=0;j<=110;j++)g.lineTo(.063*sin(j*.28)+.026*sin(j*1.05)+.037*spark[j][0],j*.02-1.1);
              }
              g.save();seam();g.lineTo(side*2,1.1);g.lineTo(side*2,-1.1);g.clip();
              g.beginPath();g.arc(0,0,1,0,TAU);g.clip();
              g.drawImage(surface,-1,-1,2,2);
              for(let j=0;j<30;j++){
                const [a,b,d,q]=spark[j],v=(a-.5)*1.9;
                g.beginPath();g.moveTo(0,v);
                for(let k=1;k<13;k++)g.lineTo(side*k*.054*q*charge,v+k*.051*(b-.44)+.084*sin(k*.93+q*9)*d);
                stroke(alpha(red,charge*.47),.028);stroke(alpha(G,charge*d),.006);
              }
              light(()=>{
                seam();stroke(red,.25);stroke(G,.068);stroke(W,.029);
                for(let j=0;j<15;j++)glow(0,j*.14-.98,.38,red,.74);
              },charge);g.restore();
            });
          }
        });
        if(gap>0)for(let j=0;j<105;j++){
          const [a,b,d,q]=spark[j],v=(b-.5)*2.36;
          rock(v*.42+(a-.5)*gap*2,v-.17*gap,.16*d**4*gap,t*q+j,j,'#ff9251');
        }
        impact(0,0,2.62,G,1.19);spray(0,0,1,red,2.51,.47,280);
        vessel(1.84-.54*t,.72-.11*t,.16+.26*phase(2.8,5.96),.05);
      },
      'te-4'(){ // Ral Nel: a shipping network opens lane by lane.
        station(0,0,.54,-.27,G);
        for(let i=0;i<6;i++){
          const a=i*PI/3+t*.083-.4,x=1.26*cos(a),y=1.04*sin(a),u=phase(.3+i*.43,1.74+i*.44);
          world(x,y,.21+i%2*.088);impact(x,y,1.74+i*.44,G,.42);
          for(const j of [-1,1]){
            const midX=x*.5-j*y*.19,midY=y*.5+j*x*.19;
            g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(midX,midY,x,y);stroke(alpha(C,.58*u),.007);
            const w=(t*.36+i/6+j*.22+1)%1;
            lance(x*w*w+2*w*(1-w)*midX,y*w*w+2*w*(1-w)*midY,.096*u,a+PI,G);
          }
        }
      },
      'te-5'(){ // A gilded cage opens. A vertical pupil looks back.
        const u=phase(1.7,4.22);
        world(0,0,.94);
        well(0,0,.025+.91*u,.08,1,'#ae63ff');
        for(let i=0;i<16;i++){
          const a=i*PI/8+.19*t,s=.58+u*.57;
          shard(s*cos(a),s*sin(a),.79-u*.43,a+PI/2+u*.91,i%2?W:C,t*.3+i);
        }
        place(0,0,.81*u,.14,()=>{
          light(()=>{
            for(let j=0;j<355;j++){
              const [a,b,d,q]=spark[j],v=a*TAU+.11*t,l=.41+b*.38;
              path(.17*cos(v),.53*sin(v),l*cos(v),l*sin(v));stroke(alpha(j%4?'#fc429d':G,.29+d*.56),.004+.017*q**3);
            }
          });
          g.beginPath();g.ellipse(0,0,.133+.04*sin(t*4),.57,0,0,TAU);g.fillStyle='#050411';g.fill();
          flare(-.19,-.26,.46,B);
        });
      }
    };
    const paint=scenes[p.id];
    if(!paint)return null;
    function draw(time,radius,globe){
      t=time;r=radius;surface=globe;
      const dolly=1+.25*(1-phase(.56,4.32))+.09*phase(4.15,6.28);
      g.save();g.scale(r*dolly,r*dolly);
      g.translate((dolly-1)*.36,-.06*sin(t*.54));
      glow(0,0,2.24,C,.4);
      fleetDust(false);paint();fleetDust(true);
      // Close orbital views extend past the horizon. Feather them into the sky
      // above the controls, including during the pullback to the galaxy map.
      if(['base-0','base-5','pok-5','te-2'].includes(p.id)){
        const horizon=g.createLinearGradient(0,.79,0,1.43);
        horizon.addColorStop(0,'#00000000');horizon.addColorStop(1,'#000000');
        g.globalCompositeOperation='destination-out';g.fillStyle=horizon;
        g.fillRect(-2,.79,4,2.6);
      }
      g.restore();
    }
    draw.poster=({'base-15':3.91,'base-6':5.04,'pok-6':3.12,'pok-5':4.57,'te-2':4.35,'base-7':3.82,'base-10':3.51,'base-1':3.66,'te-3':4.15,'base-0':5.15})[p.id]||4.42;
    return draw;
  }
  return {create};
})();
