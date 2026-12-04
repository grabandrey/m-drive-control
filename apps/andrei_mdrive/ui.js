'use strict';
// Full-width RPM strip and round temperature instruments with M-inspired accents.
// Original vector drawing; no OEM bitmap assets or fonts bundled.
const W=1600,H=520;
const MAPS=require('./maps');
const ICONS=require('./icons');
const C={bg:'#050609',surface:'#131519',edge:'#34383f',text:'#f4f5f7',dim:'#9da5b0',blue:'#81c4ff',navy:'#16588e',red:'#ed172d'};
function text(cv,s,x,y,size,color,align,font){cv.text(String(s),x,y,size,color||C.text,{font:font||'label',align:align||'left',literal:true});}
// Controls are segmented groups: a dark pill-shaped track, and a red pill behind the selected option that
// slides to the new option (a spring, about a third of a second) and fades in or out when the state is known or not.
const TILE_H=64,PAD=5,R=TILE_H/2;
const lastPill={};
function segment(cv,G,key,x,y,w,n,sel,pending){
 const ow=(w-PAD*2)/n,at=i=>x+PAD+i*ow;
 cv.roundRect(x,y,w,TILE_H,R,'#101216');
 // Thin dividers between options the pill is not on.
 for(let i=1;i<n;i++)if(sel!==i&&sel!==i-1)cv.fillRect(at(i),y+14,1,TILE_H-28,'#2a2e34');
 // A requested option still waiting for the DME: a dim pill outline.
 if(Number.isInteger(pending)&&pending!==sel)cv.strokeRoundRect(at(pending)+1,y+PAD+1,ow-2,TILE_H-PAD*2-2,R-PAD-1,1.5,'#a59a7e');
 // First known state: the pill appears where it belongs (fading in) instead of sliding from the left.
 if(Number.isInteger(sel)){if(!Number.isInteger(lastPill[key]))G.smooth('pill-x-'+key,null);lastPill[key]=sel;}
 const target=Number.isInteger(lastPill[key])?at(lastPill[key]):x+PAD;
 const px=G.smooth('pill-x-'+key,target,18),alpha=Math.max(0,Math.min(1,G.smooth('pill-a-'+key,Number.isInteger(sel)?1:0,18)));
 if(alpha>0.01){
  const hex=a=>Math.round(255*a*alpha).toString(16).padStart(2,'0');
  cv.roundRect(px-3,y+PAD-3,ow+6,TILE_H-PAD*2+6,R-PAD+3,'#ed172d'+hex(0.18));
  cv.roundRect(px,y+PAD,ow,TILE_H-PAD*2,R-PAD,'#d8142a'+hex(1));
 }
 return {ow,at,on:i=>alpha>0.5&&Math.abs(px-at(i))<ow/2};
}
function option(cv,seg,i,y,label,run,key,disabled,size){
 const x=seg.at(i);size=size||27;
 text(cv,label,x+seg.ow/2,y+32+size*0.37,size,disabled?C.dim:C.text,'center','bold');
 if(cv.own&&!disabled)cv.target(x,y,seg.ow,TILE_H,run,key,R);
}
// The top widget's left part: what the selected map holds. "MHD MAP 1" small, the power large ("650" and a small "HP"),
// then the burble level as three rising bars and its name in the level's colour (red max, orange medium, blue low,
// grey OEM). A map still being sent shows dimmed until the DME accepts it; no map known shows dashes.
const BURBLE_COLOR={max:C.red,medium:'#ff8f1f',low:C.blue,oem:C.dim};
const tw=(cv,str,size,font)=>cv.textWidth?cv.textWidth(String(str),size,{font,literal:true}):String(str).length*size*0.55;
// Two blocks side by side under the "MHD MAP n" line: a gear and the power, then fire and the burble level (icons.js).
// Their positions are fixed (the widest power and level), so the RPM bar beside them never moves. Returns the right edge.
function mapPanel(cv,G,slot,x,top,pending){
 const m=MAPS.map(slot);
 [C.blue,C.navy,C.red].forEach((c,i)=>cv.quad([[x+8+i*9,top+20],[x+14+i*9,top+20],[x+8+i*9,top+36],[x+2+i*9,top+36]],c));
 const head=m?'MHD MAP '+m.slot:'MHD MAP';
 text(cv,head,x+40,top+35,17,C.dim,'left','bold');
 if(pending)text(cv,'SENDING',x+40+tw(cv,head,17,'bold')+12,top+35,14,C.blue,'left','bold');
 const IS=54,hx=x+IS+12,hpW=tw(cv,'650',60,'num')+8+tw(cv,'HP',22,'bold');
 const bx=hx+hpW+34,lx=bx+IS+10,labW=Math.max(tw(cv,'MEDIUM',24,'bold'),36+tw(cv,'BURBLES',14,'bold'));
 ICONS.icon(cv,G,'gear',x,top+73,IS);
 ICONS.icon(cv,G,'fire',bx,top+73,IS,!m||m.burbles==='oem'?0.3:0);   // faded for OEM burbles
 if(!m){text(cv,'--',hx,top+124,60,C.dim,'left','num');text(cv,'SELECT',lx,top+108,20,C.dim,'left','bold');text(cv,'A MAP BELOW',lx,top+130,14,C.dim,'left','bold');return lx+labW;}
 const color=pending?C.dim:BURBLE_COLOR[m.burbles],lit=MAPS.LEVEL[m.burbles];
 text(cv,m.hp,hx-2,top+124,60,pending?C.dim:C.text,'left','num');
 text(cv,'HP',hx+tw(cv,m.hp,60,'num')+8,top+124,22,C.dim,'left','bold');
 text(cv,MAPS.BURBLES[m.burbles].replace(/ burbles$/i,'').toUpperCase(),lx,top+108,24,color,'left','bold');
 for(let k=0;k<3;k++){const hgt=6+k*4;cv.roundRect(lx+k*8,top+130-hgt,5,hgt,2,k<lit?color:'#373c43');}
 text(cv,'BURBLES',lx+34,top+130,14,C.dim,'left','bold');
 return lx+labW;
}
const TEMP_SPECS=[
 {key:'oil',label:'ENGINE OIL',min:40,max:160,color:C.red},
 {key:'coolant',label:'WATER TEMP',min:40,max:140,color:C.blue},
 {key:'gearbox',label:'GEARBOX OIL',min:40,max:160,color:C.red},
 {key:'intake',label:'INTAKE AIR',min:-20,max:120,color:C.blue},
 {key:'boost',label:'TURBO PRESSURE',min:0,max:3,color:C.blue,unit:'bar'}
];
// Round gauges (ring radius 76 at k = 1, larger where the screen has the room): the value, scale ends and name large
// for reading at a glance. Their height from the ring's top to the name's baseline is GAUGE_H * k.
const GAUGE_H=196;
function tempGauge(cv,G,s,value,cx,cy,units,k){
 k=k||1;const K=n=>n*k;
 const pressure=s.unit==='bar',f=!pressure&&units==='f',convert=n=>f?n*1.8+32:n;
 const point=(angle,r)=>[cx+Math.sin(angle*Math.PI/180)*r,cy-Math.cos(angle*Math.PI/180)*r];
 cv.arc(cx,cy,K(75),K(76),0,360,C.edge);
 cv.arc(cx,cy,K(66),K(72),-135,135,C.edge);
 for(let i=0;i<=8;i++){const a=-135+i*270/8,p=point(a,K(64)),q=point(a,K(i%2?59:55));cv.line(p[0],p[1],q[0],q[1],1,C.dim);}
 const valid=Number.isFinite(value),v=G.smooth('temp-'+s.key,valid?value:null);
 if(valid){const amount=Math.max(0,Math.min(1,(v-s.min)/(s.max-s.min))),angle=-135+270*amount;
  if(amount>0)cv.arc(cx,cy,K(66),K(72),-135,angle,s.color);
  const p=point(angle,K(65)),q=point(angle,K(53));cv.line(p[0],p[1],q[0],q[1],3,C.text);
 }
 text(cv,valid?(pressure?value.toFixed(2):Math.round(convert(value))):'--',cx,cy+K(15),K(50),C.text,'center','num');
 text(cv,pressure?'bar':f?'°F':'°C',cx,cy+K(37),K(17),C.dim,'center');
 text(cv,Math.round(convert(s.min)),cx-K(48),cy+K(92),K(17),C.dim,'center');
 text(cv,Math.round(convert(s.max)),cx+K(48),cy+K(92),K(17),C.dim,'center');
 text(cv,s.label,cx,cy+K(118),K(19),C.text,'center','bold');
}
// The RPM bar in the style of a head-up display: a slim line across the full width with a slanted tick rising from it
// every 1,000 rpm and the even thousands in large numbers below. The rpm itself is a solid slanted block from 0 to the
// current rpm, as tall as the ticks, with a white slanted needle just past its end. A yellow then red band on the line
// marks the red line: the DME's variable limit when a verified profile supplies it (rpm_limits.js), else the S58's
// standard (yellow from 6,700, red from 7,200 rpm). The block is red (iDrive 8 skin) or white (iDrive 7 skin), yellow and
// then red where it reaches into the band; 150 rpm before the red line it flashes red and white as a shift light. The
// line, ticks and numbers are a cached layer; the band is drawn per frame.
const hex2=(c)=>{c=c.replace('#','');return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16));};
const mixc=(a,b,t)=>{const A=hex2(a),B=hex2(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('');};
const ZONE={blue:'#81c4ff',white:'#f1f3f6',yellow:'#ffc21a',red:'#ff2a3a'};
function tachometer(cv,G,v,L,R){
 const max=v.redline,valid=Number.isFinite(v.data.rpm);
 const ly=134,lh=8,tickH=34,tickDx=16;                 // line top and thickness; tick rise and lean
 const lean=tickDx/tickH;                               // x per px of height, for everything slanted
 const top=ly-tickH,bottom=ly+lh;
 const x0=L+4,x1=R-lh*lean,X=r=>x0+(x1-x0)*Math.max(0,Math.min(1,r/max));
 // A slanted piece from x a to b (bottom edge) between rows y0 and y1.
 const piece=(c,a,b,y0,y1,col)=>{if(b>a)c.quad([[a+(bottom-y0)*lean,y0],[b+(bottom-y0)*lean,y0],[b+(bottom-y1)*lean,y1],[a+(bottom-y1)*lean,y1]],col);};
 const lx=Math.floor(L-24);
 cv.blit(G.layer('mdrive-rpm-hud2-'+max+'-'+Math.round(L)+'-'+Math.round(R),Math.ceil(R-lx+24),196,c=>{
  const o=x=>x-lx;
  piece(c,o(x0),o(x1),ly,bottom,'#2a2e35');
  for(let r=0;r<=max;r+=1000){const xx=o(X(r));
   c.line(xx+lh*lean,ly,xx+lh*lean+tickDx,top,3,'#565c66');
   if(r%2000===0)text(c,r/1000,xx+2,bottom+38,30,C.text,'center','num');
  }
 }),lx,0);
 // The shift band on the line: yellow from the pre-warning, red from the rev limit to the end. The DME's own variable
 // limit when a verified profile supplies it (v.limits.source 'dme'), else the S58's standard red line (6,700 / 7,200 rpm).
 const lim=v.limits||{warn:Math.min(max,6700),limit:Math.min(max,7200),source:'standard'},yb=X(lim.warn),rb=X(Math.min(max,lim.limit));
 piece(cv,yb,rb,ly,bottom,'#a07a10');piece(cv,rb,x1,ly,bottom,'#9a1824');
 const rpm=G.smooth('race-rpm-strip',valid?v.data.rpm:null,22);
 if(valid&&Number.isFinite(rpm)&&rpm>0){
  const base=v.skin==='id7'?ZONE.white:ZONE.red,shift=rpm>=lim.limit-150,blink=shift&&Math.floor(Date.now()/90)%2===0;
  const e=X(rpm),col=x=>blink?'#ffffff':shift?ZONE.red:x>=rb?ZONE.red:x>=yb?ZONE.yellow:base;
  const parts=[[x0,Math.min(e,yb)],[yb,Math.min(e,rb)],[rb,e]].filter(p=>p[1]>p[0]);
  // A soft glow round the block, then the block in its zones' colours with a brighter top.
  parts.forEach(([a,b])=>piece(cv,a-3,b+3,top-4,bottom+4,col(a)+'30'));
  parts.forEach(([a,b])=>{const c0=col(a);piece(cv,a,b,top,bottom,c0);piece(cv,a,b,top,top+5,mixc(c0,'#ffffff',0.45));piece(cv,a,b,bottom-4,bottom,mixc(c0,'#000000',0.25));});
  // The needle: a white slanted line just past the block's end.
  const nx=e+5;cv.line(nx,bottom,nx+(bottom-top)*lean,top,3.5,'#ffffff');
 }
 const value=valid?Math.round(G.hold('rpm',v.data.rpm,100)/10)*10:'--';
 const vw=cv.textWidth?cv.textWidth(String(value),46,{font:'num',literal:true}):String(value).length*24;
 text(cv,value,L,84,46,C.text,'left','num');
 text(cv,'RPM',L+vw+10,83,18,C.dim,'left','bold');
 // Where the band comes from, small under the right end of the header.
 text(cv,lim.source==='dme'?'REV LIMIT FROM DME':lim.source==='waiting'?'REV LIMIT: WAITING FOR DME':'RED LINE '+lim.limit.toLocaleString('en-US')+' RPM · S58',R,94,13,lim.source==='dme'?C.text:C.dim,'right','bold');
}
// Status popup, top right: shown when the status changes, gone after 3 s or when its close button is pressed.
const ACK={sending:'Sending to DME...',accepted:'DME accepted',unconfirmed:'Not confirmed',demo:'Demo - not sent',disabled:'Enable MHD+ in Settings first',unavailable:'DME unavailable'};
const TOAST_MS=3000;
const toast={msg:null,color:C.dim,at:0,closed:true,lastNote:undefined,lastAck:undefined};
function status(v,now){
 const ackKey=v.mapAck?v.mapAck.slot+':'+v.mapAck.status:null,note=v.note||null;
 let msg=null,color=C.dim;
 if(ackKey!==toast.lastAck&&v.mapAck){
  const a=v.mapAck.status;msg='Map '+v.mapAck.slot+' · '+MAPS.describe(v.mapAck.slot)+' — '+ACK[a];
  color=a==='accepted'||a==='sending'?C.blue:a==='unconfirmed'||a==='unavailable'||a==='disabled'?C.red:C.dim;
 }else if(note!==toast.lastNote&&note){msg=note;color=/^Not confirmed|unavailable|needs|Enable/.test(note)?C.red:/Sending|Accepted|Simulating/.test(note)?C.blue:C.dim;}
 toast.lastAck=ackKey;toast.lastNote=note;
 if(msg){toast.msg=msg;toast.color=color;toast.at=now;toast.closed=false;}
}
// Bigger than the page's text: 28 px white on a solid M red panel.
const TOAST_H=96,TOAST_R=22,TOAST_FONT=28;
// edge: the content area's right edge (the screen's on a wide screen); the popup keeps the same gap to it and to the top.
const TOAST_GAP=24,PAGE_TOP=38;
function drawToast(cv,G,edge){
 const now=Date.now(),open=!toast.closed&&toast.msg&&now-toast.at<TOAST_MS;
 const h=TOAST_H,r=TOAST_R;
 const tw=cv.textWidth?cv.textWidth(toast.msg||'',TOAST_FONT,{font:'bold',literal:true}):(toast.msg||'').length*15;
 const w=Math.min(1400,Math.round(tw)+(cv.own?170:84)),x=edge-TOAST_GAP-w;
 // Drops in from above the top of the page to the top right corner, as far from the top as from the right, and goes back up.
 // (each time it opens it starts above the page, also the first time and after a pause in frames)
 if(open&&!toast.shown){G.smooth('toast-y',null);G.smooth('toast-y',-h-30);}
 toast.shown=!!open;
 const to=open?PAGE_TOP+TOAST_GAP:-h-30,y=G.smooth('toast-y',to,15);
 if(y<=-h-24)return;
 cv.roundRect(x-4,y+2,w+8,h+8,r+3,'#00000088');
 cv.roundRect(x,y,w,h,r,C.red);
 cv.roundRect(x+18,y+22,7,h-44,3.5,'#ffffff');
 text(cv,toast.msg,x+44,y+h/2+10,TOAST_FONT,C.text,'left','bold');
 if(cv.own){
  const cx=x+w-50,cy=y+h/2;
  cv.circle(cx,cy,30,'#00000033');
  cv.line(cx-10,cy-10,cx+10,cy+10,3.5,C.text);cv.line(cx-10,cy+10,cx+10,cy-10,3.5,C.text);
  if(open)cv.target(cx-44,y,88,h,()=>{toast.closed=true;},'toastClose',40);
 }
}
// The rev limit signal finder (setting): the head unit's catalog fields that may carry the DME's rev limit, over the
// gauges, so a photo of the screen identifies the signal.
function drawFinder(cv,f,L,R,top,bottom){
 cv.roundRect(L,top,R-L,bottom-top,14,'#0e1014f2');cv.strokeRoundRect(L,top,R-L,bottom-top,14,1,'#3a3f47');
 text(cv,f.title||'REV LIMIT SIGNAL FINDER',L+24,top+34,20,C.red,'left','bold');
 text(cv,f.hint||'Fields in the head unit\'s catalog that may carry the rev limit. Send a photo of this screen. Turn off in Settings.',L+24,top+58,15,C.dim,'left');
 if(f.error)text(cv,f.error,L+24,top+92,17,C.text,'left','bold');
 const cols=2,colW=(R-L-48)/cols,rows=Math.max(1,Math.floor((bottom-top-90)/19));
 f.lines.slice(0,rows*cols).forEach((l,i)=>text(cv,l.length>90?l.slice(0,88)+'…':l,L+24+Math.floor(i/rows)*colW,top+88+(i%rows)*19,14,C.text,'left'));
}
// A group's heading; after a restart, 'LAST SET' says the pill is what M Drive last set (MHD has no read-back).
function heading(cv,s,x,y,source){
 const w=text(cv,s,x,y,18,C.dim,'left','bold');
 if(source!=='remembered')return;
 const tw=cv.textWidth?cv.textWidth(s,18,{font:'bold',literal:true}):s.length*10;
 text(cv,'· LAST SET',x+tw+10,y,15,'#ff8f1f','left','bold');
}
function draw(cv,G,t,v,act){
 // Left and right edges of the content: the whole screen's width where the kit says it is wider than the page
 // (cv.span, full-screen layout), else the page's 1600 px.
 const sp=cv.span&&cv.span.x1-cv.span.x0>=1500?cv.span:null;
 const L=sp?Math.round(sp.x0+34):30,R=sp?Math.round(sp.x1-34):1570,TW=R-L;
 cv.clear(C.bg);
 if(sp)cv.fillRect(sp.x0,38,sp.x1-sp.x0,G.pageBottom(cv)-30,C.bg);
 G.frame(cv,t,['M Drive'],0,[]);
 // The top widget: the selected map on the left, a hairline, the RPM bar on the right (on the page, no card).
 const slots=MAPS.MAPS.map(m=>m.slot),idx=n=>{const i=slots.indexOf(n);return i<0?null:i;};
 // The map pill follows a verified live read-back when there is one, else the map the DME accepted.
 const mapSel=Number.isInteger(v.mapStatus.active)?v.mapStatus.active:v.state.map;
 const mapPending=v.mapAck&&v.mapAck.status==='sending'?v.mapAck.slot:null;
 const WT=46,WB=194,PADX=4;
 const split=Math.round(mapPanel(cv,G,Number.isInteger(mapPending)?mapPending:mapSel,L+PADX,WT,Number.isInteger(mapPending))+36);
 cv.fillRect(split,WT+22,1,WB-WT-44,'#2f343b');
 // only when something is off: demo, or no vehicle link (the red line label sits under it)
 if(v.demo||!v.connected)text(cv,v.demo?'DEMO - VEHICLE COMMANDS OFF':'VEHICLE LINK UNAVAILABLE',R-PADX,WT+32,14,v.demo?C.blue:'#ff8f1f','right','bold');
 tachometer(cv,G,v,split+40,R);
 // Controls sit on the bottom of the screen (14 px clear); the gauges are centred in the room between them and the bar.
 const bottom=G.pageBottom(cv)-14,y=bottom-TILE_H,hy=y-10;
 // Gauges fill the band between the RPM scale (184) and the control headings: as large as it allows (up to 1.5x, and
 // no wider than a fifth of the width each), centred in it.
 const top=206,band=hy-50-top,k=Math.max(0.9,Math.min(1.5,band/GAUGE_H,TW/5/180));
 const cy=Math.round(top+76*k+(band-GAUGE_H*k)/2);
 if(v.finder)drawFinder(cv,v.finder,L,R,204,hy-30);
 else TEMP_SPECS.forEach((s,i)=>tempGauge(cv,G,s,v.data[s.key],L+TW*(i+0.5)/5,cy,v.units,k));
 // Three groups across the full width: maps 46 %, exhaust flaps 25 %, max cooling the rest.
 const gap=44,room=TW-2*gap,mw=Math.round(room*0.46),fw=Math.round(room*0.25),cw=room-mw-fw;
 const mx=L,fx=mx+mw+gap,kx=fx+fw+gap;
 heading(cv,'MHD MAP',mx,hy,v.source&&v.source.map);
 const maps=segment(cv,G,'map',mx,y,mw,4,idx(mapSel),idx(mapPending));
 // The pills say only the slot number; the widget at the top says what the selected map holds.
 MAPS.MAPS.forEach((m,i)=>option(cv,maps,i,y,String(m.slot),()=>act('map',m.slot),'map'+m.slot,v.busy,32));
 heading(cv,'EXHAUST FLAPS',fx,hy,v.source&&v.source.flap);
 const FLAPS=['OEM','OPEN','CLOSED'],fi=FLAPS.indexOf(v.state.flap);
 const flaps=segment(cv,G,'flap',fx,y,fw,3,fi<0?null:fi);
 FLAPS.forEach((m,i)=>option(cv,flaps,i,y,m==='OPEN'?'Open':m==='CLOSED'?'Closed':'OEM',()=>act('flap',m),'flap'+m,v.busy));
 text(cv,'MAX COOLING',kx,hy,18,C.dim,'left','bold');
 const cool=segment(cv,G,'cool',kx,y,cw,2,v.state.cooling===true?0:v.state.cooling===false?1:null);
 option(cv,cool,0,y,'On',()=>act('cooling',true),'coolOn',v.busy);
 option(cv,cool,1,y,'Off',()=>act('cooling',false),'coolOff',v.busy);
 // Status: a popup over the top left.
 status(Object.assign({},v,{note:cv.own?v.note:['Maps','Exhaust flaps','Max cooling'][v.page]+' - use the bottom buttons'}),Date.now());
 drawToast(cv,G,sp?sp.x1:W);
 return cv;
}
module.exports={draw,W,H,TEMP_SPECS,toast};
