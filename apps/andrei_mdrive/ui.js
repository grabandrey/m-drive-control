'use strict';
// Full-width RPM strip and round temperature instruments with M-inspired accents.
// Original vector drawing; no OEM bitmap assets or fonts bundled.
const W=1600,H=520;
const MAPS=require('./maps');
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
// What the selected map holds, on the MHD MAP heading line: power, then the burble level as three bars and
// its name (red for max, blue for low, grey for OEM). A map still being sent shows dimmed until it is accepted.
const BURBLE_COLOR={max:C.red,low:C.blue,oem:C.dim};
function mapInfo(cv,slot,right,y,pending){
 const m=MAPS.map(slot);if(!m)return;
 const tw=(str,size,font)=>cv.textWidth?cv.textWidth(String(str),size,{font,literal:true}):String(str).length*size*0.55;
 const label=MAPS.BURBLES[m.burbles].toUpperCase(),color=pending?C.dim:BURBLE_COLOR[m.burbles];
 const lw=tw(label,17,'bold'),hpw=tw(m.hp,24,'num'),gap=18;
 let x=right-lw;
 text(cv,label,x,y,17,color,'left','bold');
 const lit=m.burbles==='max'?3:m.burbles==='low'?1:0;x-=28;
 for(let k=0;k<3;k++){const hgt=6+k*4;cv.fillRect(x+k*7,y-hgt,5,hgt,k<lit?color:'#373c43');}
 x-=gap;
 text(cv,'HP',x,y,17,C.dim,'right','bold');
 text(cv,m.hp,x-tw('HP',17,'bold')-5,y,24,pending?C.dim:C.text,'right','num');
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
// The RPM bar in a motorsport cluster style: a row of slanted segments, 250 rpm each, across the full width.
// Lit segments are M light blue (iDrive 8 skin) or white (iDrive 7 skin), turning orange 2,000 rpm before the
// redline and red for the last 1,000; the segment the needle is in lights partly. Each lit segment is shaded (a bright
// top edge, a deeper foot); a thin progress line under the bar carries a bright tip; at the redline the lit segments
// flash as a shift light. Unlit segments, the scale and its numbers are a cached layer.
const hex2=(c)=>{c=c.replace('#','');return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16));};
const mixc=(a,b,t)=>{const A=hex2(a),B=hex2(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('');};
const ZONE={blue:'#81c4ff',white:'#eef1f5',orange:'#ff8f1f',red:'#ed172d'};
function tachometer(cv,G,v,L,R){
 const y=100,h=34,slant=11,gap=4,max=v.redline,step=250,n=Math.round(max/step),valid=Number.isFinite(v.data.rpm);
 const sw=(R-L-slant)/n,X=r=>L+(R-L-slant)*Math.max(0,Math.min(1,r/max));
 // A segment's parallelogram from x a to b (bottom edge), rows y0..y1 of the bar.
 const seg=(c,a,b,y0,y1,col)=>{const o=yy=>slant*(1-(yy-y)/h);if(b>a)c.quad([[a+o(y0),y0],[b+o(y0),y0],[b+o(y1),y1],[a+o(y1),y1]],col);};
 const zoneOf=i=>{const r=i*step;return r>=max-1000?'red':r>=max-2000?'orange':null;};
 // (the layer starts at the bar's left edge, which is left of 0 on a screen wider than the page)
 const lx=Math.floor(L-24);
 cv.blit(G.layer('mdrive-rpm-seg-'+max+'-'+Math.round(L)+'-'+Math.round(R),Math.ceil(R-lx+24),180,c=>{
  const S=(a,b,y0,y1,col)=>seg(c,a-lx,b-lx,y0,y1,col);
  for(let i=0;i<n;i++){const a=L+i*sw,b=a+sw-gap,z=zoneOf(i);
   S(a,b,y,y+h,z==='red'?'#2a0b10':z==='orange'?'#2a1a0b':'#181b20');
   S(a,b,y,y+2,z==='red'?'#4a1520':z==='orange'?'#4a3015':'#2b3038');
  }
  // The scale: a hairline with a mark and number every 1,000 rpm, in the zone's colour.
  c.line(L-lx,y+h+8,R-slant-lx,y+h+8,1,'#2c3138');
  for(let r=0;r<=max;r+=1000){const xx=X(r)-lx,z=r>=max-1000?C.red:r>=max-2000?ZONE.orange:C.text;
   c.line(xx,y+h+8,xx,y+h+15,2,z===C.text?C.dim:z);
   text(c,r/1000,xx,y+h+40,22,z,r===0?'left':r===max?'right':'center','num');
  }
 }),lx,0);
 const rpm=G.smooth('race-rpm-strip',valid?v.data.rpm:null,22);
 if(valid&&Number.isFinite(rpm)&&rpm>0){
  const base=v.skin==='id7'?ZONE.white:ZONE.blue,shift=rpm>=max-150,blink=shift&&Math.floor(Date.now()/90)%2===0;
  const full=Math.min(n,Math.floor(rpm/step)),part=(rpm-full*step)/step;
  for(let i=0;i<=full&&i<n;i++){
   const a=L+i*sw,w=(sw-gap)*(i<full?1:part);if(w<=0.5)continue;
   const z=zoneOf(i),col=blink?'#ffffff':shift?C.red:z?ZONE[z]:base;
   seg(cv,a,a+w,y,y+h,col);
   seg(cv,a,a+w,y,y+5,mixc(col,'#ffffff',0.55));
   seg(cv,a,a+w,y+h-7,y+h,mixc(col,'#000000',0.35));
  }
  // Progress line under the bar with a bright tip.
  const e=X(rpm),tip=shift?C.red:rpm>=max-1000?C.red:rpm>=max-2000?ZONE.orange:base;
  // (in the zones' colours: the base colour, orange, red)
  const o=X(max-2000),r7=X(max-1000);
  cv.fillRect(L,y+h+6,Math.max(0,Math.min(e,o)-L),3,shift?C.red:base);
  if(e>o)cv.fillRect(o,y+h+6,Math.min(e,r7)-o,3,shift?C.red:ZONE.orange);
  if(e>r7)cv.fillRect(r7,y+h+6,e-r7,3,C.red);
  cv.fillRect(Math.max(L,e-3),y+h+3,4,9,'#ffffff');
 }
 const value=valid?Math.round(G.hold('rpm',v.data.rpm,100)/10)*10:'--',mid=(L+R)/2;
 text(cv,value,mid+5,81,46,C.text,'right','num');
 text(cv,'RPM',mid+19,80,18,C.dim);
}
// Status popup, top left: shown when the status changes, gone after 10 s or when its close button is pressed.
const ACK={sending:'Sending to DME...',accepted:'DME accepted',unconfirmed:'Not confirmed',demo:'Demo - not sent',disabled:'Enable MHD+ in Settings first',unavailable:'DME unavailable'};
const TOAST_MS=10000;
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
function drawToast(cv,G,L){
 const now=Date.now(),open=!toast.closed&&toast.msg&&now-toast.at<TOAST_MS;
 const tw=cv.textWidth?cv.textWidth(toast.msg||'',19,{font:'bold',literal:true}):(toast.msg||'').length*10;
 const w=Math.min(1100,Math.round(tw)+(cv.own?110:60)),h=56,y=44;
 // Slides in from the left edge and back out.
 const x=G.smooth('toast-x',open?L-6:L-w-80,16);
 if(x<=L-w-70)return;
 cv.roundRect(x-2,y-2,w+4,h+4,14,'#000000aa');
 cv.roundRect(x,y,w,h,12,'#1b1e24');
 cv.strokeRoundRect(x,y,w,h,12,1,'#3a3f47');
 cv.roundRect(x+12,y+14,5,h-28,2.5,toast.color);
 text(cv,toast.msg,x+30,y+35,19,C.text,'left','bold');
 if(cv.own){
  const cx=x+w-30,cy=y+h/2;
  cv.circle(cx,cy,18,'#2b2f36');
  cv.line(cx-6,cy-6,cx+6,cy+6,2.5,C.text);cv.line(cx-6,cy+6,cx+6,cy-6,2.5,C.text);
  if(open)cv.target(cx-26,y,52,h,()=>{toast.closed=true;},'toastClose',26);
 }
}
function draw(cv,G,t,v,act){
 // Left and right edges of the content: the whole screen's width where the kit says it is wider than the page
 // (cv.span, full-screen layout), else the page's 1600 px.
 const sp=cv.span&&cv.span.x1-cv.span.x0>=1500?cv.span:null;
 const L=sp?Math.round(sp.x0+34):30,R=sp?Math.round(sp.x1-34):1570,TW=R-L;
 cv.clear(C.bg);
 if(sp)cv.fillRect(sp.x0,38,sp.x1-sp.x0,G.pageBottom(cv)-30,C.bg);
 G.frame(cv,t,['M Drive'],0,[]);
 [C.blue,C.navy,C.red].forEach((c,i)=>cv.quad([[L+2+i*12,56],[L+10+i*12,56],[L+2+i*12,80],[L-6+i*12,80]],c));
 text(cv,'M Drive',L+48,77,25,C.text,'left','bold');
 text(cv,v.demo?'DEMO - VEHICLE COMMANDS OFF':v.connected?'MHD+ controls':'Vehicle link unavailable',R,77,17,v.demo?C.blue:C.dim,'right');
 tachometer(cv,G,v,L,R);
 // Controls sit on the bottom of the screen (14 px clear); the gauges are centred in the room between them and the bar.
 const bottom=G.pageBottom(cv)-14,y=bottom-TILE_H,hy=y-10;
 // Gauges fill the band between the RPM scale (184) and the control headings: as large as it allows (up to 1.5x, and
 // no wider than a fifth of the width each), centred in it.
 const top=184,band=hy-36-top,k=Math.max(0.9,Math.min(1.5,band/GAUGE_H,TW/5/180));
 const cy=Math.round(top+76*k+(band-GAUGE_H*k)/2);
 TEMP_SPECS.forEach((s,i)=>tempGauge(cv,G,s,v.data[s.key],L+TW*(i+0.5)/5,cy,v.units,k));
 // Three groups across the full width: maps 46 %, exhaust flaps 25 %, max cooling the rest.
 const gap=44,room=TW-2*gap,mw=Math.round(room*0.46),fw=Math.round(room*0.25),cw=room-mw-fw;
 const mx=L,fx=mx+mw+gap,kx=fx+fw+gap;
 text(cv,'MHD MAP',mx,hy,18,C.dim,'left','bold');
 // The map pill follows a verified live read-back when there is one, else the map the DME accepted.
 const slots=MAPS.MAPS.map(m=>m.slot),idx=n=>{const i=slots.indexOf(n);return i<0?null:i;};
 const mapSel=Number.isInteger(v.mapStatus.active)?v.mapStatus.active:v.state.map;
 const mapPending=v.mapAck&&v.mapAck.status==='sending'?v.mapAck.slot:null;
 const maps=segment(cv,G,'map',mx,y,mw,4,idx(mapSel),idx(mapPending));
 // The pills say only the slot number; the line above says what the selected map holds.
 MAPS.MAPS.forEach((m,i)=>option(cv,maps,i,y,String(m.slot),()=>act('map',m.slot),'map'+m.slot,v.busy,32));
 if(Number.isInteger(mapPending))mapInfo(cv,mapPending,mx+mw,hy+2,true);
 else if(Number.isInteger(mapSel))mapInfo(cv,mapSel,mx+mw,hy+2,false);
 text(cv,'EXHAUST FLAPS',fx,hy,18,C.dim,'left','bold');
 const FLAPS=['OEM','OPEN','CLOSED'],fi=FLAPS.indexOf(v.state.flap);
 const flaps=segment(cv,G,'flap',fx,y,fw,3,fi<0?null:fi);
 FLAPS.forEach((m,i)=>option(cv,flaps,i,y,m==='OPEN'?'Open':m==='CLOSED'?'Closed':'OEM',()=>act('flap',m),'flap'+m,v.busy));
 text(cv,'MAX COOLING',kx,hy,18,C.dim,'left','bold');
 const cool=segment(cv,G,'cool',kx,y,cw,2,v.state.cooling===true?0:v.state.cooling===false?1:null);
 option(cv,cool,0,y,'On',()=>act('cooling',true),'coolOn',v.busy);
 option(cv,cool,1,y,'Off',()=>act('cooling',false),'coolOff',v.busy);
 // Status: a popup over the top left.
 status(Object.assign({},v,{note:cv.own?v.note:['Maps','Exhaust flaps','Max cooling'][v.page]+' - use the bottom buttons'}),Date.now());
 drawToast(cv,G,L);
 return cv;
}
module.exports={draw,W,H,TEMP_SPECS,toast};
