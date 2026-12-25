'use strict';
const assert=require('node:assert/strict'),{Match}=require('../royale-core.js');
const make=()=>{const m=new Match({bots:23,seed:42,world:{blocks:[],grid:new Map(),props:[],propGrid:new Map(),size:1024}});m.start(null,[],'squads');m.actors.forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800}));Object.assign(m.player,{x:507,z:507});Object.assign(m.actors[1],{x:507,z:513,y:0});m.loot=[];return m};
for(const [sx,sz]of [[0,1],[0,-1],[1,0],[-1,0]]){
 const m=make(),a=m.actors[1],e=m.actors[4];Object.assign(e,{x:a.x+sx*20,z:a.z+sz*20});a.wood=30;assert.ok(m.botBuildPlatform(a,e));assert.equal(a.wood,10);assert.equal(m.builds.length,2);assert.equal(m.builds[0].type,'ramp');assert.equal(m.builds[1].type,'floor');assert.equal(m.builds[1].y,3);assert.equal(m.botBuildPlatform(a,e),false);
 for(let i=0;i<200&&a.platformRoute;i++){m.time+=.02;m.botFollowPlatform(a,.02)}assert.ok(a.y>2.9,'Bot climbs to floor in direction '+sx+','+sz);assert.ok(Math.hypot(a.x-m.builds[1].x,a.z-m.builds[1].z)<.25);assert.equal(a.platformRoute,null);
}
{
 const m=make(),a=m.actors[1],e=m.actors[4];Object.assign(e,{x:507,z:533});a.wood=19;assert.equal(m.botBuildPlatform(a,e),false);a.wood=30;
 Object.assign(m.actors[2],{x:507,z:516.2});assert.equal(m.botBuildPlatform(a,e),false);assert.equal(m.builds.length,0);assert.equal(a.wood,30);m.actors[2].x=800;
 m.builds.push({id:99,type:'wall',x:507,z:516,y:0,w:4,d:.18,h:3,hp:200});assert.equal(m.botBuildPlatform(a,e),false);m.builds=[];
 a.y=3;assert.equal(m.botBuildPlatform(a,e),false);a.y=0;m.phase='pause';assert.equal(m.botBuildPlatform(a,e),false);m.phase='play';assert.ok(m.botBuildPlatform(a,e));m.builds[0].hp=0;assert.equal(m.botFollowPlatform(a,.02),false);assert.equal(a.platformRoute,null);
}
{
 const m=make(),a=m.actors[1],e=m.actors[4];Object.assign(e,{x:507,z:533});a.think=0;m.botThink(a,.02);assert.equal(m.builds.length,2,'AI triggers building in combat');m.zone.r=1;m.botThink(a,.02);assert.equal(a.platformRoute,null,'Storm escape cancels climb');
 const n=make();n.mode='solo';assert.equal(n.botBuildPlatform(n.actors[1],n.actors[4]),false);
}
console.log('OK: ramp + supported floor, wood cost, AI triggers, actual climbing all four orientations, collisions, cooldown, death/solo/pause/storm and destruction');
