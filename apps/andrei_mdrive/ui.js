'use strict';
// Full-width RPM strip and round temperature instruments with M-inspired accents.
// Original vector drawing; no OEM bitmap assets or fonts bundled.
const W=1600,H=520;
const MAPS=require('./maps');
const C={bg:'#050609',surface:'#131519',edge:'#34383f',text:'#f4f5f7',dim:'#9da5b0',blue:'#81c4ff',navy:'#16588e',red:'#ed172d'};
function text(cv,s,x,y,size,color,align,font){cv.text(String(s),x,y,size,color||C.text,{font:font||'label',align:align||'left',literal:true});}
// Controls are segmented groups: a dark pill-shaped track, and a red pill behind the selected option that
// slides to the new option (a spring, about a third of a second) and fades in or out when the state is known or not.
const TILE_H=50,PAD=4,R=TILE_H/2;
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
function option(cv,seg,i,y,label,run,key,disabled){
 const x=seg.at(i);
 text(cv,label,x+seg.ow/2,y+33,22,disabled?C.dim:C.text,'center','bold');
 if(cv.own&&!disabled)cv.target(x,y,seg.ow,TILE_H,run,key,R);
}
// A map option: slot number, power, and burble level (red for max, blue for low, grey for OEM; white on the pill).
const BURBLE_COLOR={max:C.red,low:C.blue,oem:C.dim};
function mapOption(cv,seg,i,y,m,run,disabled){
 const x=seg.at(i),w=seg.ow,onPill=seg.on(i);
 const tw=(str,size,font)=>cv.textWidth?cv.textWidth(String(str),size,{font,literal:true}):String(str).length*size*0.55;
 const mid=x+w/2,label=MAPS.BURBLES[m.burbles].toUpperCase();
 text(cv,m.slot,x+16,y+21,14,onPill?C.text:C.dim,'left','bold');
 const hpW=tw(m.hp,25,'num')+5+tw('HP',15,'bold'),hx=mid-hpW/2;
 text(cv,m.hp,hx,y+24,25,disabled?C.dim:C.text,'left','num');
 text(cv,'HP',hx+hpW,y+24,15,onPill?C.text:C.dim,'right','bold');
 const lit=m.burbles==='max'?3:m.burbles==='low'?1:0,color=onPill?C.text:BURBLE_COLOR[m.burbles];
 const bw=tw(label,13,'bold'),bx=mid-(bw+22)/2;
 for(let k=0;k<3;k++){const hgt=4+k*2;cv.fillRect(bx+k*6,y+41-hgt,4,hgt,k<lit?color:onPill?'#ffffff55':'#373c43');}
 text(cv,label,bx+22,y+41,13,disabled?C.dim:color,'left','bold');
 if(cv.own&&!disabled)cv.target(x,y,w,TILE_H,run,'map'+m.slot,R);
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
function tachometer(cv,G,v){
 const x=30,w=W-60,y=108,h=40,max=v.redline,valid=Number.isFinite(v.data.rpm);
 const fraction=n=>Math.max(0,Math.min(1,n/max)),X=n=>x+(w-18)*fraction(n);
 const strip=(c,a,b,color)=>{if(b>a)c.quad([[a+18,y],[b+18,y],[b,y+h],[a,y+h]],color);};
 cv.blit(G.layer('motorsport-rpm-strip-v2-'+max,W,192,c=>{
  strip(c,x,X(max),'#25292f');
  strip(c,X(max-1000),X(max),'#591823');
  c.line(x,y+h+5,X(max),y+h+5,1,C.edge);
  for(let n=0;n<=max;n+=250){const major=n%1000===0,xx=X(n);
   c.line(xx,y+h+5,xx,y+h+(major?14:9),major?2:1,n>=max-1000?C.red:C.dim);
   if(major)text(c,n/1000,xx,181,20,n>=max-1000?C.red:C.text,n===0?'left':n===max?'right':'center','bold');
  }
 }),0,0);
 const rpm=G.smooth('race-rpm-strip',valid?v.data.rpm:null,22);
 if(valid&&Number.isFinite(rpm)&&rpm>0){
  const end=X(rpm),warn=X(max-1000);
  strip(cv,x,Math.min(end,warn),v.skin==='id7'?C.text:C.blue);
  if(end>warn)strip(cv,warn,end,C.red);
  cv.line(end+18,y,end,y+h,3,C.text);
 }
 const value=valid?Math.round(G.hold('rpm',v.data.rpm,100)/10)*10:'--';
 text(cv,value,805,81,46,C.text,'right','num');
 text(cv,'RPM',819,80,18,C.dim);
 text(cv,'× 1000',x+w,98,14,C.dim,'right');
}
function draw(cv,G,t,v,act){
 cv.clear(C.bg);G.frame(cv,t,['M Drive'],0,[]);
 [C.blue,C.navy,C.red].forEach((c,i)=>cv.quad([[32+i*12,56],[40+i*12,56],[32+i*12,80],[24+i*12,80]],c));
 text(cv,'M Drive',78,77,25,C.text,'left','bold');
 text(cv,v.demo?'DEMO - VEHICLE COMMANDS OFF':v.connected?'MHD+ controls':'Vehicle link unavailable',1570,77,17,v.demo?C.blue:C.dim,'right');
 tachometer(cv,G,v);
 // Any room below the 520 px page is shared out: a little above the gauges, more above the controls.
 const extra=Math.max(0,cv.extra||0),down=Math.min(24,extra/3);
 TEMP_SPECS.forEach((s,i)=>tempGauge(cv,G,s,v.data[s.key],[180,490,800,1110,1420][i],252+down,v.units));
 const controlsDown=down+Math.min(36,Math.max(0,extra-down)/2);
 // Section headings at 380, tiles 390-440: about 70 px clear of the page's bottom.
 const y=390+controlsDown;
 text(cv,'MHD MAP',30,380+controlsDown,18,C.dim,'left','bold');
 const ack=v.mapAck,ackLabels={sending:'Sending to DME...',accepted:'DME accepted',unconfirmed:'Not confirmed',demo:'Demo - not sent',disabled:'Enable MHD+',unavailable:'DME unavailable'};
 const mapLabel=ack?'Map '+ack.slot+' · '+ackLabels[ack.status]:v.mapStatus.label;
 const mapColor=ack?(ack.status==='accepted'||ack.status==='sending'?C.blue:ack.status==='unconfirmed'||ack.status==='unavailable'?C.red:C.dim):C.dim;
 text(cv,mapLabel,742,380+controlsDown,16,mapColor,'right');
 const slots=MAPS.MAPS.map(m=>m.slot),idx=n=>{const i=slots.indexOf(n);return i<0?null:i;};
 const maps=segment(cv,G,'map',30,y,716,4,idx(v.mapStatus.active),idx(v.mapStatus.requested));
 MAPS.MAPS.forEach((m,i)=>mapOption(cv,maps,i,y,m,()=>act('map',m.slot),v.busy));
 text(cv,'EXHAUST FLAPS',790,380+controlsDown,18,C.dim,'left','bold');
 const FLAPS=['OEM','OPEN','CLOSED'],fi=FLAPS.indexOf(v.state.flap);
 const flaps=segment(cv,G,'flap',790,y,364,3,fi<0?null:fi);
 FLAPS.forEach((m,i)=>option(cv,flaps,i,y,m==='OPEN'?'Open':m==='CLOSED'?'Closed':'OEM',()=>act('flap',m),'flap'+m,v.busy));
 text(cv,'MAX COOLING',1180,380+controlsDown,18,C.dim,'left','bold');
 const cool=segment(cv,G,'cool',1180,y,390,2,v.state.cooling===true?0:v.state.cooling===false?1:null);
 option(cv,cool,0,y,'On',()=>act('cooling',true),'coolOn',v.busy);
 option(cv,cool,1,y,'Off',()=>act('cooling',false),'coolOff',v.busy);
 const note=cv.own?v.note:['Maps','Exhaust flaps','Max cooling'][v.page]+' - use the bottom buttons';
 text(cv,note,30,y+TILE_H+30,16,v.busy?C.blue:C.dim);
 return cv;
}
module.exports={draw,W,H,TEMP_SPECS};
