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
// Smaller rings (radius 62) with the value, scale and name kept large for reading at a glance.
function tempGauge(cv,G,s,value,cx,cy,units){
 const pressure=s.unit==='bar',f=!pressure&&units==='f',convert=n=>f?n*1.8+32:n;
 const point=(angle,r)=>[cx+Math.sin(angle*Math.PI/180)*r,cy-Math.cos(angle*Math.PI/180)*r];
 cv.arc(cx,cy,61,62,0,360,C.edge);
 cv.arc(cx,cy,52,57,-135,135,C.edge);
 for(let i=0;i<=8;i++){const a=-135+i*270/8,p=point(a,50),q=point(a,i%2?46:43);cv.line(p[0],p[1],q[0],q[1],1,C.dim);}
 const valid=Number.isFinite(value),v=G.smooth('temp-'+s.key,valid?value:null);
 if(valid){const amount=Math.max(0,Math.min(1,(v-s.min)/(s.max-s.min))),angle=-135+270*amount;
  if(amount>0)cv.arc(cx,cy,52,57,-135,angle,s.color);
  const p=point(angle,51),q=point(angle,41);cv.line(p[0],p[1],q[0],q[1],3,C.text);
 }
 text(cv,valid?(pressure?value.toFixed(2):Math.round(convert(value))):'--',cx,cy+12,40,C.text,'center','num');
 text(cv,pressure?'bar':f?'°F':'°C',cx,cy+30,15,C.dim,'center');
 text(cv,Math.round(convert(s.min)),cx-40,cy+76,15,C.dim,'center');
 text(cv,Math.round(convert(s.max)),cx+40,cy+76,15,C.dim,'center');
 text(cv,s.label,cx+0,cy+98,18,C.text,'center','bold');
}
// The RPM bar as a rounded glass tube: a capsule with round ends, shaded like a cylinder (light on top, deep
// underneath, a thin rim of reflected light along the bottom), a round-ended fill inside it, a glass gloss with a
// specular streak, light spilling ahead of the fill, and a soft shadow and coloured reflection on the floor below.
const hex2=(c)=>{c=c.replace('#','');return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16));};
const mixc=(a,b,t,alpha)=>{const A=hex2(a),B=hex2(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')+(alpha==null?'':Math.round(alpha*255).toString(16).padStart(2,'0'));};
const ramp=(stops,t)=>{let k=0;while(k<stops.length-2&&t>stops[k+1][0])k++;
 const A=stops[k],B=stops[k+1],u=Math.max(0,Math.min(1,(t-A[0])/((B[0]-A[0])||1)));
 const al=A[2]==null&&B[2]==null?null:(A[2]==null?1:A[2])+((B[2]==null?1:B[2])-(A[2]==null?1:A[2]))*u;
 return mixc(A[1],B[1],u,al);};
const solid=stops=>stops.every(s=>s[2]==null);
const TACH={x:30,y:108,h:40};
// A capsule a..b, rows top..top+hh, shaded top to bottom with stops, in 2 px rows (solid rows overlap 1 px so no
// seams show; translucent rows do not, or they would add up into stripes). split: [x, stops] shades the part right of x
// with other stops (the redline zone).
function capsule(c,a,b,top,hh,stops,split){
 if(b-a<1)return;
 const r=Math.min(hh/2,(b-a)/2),ry=hh/2,cy=top+ry,ov=solid(stops)?1:0;
 const ext=yy=>{const d=Math.max(-1,Math.min(1,(yy-cy)/ry)),k=Math.sqrt(1-d*d)*r;return [a+r-k,b-r+k];};
 for(let r0=Math.round(top);r0<Math.round(top+hh);r0+=2){
  const r1=Math.min(r0+2+ov,top+hh),e0=ext(r0),e1=ext(r1),t=(r0+1-top)/hh;
  const seg=(l0,l1,q0,q1,col)=>{if(q0-l0>0.2||q1-l1>0.2)c.quad([[l0,r0],[q0,r0],[q1,r1],[l1,r1]],col);};
  if(split&&split[0]<b){const sx=split[0];
   seg(e0[0],e1[0],Math.min(e0[1],sx),Math.min(e1[1],sx),ramp(stops,t));
   seg(Math.max(e0[0],sx),Math.max(e1[0],sx),e0[1],e1[1],ramp(split[1],t));
  }else seg(e0[0],e1[0],e0[1],e1[1],ramp(stops,t));
 }
}
const FILL={
 blue:[[0,'#5f9fd8'],[0.1,'#dff0ff'],[0.28,'#b3dbff'],[0.6,'#5ba5ea'],[0.86,'#1d5591'],[1,'#3e7fbd']],
 white:[[0,'#a3a9b2'],[0.1,'#ffffff'],[0.3,'#eef0f3'],[0.62,'#c3c8cf'],[0.86,'#6c727b'],[1,'#9aa0a8']],
 red:[[0,'#b0101f'],[0.1,'#ffc6cb'],[0.28,'#ff6b78'],[0.6,'#e2152a'],[0.86,'#7d0915'],[1,'#b3283a']]
};
function tachometer(cv,G,v){
 const {x,y,h}=TACH,w=W-60,max=v.redline,valid=Number.isFinite(v.data.rpm);
 const fraction=n=>Math.max(0,Math.min(1,n/max)),X=n=>x+w*fraction(n);
 const end=X(max),warn=X(max-1000);
 cv.blit(G.layer('motorsport-rpm-tube-'+max,W,192,c=>{
  // Soft shadow on the floor below the tube.
  for(let i=0;i<6;i++)capsule(c,x+10+i*2,end-10-i*2,y+h+1+i,2,[[0,'#000000',0.5*(1-i/6)],[1,'#000000',0.5*(1-i/6)]]);
  // The tube's rim: a bevelled outer ring lit on top, a dark inner lip.
  capsule(c,x-5,end+5,y-5,h+10,[[0,'#4b525d'],[0.25,'#23272e'],[0.75,'#121418'],[1,'#30353d']]);
  capsule(c,x-2,end+2,y-2,h+4,[[0,'#020203'],[1,'#0b0c0e']]);
  // The empty inside: darkest under the top (the rim's shadow), lifting towards the bottom; the redline zone tinted.
  capsule(c,x,end,y,h,[[0,'#040506'],[0.35,'#121519'],[0.85,'#23272e'],[1,'#2c3139']],[warn,[[0,'#100306'],[0.35,'#2e0a11'],[0.85,'#4c121d'],[1,'#5a1824']]]);
  // Scale.
  c.line(x,y+h+10,end,y+h+10,1,C.edge);
  for(let n=0;n<=max;n+=250){const major=n%1000===0,xx=X(n);
   c.line(xx,y+h+10,xx,y+h+(major?19:14),major?2:1,n>=max-1000?C.red:C.dim);
   if(major)text(c,n/1000,xx,188,20,n>=max-1000?C.red:C.text,n===0?'left':n===max?'right':'center','bold');
  }
 }),0,0);
 const rpm=G.smooth('race-rpm-strip',valid?v.data.rpm:null,22);
 if(valid&&Number.isFinite(rpm)&&rpm>0){
  const e=X(rpm),lit=v.skin==='id7'?FILL.white:FILL.blue,glow=v.skin==='id7'?'#ffffff':C.blue,red=e>warn,edge=red?C.red:glow;
  // Coloured light the fill throws on the floor.
  for(let i=0;i<4;i++){const al=Math.round(50*(1-i/4)).toString(16).padStart(2,'0'),stop=Math.max(x+14,e-14);
   cv.fillRect(x+14,y+h+5+i,Math.max(0,Math.min(stop,warn)-x-14),1,glow+al);
   if(stop>warn)cv.fillRect(warn,y+h+5+i,stop-warn,1,C.red+al);}
  // Light spilling into the empty glass just ahead of the fill.
  for(let i=0;i<5;i++)capsule(cv,e-h/2+i*4,e+6+i*4,y+3,h-6,[[0,edge,0.16*(1-i/5)],[1,edge,0.16*(1-i/5)]]);
  // The fill: inset 3 px inside the tube, round at both ends, red past the redline minus 1,000 rpm.
  capsule(cv,x+3,Math.max(x+3+8,e-3),y+3,h-6,lit,red?[warn,FILL.red]:null);
 }
 // Glass over the tube: a broad gloss over the upper half, a sharp specular streak, a faint rim of light underneath.
 cv.blit(G.layer('motorsport-rpm-tube-gloss-'+max,W,192,c=>{
  capsule(c,x+4,end-4,y+2,h*0.5,[[0,'#ffffff',0.32],[0.35,'#ffffff',0.14],[1,'#ffffff',0]]);
  capsule(c,x+22,end-22,y+5,4,[[0,'#ffffff',0.55],[1,'#ffffff',0.25]]);
  capsule(c,x+40,end-40,y+h-6,2,[[0,'#ffffff',0.12],[1,'#ffffff',0.12]]);
 }),0,0);
 const value=valid?Math.round(G.hold('rpm',v.data.rpm,100)/10)*10:'--';
 text(cv,value,805,81,46,C.text,'right','num');
 text(cv,'RPM',819,80,18,C.dim);
 text(cv,'× 1000',x+w,94,14,C.dim,'right');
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
function drawToast(cv,G){
 const now=Date.now(),open=!toast.closed&&toast.msg&&now-toast.at<TOAST_MS;
 const tw=cv.textWidth?cv.textWidth(toast.msg||'',19,{font:'bold',literal:true}):(toast.msg||'').length*10;
 const w=Math.min(1100,Math.round(tw)+(cv.own?110:60)),h=56,y=44;
 // Slides in from the left edge and back out.
 const x=G.smooth('toast-x',open?24:-w-40,16);
 if(x<=-w-30)return;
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
 cv.clear(C.bg);G.frame(cv,t,['M Drive'],0,[]);
 [C.blue,C.navy,C.red].forEach((c,i)=>cv.quad([[32+i*12,56],[40+i*12,56],[32+i*12,80],[24+i*12,80]],c));
 text(cv,'M Drive',78,77,25,C.text,'left','bold');
 text(cv,v.demo?'DEMO - VEHICLE COMMANDS OFF':v.connected?'MHD+ controls':'Vehicle link unavailable',1570,77,17,v.demo?C.blue:C.dim,'right');
 tachometer(cv,G,v);
 // Any room below the 520 px page is shared out: a little above the gauges, more above the controls.
 const extra=Math.max(0,cv.extra||0),down=Math.min(24,extra/3);
 TEMP_SPECS.forEach((s,i)=>tempGauge(cv,G,s,v.data[s.key],[180,490,800,1110,1420][i],246+down,v.units));
 const controlsDown=down+Math.min(36,Math.max(0,extra-down)/2);
 // Section headings at 372, 64 px tiles at 382-446: about 65 px clear of the page's bottom.
 const y=382+controlsDown,hy=372+controlsDown;
 text(cv,'MHD MAP',30,hy,18,C.dim,'left','bold');
 // The map pill follows a verified live read-back when there is one, else the map the DME accepted.
 const slots=MAPS.MAPS.map(m=>m.slot),idx=n=>{const i=slots.indexOf(n);return i<0?null:i;};
 const mapSel=Number.isInteger(v.mapStatus.active)?v.mapStatus.active:v.state.map;
 const mapPending=v.mapAck&&v.mapAck.status==='sending'?v.mapAck.slot:null;
 const maps=segment(cv,G,'map',30,y,716,4,idx(mapSel),idx(mapPending));
 // The pills say only the slot number; the line above says what the selected map holds.
 MAPS.MAPS.forEach((m,i)=>option(cv,maps,i,y,String(m.slot),()=>act('map',m.slot),'map'+m.slot,v.busy,32));
 if(Number.isInteger(mapPending))mapInfo(cv,mapPending,746,hy+2,true);
 else if(Number.isInteger(mapSel))mapInfo(cv,mapSel,746,hy+2,false);
 text(cv,'EXHAUST FLAPS',790,hy,18,C.dim,'left','bold');
 const FLAPS=['OEM','OPEN','CLOSED'],fi=FLAPS.indexOf(v.state.flap);
 const flaps=segment(cv,G,'flap',790,y,364,3,fi<0?null:fi);
 FLAPS.forEach((m,i)=>option(cv,flaps,i,y,m==='OPEN'?'Open':m==='CLOSED'?'Closed':'OEM',()=>act('flap',m),'flap'+m,v.busy));
 text(cv,'MAX COOLING',1180,hy,18,C.dim,'left','bold');
 const cool=segment(cv,G,'cool',1180,y,390,2,v.state.cooling===true?0:v.state.cooling===false?1:null);
 option(cv,cool,0,y,'On',()=>act('cooling',true),'coolOn',v.busy);
 option(cv,cool,1,y,'Off',()=>act('cooling',false),'coolOff',v.busy);
 // Status: a popup over the top left instead of a line under the controls.
 status(Object.assign({},v,{note:cv.own?v.note:['Maps','Exhaust flaps','Max cooling'][v.page]+' - use the bottom buttons'}),Date.now());
 drawToast(cv,G);
 return cv;
}
module.exports={draw,W,H,TEMP_SPECS,toast};
