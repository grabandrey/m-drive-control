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
// The RPM bar as a solid glass block in oblique 3D: a front face shaded like a rounded surface, a top face
// receding up and to the right, a lit end cap where the fill stops, a glass gloss, and a shadow on the floor.
const hex2=(c)=>{c=c.replace('#','');return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16));};
const mixc=(a,b,t,alpha)=>{const A=hex2(a),B=hex2(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')+(alpha==null?'':Math.round(alpha*255).toString(16).padStart(2,'0'));};
const TACH={x:30,y:112,h:36,skew:14,dx:30,dy:15};
const ramp=(stops,t)=>{let k=0;while(k<stops.length-2&&t>stops[k+1][0])k++;
 const A=stops[k],B=stops[k+1],u=Math.max(0,Math.min(1,(t-A[0])/((B[0]-A[0])||1)));
 const al=A[2]==null&&B[2]==null?null:(A[2]==null?1:A[2])+((B[2]==null?1:B[2])-(A[2]==null?1:A[2]))*u;
 return mixc(A[1],B[1],u,al);};
// Translucent shading (glass) must not overlap rows: overlaps would add up into stripes.
const solid=stops=>stops.every(s=>s[2]==null);
// Front face: a horizontal slice between x a..b (at the bottom edge), rows y0..y1.
function slice(c,a,b,y0,y1,color){
 const {y,h,skew}=TACH,off=yy=>skew*(1-(yy-y)/h);
 if(b<=a)return;
 c.quad([[a+off(y0),y0],[b+off(y0),y0],[b+off(y1),y1],[a+off(y1),y1]],color);
}
function shade(c,a,b,stops,from,to){
 const {y,h}=TACH;from=from||0;to=to==null?1:to;
 // Each 2 px row overlaps the next by 1 px so no seam shows between rows.
 for(let r=Math.round(y+h*from),e=Math.round(y+h*to);r<e;r+=2)slice(c,a,b,r,Math.min(r+(solid(stops)?3:2),e),ramp(stops,(r+1-y)/h));
}
// Top face: from the front's top edge (depth 0) back to depth 1, up and to the right.
function topFace(c,a,b,stops){
 const {y,skew,dx,dy}=TACH;if(b<=a)return;
 // Whole-pixel rows (one per pixel of height), each overlapping the next, so no seams.
 const n=dy;for(let i=0;i<n;i++){const t0=i/n,t1=Math.min(1,(i+(solid(stops)?1.6:1))/n);
  c.quad([[a+skew+dx*t1,y-dy*t1],[b+skew+dx*t1,y-dy*t1],[b+skew+dx*t0,y-dy*t0],[a+skew+dx*t0,y-dy*t0]],ramp(stops,(i+0.5)/n));}
}
// Right side face at x e (bottom edge), shaded top to bottom.
function sideFace(c,e,stops){
 const {y,h,skew,dx,dy}=TACH,n=12;
 for(let i=0;i<n;i++){const t0=i/n,t1=Math.min(1,(i+1.5)/n),fx=t=>e+skew*(1-t);
  c.quad([[fx(t0),y+h*t0],[fx(t0)+dx,y+h*t0-dy],[fx(t1)+dx,y+h*t1-dy],[fx(t1),y+h*t1]],ramp(stops,(t0+t1)/2));}
}
const FILL={
 blue:{front:[[0,'#e8f4ff'],[0.15,'#a9d6ff'],[0.5,'#64aef0'],[0.85,'#2668ab'],[1,'#163f6b']],top:[[0,'#cfe8ff'],[0.5,'#9ccfff'],[1,'#5ea6ea']],side:[[0,'#2f6fae'],[1,'#0d2744']]},
 white:{front:[[0,'#ffffff'],[0.15,'#f1f3f6'],[0.55,'#c9ced6'],[0.85,'#868d97'],[1,'#575d66']],top:[[0,'#f6f7f9'],[0.5,'#dfe2e7'],[1,'#b5bac2']],side:[[0,'#7d838c'],[1,'#2e3238']]},
 red:{front:[[0,'#ffc2c7'],[0.15,'#ff5a68'],[0.5,'#e5152b'],[0.85,'#9b0d1d'],[1,'#5a0710']],top:[[0,'#ffb3ba'],[0.5,'#ff7380'],[1,'#e0283c']],side:[[0,'#8f0a19'],[1,'#3a0309']]}
};
function tachometer(cv,G,v){
 const {x,y,h,skew,dx,dy}=TACH,w=W-60,max=v.redline,valid=Number.isFinite(v.data.rpm);
 const fraction=n=>Math.max(0,Math.min(1,n/max)),X=n=>x+(w-skew-dx)*fraction(n);
 cv.blit(G.layer('motorsport-rpm-block-'+max,W,192,c=>{
  const end=X(max),warn=X(max-1000);
  // Shadow cast on the floor below the block, fading downwards.
  for(let i=0;i<7;i++)c.quad([[x+6+i,y+h+i],[end+dx+2-i,y+h+i],[end+dx+2-i,y+h+i+1],[x+6+i,y+h+i+1]],'#000000'+Math.round(150*(1-i/7)).toString(16).padStart(2,'0'));
  // The empty glass block: smoky top face, recessed front (darkest under the top edge), dark end cap.
  topFace(c,x,warn,[[0,'#353b45'],[1,'#1b1e24']]);
  topFace(c,warn,end,[[0,'#4a1520'],[1,'#240a10']]);
  shade(c,x,warn,[[0,'#06070a'],[0.3,'#14171c'],[1,'#262b33']]);
  shade(c,warn,end,[[0,'#130407'],[0.3,'#330b13'],[1,'#52141f']]);
  sideFace(c,end,[[0,'#1d2026'],[1,'#08090b']]);
  // Edges catching light: the front's top edge, the top face's back edge, the bottom edge.
  c.line(x+skew,y,end+skew,y,1.5,'#7d8592');
  c.line(x+skew+dx,y-dy,end+skew+dx,y-dy,1,'#3d434d');
  c.line(x,y+h,end,y+h,1,'#4a505a');
  // Scale.
  c.line(x,y+h+9,X(max),y+h+9,1,C.edge);
  for(let n=0;n<=max;n+=250){const major=n%1000===0,xx=X(n);
   c.line(xx,y+h+9,xx,y+h+(major?18:13),major?2:1,n>=max-1000?C.red:C.dim);
   if(major)text(c,n/1000,xx,186,20,n>=max-1000?C.red:C.text,n===0?'left':n===max?'right':'center','bold');
  }
 }),0,0);
 const rpm=G.smooth('race-rpm-strip',valid?v.data.rpm:null,22);
 if(valid&&Number.isFinite(rpm)&&rpm>0){
  const end=X(rpm),warn=X(max-1000),lit=v.skin==='id7'?FILL.white:FILL.blue,glow=v.skin==='id7'?'#ffffff':C.blue;
  const a=Math.min(end,warn),red=end>warn;
  // Light the fill throws on the floor in front of it.
  for(let i=0;i<5;i++)cv.fillRect(x+4,y+h+2+i,Math.max(0,end-x-4),1,(red?C.red:glow)+Math.round(55*(1-i/5)).toString(16).padStart(2,'0'));
  topFace(cv,x,a,lit.top);shade(cv,x,a,lit.front);
  if(red){topFace(cv,warn,end,FILL.red.top);shade(cv,warn,end,FILL.red.front);}
  const f=red?FILL.red:lit,edge=red?C.red:glow;
  // Light spilling into the empty glass ahead of the fill.
  for(let i=0;i<6;i++)slice(cv,end+i*3,end+i*3+3,y+1,y+h,edge+Math.round(60*Math.pow(1-i/6,2)).toString(16).padStart(2,'0'));
  // The fill's end cap, then its edges: hot white on the front, softer where it meets the top.
  sideFace(cv,end,f.side);
  cv.line(end+skew,y,end,y+h,2.5,'#ffffff');
  cv.line(end+skew,y,end+skew+dx,y-dy,1.5,'#ffffffcc');
  cv.line(x+skew,y,end+skew,y,2,'#ffffffd0');
 }
 // Glass over the front: a broad gloss on the upper half, a sharp specular streak, a faint low reflection.
 cv.blit(G.layer('motorsport-rpm-gloss3d-'+max,W,192,c=>{
  const end=X(max);
  shade(c,x,end,[[0,'#ffffff',0.34],[0.1,'#ffffff',0.18],[0.45,'#ffffff',0.04],[0.5,'#ffffff',0]],0,0.5);
  slice(c,x+30,end-40,y+4,y+6,'#ffffff5e');
  slice(c,x+60,end-120,y+h-7,y+h-6,'#ffffff1c');
  topFace(c,x,end,[[0,'#ffffff',0.10],[1,'#ffffff',0.02]]);
 }),0,0);
 const value=valid?Math.round(G.hold('rpm',v.data.rpm,100)/10)*10:'--';
 text(cv,value,805,81,46,C.text,'right','num');
 text(cv,'RPM',819,80,18,C.dim);
 text(cv,'× 1000',x+w,92,14,C.dim,'right');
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
