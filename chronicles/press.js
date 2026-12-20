window.GazettePress=(()=>{
 const ink='#151f26',red='#98351f',paper='#f2e7ce',rule='#766952';
 const roman='Georgia,"Times New Roman",serif',sans='Rajdhani,Arial,sans-serif',display='Cinzel,Georgia,serif';
 const face=name=>factions.find(f=>f.name===name)?.portrait;
 async function art(faction){
   const portrait=face(faction);
   if(!portrait)return null;
   const img=new Image();img.crossOrigin='anonymous';img.src=portrait.url;
   try{
     await Promise.race([img.decode(),new Promise((_,no)=>setTimeout(no,5500))]);
     return {img,top:parseFloat(portrait.position?.split(' ')[1]||'30')/100};
   }catch{return null}
 }
 function engrave(c,x,y,w,h,image){
   c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.fillStyle=ink;c.fillRect(x,y,w,h);
   if(image){
     const {img,top}=image,scale=Math.max(w/img.width,h/img.height);
     const iw=img.width*scale,ih=img.height*scale;
     c.drawImage(img,x+(w-iw)/2,y+(h-ih)*top,iw,ih);
     // A three-ink screen print with warm highlights and cool shadows.
     const frame=c.getImageData(x,y,w,h),d=frame.data;
     for(let i=0;i<d.length;i+=4){
       const t=Math.pow((d[i]*.26+d[i+1]*.62+d[i+2]*.12)/255,.77);
       const l=Math.min(1,Math.max(0,t*1.22-.075));
       d[i]=16+l*234;d[i+1]=28+l*204;d[i+2]=36+l*160;
     }
     c.putImageData(frame,x,y);
   }else{
     const sky=c.createRadialGradient(x+w*.74,y+h*.27,12,x+w*.7,y+h*.4,w*.62);
     sky.addColorStop(0,paper);sky.addColorStop(.24,'#b99b6f');sky.addColorStop(.57,'#434f56');sky.addColorStop(1,ink);
     c.fillStyle=sky;c.fillRect(x,y,w,h);
     for(let i=0;i<870;i++){c.fillStyle=paper;c.fillRect(x+(i*331)%w,y+(i*i*131)%h,2+i%3,2+i%3)}
     c.fillStyle=ink;c.beginPath();c.arc(x+w*.47,y+h*1.52,w*.75,0,Math.PI*2);c.fill();
     c.strokeStyle=paper;c.lineWidth=5;c.stroke();
     for(let j=0;j<4;j++){c.beginPath();c.ellipse(x+w*.47,y+h*1.28,w*.82+j*17,h*.68+j*11,-.42,0,Math.PI*2);c.lineWidth=2;c.stroke()}
   }
   c.globalAlpha=.19;c.fillStyle=ink;
   for(let j=0;j<h;j+=5)for(let i=(j%10?0:3);i<w;i+=6)c.fillRect(x+i,y+j,2,2);
   c.restore();
 }
 async function draw(issue){
   const cv=document.createElement('canvas');cv.width=1800;cv.height=2320;
   const c=cv.getContext('2d'),num=ChronicleRecord.pad(issue.number);
   const [image]=await Promise.all([art(issue.winner.faction),...['700 40px Cinzel','700 40px Rajdhani'].map(f=>Promise.race([document.fonts.load(f).catch(()=>{}),new Promise(ok=>setTimeout(ok,1800))]))]);
   c.fillStyle=paper;c.fillRect(0,0,1800,2320);
   const tone=c.createLinearGradient(0,0,1520,2300);
   tone.addColorStop(0,'#896b4719');tone.addColorStop(.37,'#fffaf286');tone.addColorStop(1,'#936b2f20');
   c.fillStyle=tone;c.fillRect(0,0,1800,2320);
   let seed=197;
   for(let i=0;i<92000;i++){
     seed=seed*16807%2147483647;c.fillStyle=i%3?'#6f4c2420':'#fffaea65';c.fillRect(seed%1800,(seed>>10)%2320,1+i%3,1);
   }
   const bar=(y,h=2,x=64,w=1672,col=ink)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
   const font=(size,f,style)=>{c.font=style+' '+size+'px '+f};
   function print(str,x,y,w,size,f=roman,style='bold',align='left',colour=ink){
     font(size,f,style);c.fillStyle=colour;c.textAlign=align;c.fillText(String(str),x,y,w);
   }
   function center(str,y,size,f=roman,style='bold',col=ink,w=1660){print(str,900,y,w,size,f,style,'center',col)}
   function block(str,x,y,w,h,max,f=roman,style='normal',col=ink){
     let lines,size=max,spacing;
     do{
       font(size,f,style);lines=[];let line='';
       for(const word of str.split(/\s+/)){
         const t=line?line+' '+word:word;
         if(line&&c.measureText(t).width>w){lines.push(line);line=word}else line=t;
       }
       if(line)lines.push(line);
       spacing=Math.ceil(size*1.09);
       if(lines.length*spacing<=h||size<=18)break;
       size--;
     }while(size);
     for(let j=0;j<lines.length;j++)print(lines[j],x,y+size*.83+spacing*j,w,size,f,style,'left',col);
     return y+lines.length*spacing;
   }
   // Masthead and the ringed seal of the independent press.
   bar(54,7);bar(68);
   print('VOL. I   /   NO. '+num,65,116,410,35,sans);
   center(issue.date.toUpperCase(),116,33,sans);
   print(issue.fiction?'SAMPLE  •  FICTIONAL RESULTS':'PRICE   /   ONE TRADE GOOD',1734,116,520,35,sans,'bold','right',red);
   bar(135,2);
   c.save();c.translate(191,270);c.rotate(-.38);
   c.fillStyle=ink;c.beginPath();c.arc(0,0,74,0,2*Math.PI);c.fill();
   c.strokeStyle=paper;c.lineWidth=5;
   for(let j=0;j<4;j++){c.beginPath();c.ellipse(0,-15+j*10,106,21,0,0,Math.PI);c.stroke()}
   c.strokeStyle=ink;c.lineWidth=6;c.beginPath();c.ellipse(0,0,124,25,0,0,Math.PI*2);c.stroke();c.restore();
   print('The Galactic Gazette',316,334,1420,174,roman,'bold');
   bar(382,7);bar(395,2);
   center('I N D E P E N D E N T   J O U R N A L I S M     ✦     S I N C E   T H E   F A L L   O F   T H E   L A Z A X',438,29,sans);
   bar(459,3);
   center(issue.lead,610,157,roman,'bold',ink);
   center(issue.deck,687,51,roman,'italic');
   bar(728,3);
   const honours=issue.awards.slice(0,2).map(a=>a.title+' · '+a.names).join('     ✦     ');
   const trim=honours?64:0;
   engrave(c,65,757,1070,690-trim,image);
   bar(1447-trim,8,65,1070,red);
   print((image?'IMPERIAL PORTRAIT':'IMPERIAL EDITION')+'    /    '+(issue.winner.faction||issue.winner.name).toUpperCase(),65,1502-trim,1060,34,sans);
   if(honours){
     bar(1457,1,65,1070,rule);
     print('HONOURS',65,1506,165,34,sans,'bold','left',red);
     print(honours,238,1506,896,36,roman,'italic');
   }
   bar(757,750,1162,2,rule);
   const x=1194,w=540;
   bar(757,63,x,w);print('FINAL STANDINGS',x+18,802,385,39,sans,'bold','left',paper);
   print('VP',x+w-16,802,75,36,sans,'bold','right',paper);
   const step=Math.min(65,392/issue.order.length);
   issue.order.forEach((p,i)=>{
     const y=820+step*i;
     print((p.win?'✦  ':'')+p.name,x,y+step*.74,w-88,Math.min(44,step*.79),roman,p.win?'bold':'normal','left',p.win?red:ink);
     print(p.vp??'–',x+w-9,y+step*.74,76,Math.min(46,step*.82),sans,'bold','right',p.win?red:ink);
     bar(y+step+4,1,x,w,rule);
   });
   const y=850+step*issue.order.length;
   print('FROM THE EDITOR',x,y+31,w,34,sans,'bold','left',red);
   block(issue.text,x,y+50,w,1506-y-50,40,roman,'italic');
   bar(1538,6);bar(1550,2);
   issue.columns.forEach(({section,title,body},i)=>{
     const left=66+i*570;
     if(i)bar(1582,440,left-28,2,rule);
     print(section.toUpperCase(),left,1613,525,36,sans,'bold','left',red);
     bar(1630,2,left,520);
     const bottom=block(title,left,1653,520,175,57,roman,'bold');
     block(body,left,bottom+20,520,2018-bottom,42);
   });
   bar(2056,3);bar(2065,2);
   print('CLASSIFIEDS',66,2144,310,50,sans,'bold','left',red);
   print(['Wanted. A reliable neighbour. References will be checked with their last neighbour.',
    'For sale. One moral high ground. Excellent views. Impossible to defend.',
    'Lost. A binding agreement. Last seen in the company of a better offer.'][issue.number%3],386,2144,1345,41,roman,'italic');
   bar(2194,3);
   print('COLLINS PRIME    /    LATE EDITION',65,2250,570,31,sans);
   print('✦    '+issue.title.toUpperCase()+'    ✦',900,2250,660,30,sans,'bold','center',red);
   print(issue.fiction?'REHEARSAL ONLY':'THE GALACTIC GAZETTE',1736,2250,460,31,sans,'bold','right');
   bar(2275,7);
   return cv;
 }
 return {draw,face};
})();
