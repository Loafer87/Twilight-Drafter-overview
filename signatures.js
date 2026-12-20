// Original orbital vignettes. Positions are in planet radii. Perspective
// projections and camera movement share the clock with the galaxy fly-out.
window.FactionScenes=(()=>{
  const {PI,sin,cos,sqrt,abs,pow,max,min}=Math,TAU=PI*2;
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
    // A rotating faceted bipyramid with a lit edge and a metal support.
    function shard(x,y,s,a,c=C,turn=0){
      place(x,y,s,a,()=>{
        for(let i=0;i<6;i++){
          const u=i*TAU/6+turn,v=u+TAU/6;
          if(sin((u+v)*.5)<0)continue;
          const A=[cos(u)*.46,sin(u)*.15],D=[cos(v)*.46,sin(v)*.15];
          for(const h of [-1,.74]){
            g.beginPath();g.moveTo(...A);g.lineTo(0,h);g.lineTo(...D);g.closePath();
            g.fillStyle=h<0?'#161527':'#040613';g.fill();
            g.fillStyle=alpha(c,.09+(h<0?.65:.24)*(.5+.5*cos(u-.3)));g.fill();stroke(alpha(c,.72),.012);
          }
        }
        glow(0,0,.57,c,.55);
      });
    }
    function well(x,y,s,rot,k,c=C){
      place(x,y,s,rot,()=>{
        g.scale(k,1);
        glow(0,0,2.25,c,.85);
        g.fillStyle='#030411';g.beginPath();g.arc(0,0,1,0,TAU);g.fill();
        for(let i=1;i<195;i++){
          const [a,b,d,q]=spark[i],v=a*TAU+t*(.4+b),u=.78+.25*b+.18*d;
          arc(0,0,u,1,0,v,v+.07+q,alpha(i%7?c:W,.06+d*.44),.003+.013*q**4);
        }
        for(let j=0;j<3;j++){
          const v=t*.72+j*TAU/3;flare(cos(v),sin(v),.32,c);
        }
      });
    }
    function lance(x,y,s,a,c=C){
      place(x,y,s,a,()=>{
        g.beginPath();g.moveTo(-1,0);g.lineTo(.69,-.5);g.lineTo(.33,0);g.lineTo(.69,.5);g.closePath();
        g.fillStyle='#10121b';g.fill();stroke(alpha(c,.9),.047);
        path(-.82,0,.27,0);stroke(W,.037);
        glow(.5,0,1.4,c,.98,.15);
      });
    }
    function node(x,y,s,c=C){glow(x,y,s,c,.98);glow(x,y,s*.28,'#ffffff',1)}
    // Contour-following bioluminescent branches. Successive forks shorten
    // and change direction without leaving the planetary surface.
    function grow(x,y,a,len,depth,age,c){
      if(age<=0)return;
      const d=len*min(1,age),X=x+cos(a)*d,Y=y+sin(a)*d;
      path(x,y,X,Y);stroke(alpha(c,.24),depth*.011);stroke(c,depth*.0028);
      if(age<1.3||depth===1)node(X,Y,.042,c);
      if(depth<=1)return;
      grow(X,Y,a-.38+.21*sin(y*18),len*.78,depth-1,age-.75,c);
      grow(X,Y,a+.58+.15*cos(x*16),len*.69,depth-1,age-.94,c);
    }
    function tear(s,angle,c,width){
      place(0,0,s,angle,()=>{
        const rim=(i,side)=>[.09*sin(i*.26)+.035*sin(i*.85+t*2)+side*width*(1-(i/60)**2)*(.88+.1*sin(i*1.3+t)),i/44];
        glow(0,0,2.2,c,.8);
        g.fillStyle='#01020c';g.beginPath();
        for(const side of [-1,1])for(let j=-60;j<=60;j++)g.lineTo(...rim(j*side,side));
        g.fill();
        for(const side of [-1,1]){
          g.beginPath();for(let j=-60;j<=60;j++)g.lineTo(...rim(j,side));
          stroke(alpha(c,.24),.097);stroke(c,.025);stroke(W,.005);
          for(let j=-59;j<60;j+=5)glow(...rim(j,side),.23,c,.91);
        }
      });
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
      'base-0'(){ // Arborec: roots become a planetary canopy.
        world(0,0,1.06);const bloom=phase(.85,5.55);
        g.save();g.beginPath();g.arc(0,0,1.06,0,TAU);g.clip();
        for(let i=0;i<10;i++)grow(-.15,.08,i*.628,.31,6,bloom*6-.2*(i%4),i%2?'#93fa61':'#3cf7ab');
        g.restore();glow(-.15,.08,.82,C,bloom*.62);
        for(let i=0;i<95;i++){
          const [a,b,d]=spark[i],v=TAU*a+.13*t,s=.82+bloom*(.3+b*.57);
          node(s*cos(v),s*sin(v),d*.046*bloom,C);
        }
      },
      'base-1'(){ // Letnev: capital line, twin broadsides.
        world(.53,-.32,.79);
        for(let i=-2;i<=2;i++)if(i)vessel(.53+abs(i)*.28-.14*t,.44*i,.27-.045*abs(i),.12);
        const x=1.8-1.93*phase(.3,4.7);
        vessel(x,.02,.97,.16);
        for(const z of [-1,1]){
          const pulse=hit(3.47+z*.18,.19)+hit(4.91+z*.15,.2);
          beam(x-.62,z*.24,-2.14,-.56+z*.25,red,pulse);
          glow(x-.62,z*.24,.44,red,pulse);
        }
      },
      'base-2'(){ // Saar: mobile shipyard crossing an asteroid belt.
        world(-.85,-.47,.38);
        for(let j=0;j<2;j++){
          for(let i=0;i<92;i++){
            const [a,b,d]=spark[i],v=TAU*a+.14*t;
            if((sin(v)>0)!==!!j)continue;
            shard(1.45*cos(v),sin(v)*.6+.48*cos(v)+.24*(b-.5),.018+.126*d**5,v+t*.21,'#d3aa81',v);
          }
          if(!j){station(.8-.18*t,0,.84,.31,G);vessel(1.07-.18*t,.58,.48,.23)}
        }
      },
      'base-4'(){ // Hacan: three suns bridged by a surge of gold.
        const ports=[[-.98,.36,.43],[.06,-.66,.56],[.96,.46,.34]];
        ports.forEach(([x,y,s],i)=>{
          const [X,Y]=ports[(i+1)%3];world(x,y,s);glow(x,y,s*1.48,G,.64);
          for(let j=0;j<32;j++){
            const u=(j/32+t*.23)%1,v=.29*sin(PI*u);
            node(x+(X-x)*u-(Y-y)*v,y+(Y-y)*u+(X-x)*v,.024+.057*u,G);
          }
        });ring(0,0,1.38,.77,.21,G,93,-.13);vessel(1.3-.32*t,.21,.27,-.14);
      },
      'base-5'(){ // Sol: troop pods streak down from the carrier.
        world(-.05,.97,1.38,.39);
        vessel(.68-.19*t,-.81,.76,.04);
        for(let i=0;i<24;i++){
          const [a,b,h]=spark[i],u=(t*.39+b)%1,X=(a-.5)*1.4+.4-u*.6,Y=-.68+u*u*(.84+h*.81);
          beam(X+.12,Y-.33,X,Y,B,u);node(X,Y,.106,B);
          if(u>.79)glow(X,Y,.35,B,(u-.79)*3);
        }
      },
      'base-6'(){ // Creuss: a ship passes through both gates at once.
        well(-.81,-.26,.88,-.41,.47);well(.81,.26,.88,.41,.47);
        const u=phase(.88,5.4);
        g.save();g.beginPath();g.rect(.81,-2,3,4);g.rect(-3,-2,2.19,4);g.clip();
        vessel(2.17-2.56*u,.3,.49,0);vessel(.55-2.56*u,-.27,.49,0);g.restore();
        beam(-.81,-.26,.81,.26,C,hit(3.1,.8));flare(-.81,-.26,.26+.56*hit(3.1,.63),C);
      },
      'base-7'(){ // L1Z1X: a dock is scanned and taken apart.
        world(.7,.32,.68);station(-.42,-.15,.8,-.2,B);
        const y=1-2*phase(1,5);
        g.save();g.beginPath();g.rect(-1.4,y,2,2);g.clip();
        for(let i=0;i<98;i++){
          const x=(i%10)*.136-.99,h=(i/10|0)*.136-.76;
          if((x+.42)**2+(h+.15)**2<.48){
            g.fillStyle=i%3?'#171428':'#24293c';g.fillRect(x,h,.131,.131);node(x,h,.036,C);
          }
        }g.restore();beam(-1.21,y,.46,y,C);vessel(.81,-.62,.57,.18);
      },
      'base-8'(){ // Mentak: an eclipse conceals an ambush.
        glow(-.23,0,1.98,G,1);
        world(-.23,0,.92);g.fillStyle='#060611';g.beginPath();g.arc(-.23,0,.915,0,TAU);g.fill();
        const x=.49-.18*t;flare(-.93,-.56,.74,G);vessel(x,.36,.4,.06);
        for(let i=0;i<5;i++){
          const u=phase(1+.28*i,4.4+.26*i),a=i*1.23+.4;
          vessel(x+(1.72-u)*cos(a),.36+(1.54-u)*sin(a),.15,a,u);
          beam(x+.68*cos(a),.36+.55*sin(a),x,.36,G,hit(3.35+i*.3,.19));
        }
      },
      'base-9'(){ // Naalu: a serpentine ribbon of fighters answers a pulse.
        world(.18,.02,.77);
        for(let k=0;k<3;k++)arc(0,0,.14+((t*.38+k/3)%1)*1.4,.74,-.35,0,TAU,alpha(C,.36),.008);
        for(let i=42;i>=0;i--){
          const v=t*.97-i*.096,a=sin(v);
          lance(1.24*cos(v),.91*sin(v*2),.093+.046*a,Math.atan2(-1.82*cos(v*2),1.24*a),i%3?C:W);
        }
      },
      'base-10'(){ // Nekro: branching infection jumps from a captured cruiser.
        world(-.26,.17,.97);vessel(.81,-.61,.5,.38);
        const u=phase(1.45,4.9);
        beam(.55,-.57,-.12,.03,red,.45+hit(2));
        for(let i=0;i<8;i++)grow(-.12,.03,i*PI/4,.24,6,u*5.4,red);
        for(let i=0;i<19;i++){const d=(i/19+t*.68)%1;shard(.55-d*.67,d*.6-.57,.04,d*TAU,red,t)}
        glow(-.12,.03,1.32,red,u*.55);
      },
      'base-11'(){ // Sardakk: independent swarms funnel down out of orbit.
        world(.35,.48,.89);
        for(let i=0;i<172;i++){
          const [a,b,d]=spark[i],u=(a+t*.155)%1,z=.25+.99*u*u;
          const v=b*TAU+t*.71,rad=.22+z;
          lance(cos(v)*rad,sin(v)*rad*.74+.68-u*1.24,.014+z*z*d*.092,v-.9,i%5?C:red);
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
        flare(0,0,.41+.78*hit(4.08,.44),B);
      },
      'base-13'(){ // Winnu: a crown assembles over the capital.
        world(0,.34,.84);
        ring(0,.23,1.23,.33,-.16,G,96);
        for(let j=-3;j<=3;j++){
          const u=phase(.83+abs(j)*.32,3.44+abs(j)*.32);
          shard(j*.29,-.86+j*j*.051-(1-u)*1.51,(.48-abs(j)*.059),j*.17,G,t*.46);
        }
        flare(0,-.45,.51+.55*hit(4.32),G);
      },
      'base-14'(){ // Xxcha: an orbital shield catches incoming fire.
        world(0,0,.85);
        const u=phase(.77,2.82);
        for(let j=0;j<24;j++)arc(0,0,1.19,max(.015,abs(sin(j*PI/24+t*.095))),.27,0,TAU,alpha(C,u*.27),.005);
        arc(0,0,1.19,1,0,0,TAU,C,.014);
        for(let j=0;j<8;j++){
          const a=2.68+j*.27,d=hit(2.2+j*.44,.22);
          beam(2.7*cos(a),2.7*sin(a),1.19*cos(a),1.19*sin(a),G,d);
          glow(1.19*cos(a),1.19*sin(a),.61,C,d);
        }
      },
      'base-15'(){ // Yin: flagship collision and expanding shock front.
        world(.62,-.54,.52);
        const u=phase(.5,3.37),blast=max(0,t-3.25);
        if(!blast){vessel(1.33-u*1.09,0,.56,.09);vessel(-1.22+u,.05,.34,PI)}
        else{
          for(let i=0;i<4;i++)arc(0,0,.015+blast*(.66+.17*i),i===1?.32:1,-.3,0,TAU,alpha(C,1/(1+blast)),.023);
          spray(0,0,1,C,3.25,.76,480);flare(0,0,1.95/(1+blast*2),W);
        }
      },
      'base-16'(){ // Yssaril: refracting cloaks reveal a hidden flotilla.
        world(0,0,.93);
        for(let j=0;j<7;j++){
          const a=j*TAU/7+.12*t,x=1.04*cos(a),y=.86*sin(a),d=sin(2*t+j*1.22);
          vessel(x,y,.26,a-.83,.07+.93*ease(d+.52));
          const s=.22+.19*d;
          arc(x,y,s,.53,a,0,TAU,alpha(C,.5*(1-d*d)),.012);
          glow(x,y,s*1.42,C,.6*(1-d*d));
        }
      },
      'pok-0'(){ // Argent: the wings lock into a spearhead.
        world(.71,-.31,.65);
        const x=1.96-2.75*phase(.1,5.27);
        for(let j=-5;j<=5;j++){
          const d=abs(j),y=.18*j+Math.sign(j)*1.84*(1-phase(.75,2.9+d*.32));
          lance(x+d*.34,y,.26-.019*d,.04,W);
          if(j%2===0)lance(x+.5+d*.28,y,.099,.04,B);
        }
        vessel(x,0,.398,.04);
      },
      'pok-1'(){ // Empyrean: starlight curves around a shadow passage.
        const h=phase(.2,4.45);
        well(0,0,.6+.35*h,0,1,C);
        for(let i=0;i<310;i++){
          const [a,b,c]=spark[i],v=TAU*a-t*.15,l=1.16+c*.58;
          arc(0,0,l,.44+.56*b,.2,v,v+.27*h,alpha(C,.13+c*.26),.006);
        }
        vessel(1.67-t*.48,.51*sin(t*.87),.25,-.24,.83-.64*hit(3.45,.7));
        flare(-.92,.15,.72,B);
      },
      'pok-2'(){ // Mahact: rival command seals spiral into the central prism.
        world(0,0,.83);
        for(let i=0;i<7;i++){
          const a=i*TAU/7+t*.48,u=(t*.19+i/7)%1,d=.18+(1-u)*1.27;
          const x=d*cos(a),y=d*sin(a),c=[G,B,red,C,'#ad6bff','#74ffa9',W][i];
          beam(x,y,0,0,red,.82*u);ring(x,y,.21-.1*u,.77,a,c,14,1.55);
          node(x,y,.19,c);
        }
        shard(0,0,.88,-.14,red,t);flare(0,0,.63,red);
      },
      'pok-3'(){ // Naaz-Rokha: scattered relic fragments form a crystal.
        world(-.67,.62,.64);
        for(let j=0;j<8;j++){
          const a=j*PI/4+t*.22,d=1.82-1.17*phase(.66+j*.19,2.8+j*.19);
          shard(d*cos(a),d*sin(a),.38,a+PI*.5,C,a+t);
        }
        shard(0,0,.55*phase(2.1,4.25),-.25,G,t*.85);flare(0,0,.55+.55*hit(4.2),G);
        spray(0,0,.73,C,4.1);
      },
      'pok-4'(){ // Nomad: delayed copies collapse into one flagship.
        well(.45,-.12,.88,.4,.72,B);
        for(let j=6;j>=0;j--){
          const u=phase(.55+j*.33,4.03+j*.3);
          vessel(.8-u*1.17,-.25+u*.46,.16+u*.69,-.11,j?.19*(1-u):1);
        }
        for(let j=0;j<4;j++){
          const d=(j/4+t*.25)%1;arc(.32-d*.7,0,.4+.87*d,.55,.32,0,TAU,alpha(C,(1-d)*.74),.014);
        }
      },
      'pok-5'(){ // Titans: dormant orbital spires awaken in sequence.
        world(0,.24,.94);
        for(let j=-4;j<=4;j++){
          const a=j*.39,u=phase(.7+abs(j)*.47,2.64+abs(j)*.47),l=.73+.39*u;
          place(l*sin(a),.24-l*cos(a),.18+.25*u,a,()=>{
            for(let i=-2;i<=2;i++){
              const h=.97-abs(i)*.24;
              g.fillStyle=i%2?'#373348':'#19192a';g.fillRect(i*.16-.076,-h,.15,h+.5);
              path(i*.16,-h,i*.16,.24);stroke(alpha(C,.85*u),.018);
            }
            flare(0,-.92,.56*u+.03,C);
          });
        }
        ring(0,.32,1.23,.23,.14,C,86);
      },
      'pok-6'(){ // Cabal: a dimensional maw captures a convoy.
        const u=phase(1,3.6);
        tear(1,-.37,C,.05+.49*u);
        for(let j=0;j<18;j++){
          const v=j*TAU/18;
          shard(.7*cos(v),1.11*sin(v),.23+.07*sin(j+4*t),v-PI*.5,C,t*.36);
        }
        for(let j=0;j<6;j++){
          const d=(j/6+t*.18)%1,a=j*2.43+d*1.36;
          vessel((1-d)*1.73*cos(a),(1-d)*1.37*sin(a),.32*(1-d),a);
        }
        glow(0,0,.56,red,.45+.39*sin(t*3));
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
        shard(0,0,.46*phase(3,4.41),0,G,t);
      },
      'te-1'(){ // Bastion: orbital wall absorbs a bombardment.
        world(.48,.11,.95);
        for(let j=-6;j<=6;j++){
          const a=PI+j*.181,x=.48+1.27*cos(a),y=.11+1.27*sin(a);
          vessel(x,y,.112,a+PI/2);node(x,y,.096,B);
          const impact=.85+(j*7+42)%13*.37;
          if(t<impact)beam(x-3*(impact-t)-.39,y-.21,x-3*(impact-t),y-.18,G,hit(impact,.53));
          spray(x,y,.54,G,impact,2.85,32);
        }
        vessel(.23,.22,.54,.16);
      },
      'te-2'(){ // Deepwrought: luminous life rises through a submerged city.
        world(0,0,1.04,.44);
        g.save();g.beginPath();g.arc(0,0,1.04,0,TAU);g.clip();
        const sea=g.createLinearGradient(0,-1,0,1);
        sea.addColorStop(0,'#78feff3d');sea.addColorStop(.6,'#016184bb');sea.addColorStop(1,'#040724');
        g.fillStyle=sea;g.fillRect(-2,-2,4,4);
        for(let i=0;i<48;i++){
          const [a,b,d]=spark[i],x=(a-.5)*2;
          path(x,-1,x-.51,.88);stroke(alpha(B,.02+.075*b),d*.078);
          shard(x,.94-b*.33,.61*a+phase(1,4)*.41,.08,B,t*.33);
        }
        for(let j=0;j<125;j++){
          const [a,b,d]=spark[j],y=1-((b+t*.089)%1)*2;
          node(2*a-1+.07*sin(y*7+t),y,.008+.046*d*d,'#68fff3');
        }
        g.restore();arc(0,0,1.04,1,0,0,TAU,B,.012);
      },
      'te-3'(){ // Crimson: branching fractures break the planet into two halves.
        const d=.49*phase(1.7,4.25);
        for(const side of [-1,1]){
          g.save();g.rotate(.51);g.beginPath();g.rect(0,-1.8,side*2,3.6);g.clip();
          world(d*side,0,.87,d*side*.44);g.restore();
        }
        tear(1,.51,red,.018+d*.54);
        spray(0,0,1,red,2.51,.47,280);
        vessel(1.4-.49*t,.29,.31,.11);
      },
      'te-4'(){ // Ral Nel: a shipping network opens lane by lane.
        station(0,0,.43,-.27,G);
        for(let i=0;i<6;i++){
          const a=i*PI/3+t*.083-.4,x=1.26*cos(a),y=1.04*sin(a),u=phase(.3+i*.43,1.74+i*.44);
          world(x,y,.19+i%2*.088);
          for(const j of [-1,1]){
            const midX=x*.5-j*y*.19,midY=y*.5+j*x*.19;
            g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(midX,midY,x,y);stroke(alpha(C,.58*u),.007);
            const w=(t*.36+i/6+j*.22+1)%1;
            lance(x*w*w+2*w*(1-w)*midX,y*w*w+2*w*(1-w)*midY,.063*u,a+PI,G);
          }
        }
      },
      'te-5'(){ // Firmament: a luminous shell peels back over a second identity.
        const d=phase(1.68,4.57);
        world(0,0,.92);
        for(let i=0;i<16;i++){
          const a=i*PI/8+.19*t,s=.72+d*.55;
          shard(s*cos(a),s*sin(a),.58-d*.27,a+PI/2+d*.89,i%2?W:C,t*.3+i);
        }
        well(0,0,.08+.66*d,.1,1,'#b85aff');
        shard(0,0,.62*d,-.17,red,t);flare(0,0,.26+.76*hit(3.7),C);
      }
    };
    const paint=scenes[p.id];
    if(!paint)return null;
    function draw(time,radius,globe){
      t=time;r=radius;surface=globe;
      const dolly=1+.23*(1-phase(.56,4.32));
      g.save();g.scale(r*dolly,r*dolly);
      g.translate((dolly-1)*.36,-.06*sin(t*.54));
      glow(0,0,2.24,C,.4);
      paint();g.restore();
    }
    draw.poster=({'base-15':3.91,'base-6':3.13,'base-1':3.66,'te-3':4.15,'base-0':5.15})[p.id]||4.42;
    return draw;
  }
  return {create};
})();
