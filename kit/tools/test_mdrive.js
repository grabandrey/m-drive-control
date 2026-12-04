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
 // The rev limits: the estimate from the oil (3,500 rpm cold, rising to 1,000 below the redline at 90 °C), the DME's
 // values from a verified profile while fresh, and the catalog finder.
 {const {RpmLimits,estimate,search}=require('../../apps/andrei_mdrive/rpm_limits');
  assert.deepEqual(estimate(8000,20),{warn:3500,limit:4000});assert.deepEqual(estimate(8000,65),{warn:5250,limit:5750});
  assert.deepEqual(estimate(8000,90),{warn:7000,limit:7500});assert.deepEqual(estimate(8000,null),{warn:7000,limit:7500});
  let handler=null;const ctx={spec:{config:{rpmLimits:{verified:true,iface:'x.Y',field:'statusLimits',limitPath:'a.limit',factor:10}}},
   log:{warn(){}},signals:{watch:async(i,inst,f)=>{handler=f.statusLimits;return {};}}};
  const r=new RpmLimits(ctx);assert.equal(r.limits(8000,90,false).source,'estimate');
  await r.start();assert.equal(r.limits(8000,90,false).source,'waiting');
  handler({a:{limit:520}});let l=r.limits(8000,30,false);assert.deepEqual(l,{warn:4700,limit:5200,source:'dme'});
  assert.equal(r.limits(8000,30,true).source,'waiting');                    // demo: never the car's
  assert.equal(r.limits(8000,30,false,Date.now()+6000).source,'waiting');   // stale
  handler({a:{limit:20}});assert.equal(r.limits(8000,30,false,Date.now()).limit,5200);   // implausible values ignored
  const unverified=new RpmLimits({spec:{config:{rpmLimits:{verified:false,iface:'a',field:'b',limitPath:'c'}}},signals:{watch:()=>{throw Error('no');}}});
  await unverified.start();assert.equal(unverified.limits(8000,90,false).source,'estimate');
  const db={interfaces:{'de.bmw.A':{fields:{statusEngineSpeed2:{dataRef:'S'},statusShiftLight:{dataRef:'u8'},statusDoors:{dataRef:'D'}}}},
   datatypes:{S:{type:'struct',members:[{name:'actualValueRPMEngineCrankshaft',dataRef:'u16'},{name:'rpmEngineLimitWarmUp',dataRef:'u16'}]},D:{type:'struct',members:[{name:'open',dataRef:'u8'}]}}};
  assert.deepEqual(search(db,40),['de.bmw.A  statusEngineSpeed2.rpmEngineLimitWarmUp','de.bmw.A  statusShiftLight']);
  const fs=require('fs'),os=require('os'),f=require('path').join(os.tmpdir(),'mdrive-catalog-test.json');fs.writeFileSync(f,JSON.stringify(db));
  assert.equal(new RpmLimits({spec:{}},f).find().lines.length,2);
  assert.match(new RpmLimits({spec:{}},'/nonexistent/catalog.json').find().error,/not readable/);}
 console.log('PASS: rev limits (estimate, DME profile, staleness, demo, finder), confirmed state kept in flight, map table (power and burbles per slot), disabled/demo isolation, every command encoding, RPM guard, rejection, timeout, concurrent presses, reset during request, disconnect');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
