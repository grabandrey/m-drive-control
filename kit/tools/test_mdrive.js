'use strict';
const assert=require('assert');
const {Control}=require('../../apps/andrei_mdrive/control');
async function main(){
 let enabled=false,demo=false,rpm=null,calls=[];
 const c=new Control({enabled:()=>enabled,demo:()=>demo,rpm:()=>rpm});
 c.link={available:true,sendToDme:async(sid,data)=>{calls.push([sid,data]);return {ok:true,sid:0x6f,data};}};
 assert.equal(await c.send('map',1),false); assert.equal(calls.length,0);
 enabled=true;
 for(let n=1;n<=4;n++){assert.equal(await c.send('map',n),true);assert.deepEqual(calls.pop(),[0x2f,[1,n-1]]);}
 for(const [n,m] of ['OEM','OPEN','CLOSED'].entries()){await c.send('flap',m);assert.deepEqual(calls.pop(),[0x2f,[2,n]]);}
 assert.equal(await c.send('cooling',true),false);assert.equal(calls.length,0);
 rpm=500;assert.equal(await c.send('cooling',true),false);
 rpm=501;assert.equal(await c.send('cooling',true),true);assert.deepEqual(calls.pop(),[0x2f,[3,1]]);
 rpm=null;assert.equal(await c.send('cooling',false),true);assert.deepEqual(calls.pop(),[0x2f,[3,0]]);
 await assert.rejects(()=>c.send('map',5),/Invalid/);
 c.link.sendToDme=async()=>({ok:true,sid:0x6f,data:[1,3]});
 assert.equal(await c.send('map',1),false);assert.equal(c.state.map,null);
 c.link.sendToDme=async()=>({ok:false,reason:'request rejected'});
 assert.equal(await c.send('flap','OPEN'),false);assert.equal(c.state.flap,null);
 c.link.sendToDme=async()=>{throw Error('timeout');};
 assert.equal(await c.send('map',2),false);assert.equal(c.busy,false);
 demo=true;assert.equal(await c.send('map',3),true);assert.equal(c.state.map,3);
 assert.match(c.note,/Demo/);c.reset();assert.equal(c.state.map,null);demo=false;
 let finish; c.link.sendToDme=()=>new Promise(r=>{finish=r;});
 const pending=c.send('map',1);assert.equal(c.busy,true);
 assert.equal(await c.send('map',2),false);c.reset();finish({ok:true,sid:0x6f,data:[1,0]});
 assert.equal(await pending,false);assert.equal(c.state.map,null);
 c.link.available=false;assert.equal(await c.send('map',1),false);
 const MAPS=require('../../apps/andrei_mdrive/maps');
 assert.deepEqual(MAPS.MAPS.map(m=>[m.slot,m.hp,m.burbles]),[[1,650,'medium'],[2,650,'low'],[3,550,'oem'],[4,460,'oem']]);
 assert.deepEqual([1,2,3,4].map(MAPS.button),['650 HP Med','650 HP Low','550 HP OEM','460 HP OEM']);
 assert.equal(MAPS.describe(3),'550 HP · OEM burbles');
 // The confirmed state stays while a command is in flight, and moves only on the DME's answer.
 {let fin;const c2=new Control({enabled:()=>true,demo:()=>false,rpm:()=>1000});c2.link={available:true,sendToDme:()=>new Promise(r=>{fin=r;})};
  let p=c2.send('map',2);fin({ok:true,sid:0x6f,data:[1,1]});await p;assert.equal(c2.state.map,2);
  p=c2.send('map',4);assert.equal(c2.state.map,2);fin({ok:true,sid:0x6f,data:[1,3]});await p;assert.equal(c2.state.map,4);
  p=c2.send('map',1);assert.equal(c2.state.map,4);fin({ok:false,reason:'x'});await p;assert.equal(c2.state.map,null);}
 // The rev limits: the S58 standard (yellow 6,700, red 7,200 rpm, never above the scale), the DME's
 // values from a verified profile while fresh, and the catalog finder.
 {const {RpmLimits,standard,search}=require('../../apps/andrei_mdrive/rpm_limits');
  assert.deepEqual(standard(8000),{warn:6700,limit:7200});assert.deepEqual(standard(7000),{warn:6700,limit:7000});
  let handler=null;const ctx={spec:{config:{rpmLimits:{verified:true,iface:'x.Y',field:'statusLimits',limitPath:'a.limit',factor:10}}},
   log:{warn(){}},signals:{watch:async(i,inst,f)=>{handler=f.statusLimits;return {};}}};
  const r=new RpmLimits(ctx);assert.equal(r.limits(8000,false).source,'standard');
  await r.start();assert.equal(r.limits(8000,false).source,'waiting');
  handler({a:{limit:520}});let l=r.limits(8000,false);assert.deepEqual(l,{warn:4700,limit:5200,source:'dme'});
  assert.equal(r.limits(8000,true).source,'waiting');                    // demo: never the car's
  assert.equal(r.limits(8000,false,Date.now()+6000).source,'waiting');   // stale
  handler({a:{limit:20}});assert.equal(r.limits(8000,false,Date.now()).limit,5200);   // implausible values ignored
  const unverified=new RpmLimits({spec:{config:{rpmLimits:{verified:false,iface:'a',field:'b',limitPath:'c'}}},signals:{watch:()=>{throw Error('no');}}});
  await unverified.start();assert.equal(unverified.limits(8000,false).source,'standard');
  const db={interfaces:{'de.bmw.A':{fields:{statusEngineSpeed2:{dataRef:'S'},statusShiftLight:{dataRef:'u8'},statusDoors:{dataRef:'D'}}}},
   datatypes:{S:{type:'struct',members:[{name:'actualValueRPMEngineCrankshaft',dataRef:'u16'},{name:'rpmEngineLimitWarmUp',dataRef:'u16'}]},D:{type:'struct',members:[{name:'open',dataRef:'u8'}]}}};
  assert.deepEqual(search(db,40),['de.bmw.A  statusEngineSpeed2.rpmEngineLimitWarmUp','de.bmw.A  statusShiftLight']);
  const fs=require('fs'),os=require('os'),f=require('path').join(os.tmpdir(),'mdrive-catalog-test.json');fs.writeFileSync(f,JSON.stringify(db));
  assert.equal(new RpmLimits({spec:{}},f).find().lines.length,2);
  assert.match(new RpmLimits({spec:{}},'/nonexistent/catalog.json').find().error,/not readable/);}
 // What the DME last confirmed is kept over a restart (map and flaps; not max cooling), shown as 'remembered', never in
 // demo or with the controls off, and forgotten when a command fails. The read-back probe only reads.
 {const {StatusStore}=require('../../apps/andrei_mdrive/status_store');const fs=require('fs'),os=require('os');
  const dir=fs.mkdtempSync(require('path').join(os.tmpdir(),'mdrive-state-'));
  let fin;const mk=(o)=>{const c=new Control(Object.assign({enabled:()=>true,demo:()=>false,rpm:()=>1000,store:new StatusStore(dir)},o||{}));c.link={available:true,sendToDme:()=>new Promise(r=>{fin=r;})};return c;};
  let c3=mk();assert.equal(c3.state.map,null);
  let p=c3.send('map',3);fin({ok:true,sid:0x6f,data:[1,2]});await p;
  p=c3.send('flap','CLOSED');fin({ok:true,sid:0x6f,data:[2,2]});await p;
  p=c3.send('cooling',true);fin({ok:true,sid:0x6f,data:[3,1]});await p;
  assert.equal(c3.source.map,'dme');
  c3=mk();assert.deepEqual(c3.state,{map:3,flap:'CLOSED',cooling:null});assert.equal(c3.source.map,'remembered');
  c3.reset();assert.equal(c3.state.map,3);assert.match(c3.note,/last set/);
  assert.equal(mk({demo:()=>true}).state.map,null);assert.equal(mk({enabled:()=>false}).state.map,null);
  p=c3.send('map',1);assert.equal(c3.state.map,3);fin({ok:false,reason:'timeout'});await p;
  assert.equal(mk().state.map,null);assert.equal(mk().state.flap,'CLOSED');
  fs.writeFileSync(require('path').join(dir,'mhd-state.json'),'{"map":{"value":9,"at":1},"flap":"x"}');assert.deepEqual(mk().state,{map:null,flap:null,cooling:null});
  const {Readback}=require('../../apps/andrei_mdrive/readback');const calls=[];
  const rb=new Readback(()=>({available:true,readDid:async(d)=>{calls.push(d.join(','));return d[0]===0x64?{ok:true,data:[0,100]}:{ok:false,reason:'request out of range'};}}),null,()=>false);
  await rb.poll();assert.deepEqual(calls,['100,253','98,253','74,101']);
  const vw=rb.view();assert.match(vw.lines[0],/64FD  ASG_EL_AGK .*00 64/);assert.match(vw.lines[1],/no: request out of range/);
  const busy=new Readback(()=>({available:true,readDid:async()=>{throw Error('sent');}}),null,()=>true);await busy.poll();
 }
 // The widget's icons (Fluent Emoji 3D): one rectangle per device pixel, none for transparent pixels, faded on request.
 {const I=require('../../apps/andrei_mdrive/icons');const record=require('../runtime/record');const {Canvas}=require('../runtime/canvas');
  const px=I.scaled('fire',54);assert.equal(px.length,54*54*4);assert.equal(px[3],0);assert.ok(px[(40*54+27)*4+3]>200);
  for(const sc of [1,1.5]){const r=new record.Recorder(55,55,{textScale:sc});const n=I.draw(r,'gear',54,sc);assert.ok(n>500&&n<Math.round(54*sc)**2);
   const f=new Float32Array(r.u.buffer,0,r.n);assert.ok(Math.abs(f[4]-1/sc)<1e-6);}            // first rect one device pixel tall
  const c=new Canvas(55,55);I.draw(c,'gear',54,1);const d=new Canvas(55,55);I.draw(d,'gear',54,1,0.3);
  let a1=0,a2=0;for(let i=3;i<c.d.length;i+=4){a1+=c.d[i];a2+=d.d[i];}assert.ok(a2<a1*0.5&&a2>0);}
 console.log('PASS: widget icons, MHD state kept over restarts, read-back probe, rev limits (S58 standard, DME profile, staleness, demo, finder), confirmed state kept in flight, map table (power and burbles per slot), disabled/demo isolation, every command encoding, RPM guard, rejection, timeout, concurrent presses, reset during request, disconnect');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
