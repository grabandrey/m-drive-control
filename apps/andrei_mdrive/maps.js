'use strict';
// What each MHD map slot holds on this car. The app only switches slots; it does not flash or change these maps.
const MAPS=[
 {slot:1,hp:650,burbles:'max'},
 {slot:2,hp:650,burbles:'low'},
 {slot:3,hp:550,burbles:'oem'},
 {slot:4,hp:460,burbles:'oem'}
];
const BURBLES={max:'Max burbles',low:'Low burbles',oem:'OEM burbles'};
const map=slot=>MAPS.find(m=>m.slot===slot)||null;
// Short form for the native bottom buttons and the status line: "650 HP · Max burbles".
const describe=slot=>{const m=map(slot);return m?m.hp+' HP · '+BURBLES[m.burbles]:'Map '+slot;};
const button=slot=>{const m=map(slot);return m?m.hp+' HP '+(m.burbles==='oem'?'OEM':m.burbles==='max'?'Max':'Low'):'Map '+slot;};
module.exports={MAPS,BURBLES,map,describe,button};
