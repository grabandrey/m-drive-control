'use strict';
// What each MHD map slot holds on this car. The app only switches slots; it does not flash or change these maps.
const MAPS=[
 {slot:1,hp:650,burbles:'medium'},
 {slot:2,hp:650,burbles:'low'},
 {slot:3,hp:550,burbles:'oem'},
 {slot:4,hp:460,burbles:'oem'}
];
const BURBLES={max:'Max burbles',medium:'Medium burbles',low:'Low burbles',oem:'OEM burbles'};
// How many of the three burble bars light for each level.
const LEVEL={max:3,medium:2,low:1,oem:0};
const map=slot=>MAPS.find(m=>m.slot===slot)||null;
// Short form for the native bottom buttons and the status line: "650 HP · Max burbles".
const describe=slot=>{const m=map(slot);return m?m.hp+' HP · '+BURBLES[m.burbles]:'Map '+slot;};
const button=slot=>{const m=map(slot);return m?m.hp+' HP '+({oem:'OEM',max:'Max',medium:'Med',low:'Low'})[m.burbles]:'Map '+slot;};
module.exports={MAPS,BURBLES,LEVEL,map,describe,button};
