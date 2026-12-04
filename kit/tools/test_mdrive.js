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
 // The shift band: 3,500 rpm with cold oil, rising to 1,000 below the redline at 90 °C; unknown oil counts as warm.
 {const {bandStart}=require('../../apps/andrei_mdrive/ui');
  assert.equal(bandStart(8000,20),3500);assert.equal(bandStart(8000,40),3500);assert.equal(bandStart(8000,65),5250);
  assert.equal(bandStart(8000,90),7000);assert.equal(bandStart(8000,120),7000);assert.equal(bandStart(8000,null),7000);assert.equal(bandStart(7000,90),6000);}
 console.log('PASS: warm-up shift band, confirmed state kept in flight, map table (power and burbles per slot), disabled/demo isolation, every command encoding, RPM guard, rejection, timeout, concurrent presses, reset during request, disconnect');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
