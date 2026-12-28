'use strict';
const assert=require('node:assert/strict'),{Match}=require('../royale-core.js');
const make=()=>{const m=new Match({bots:23,seed:42,world:{blocks:[],grid:new Map(),props:[],propGrid:new Map(),size:1024}});m.start(null,[],'squads');m.loot=[];m.actors.forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800,cooldown:1000}));Object.assign(m.player,{x:507,z:507});Object.assign(m.actors[1],{x:507,z:525});return m};
{
 const m=make(),a=m.actors[1],enemy=m.actors[4];assert.equal(m.issueOrder('bad'),false);assert.equal(m.issueOrder('follow'),true);assert.equal(m.botOrder(enemy),null);m.botThink(a,.02);assert.ok(Math.hypot(a.routeGoal.x-m.player.x,a.routeGoal.z-m.player.z)<5);assert.equal(a.platformRoute,null);
 m.teamPing={type:'place',x:540,y:0,z:540,expires:12};m.issueOrder('follow');assert.ok(Math.hypot(m.orderAnchor().x-m.player.x,m.orderAnchor().z-m.player.z)<1,'New order replaces old place ping');m.issueOrder('defend');const point={...m.squadOrder.point};m.player.x=600;m.player.z=600;m.botThink(a,.02);assert.ok(Math.hypot(a.routeGoal.x-point.x,a.routeGoal.z-point.z)<5,'Defends saved point, not moving player');m.zone.x=600;m.zone.z=600;m.zone.r=20;assert.ok(Math.hypot(m.orderAnchor().x-600,m.orderAnchor().z-600)<20,'Zone overrides unsafe order location');
 m.phase='pause';assert.equal(m.issueOrder('collect'),false);m.phase='play';m.player.alive=false;assert.equal(m.issueOrder('follow'),false);m.reset();assert.equal(m.squadOrder.issued,false);assert.equal(m.getPing(),null);
}
{
 const m=make(),a=m.actors[1];m.player.z=518;a.hp=20;m.addLoot('health',{x:507,z:540});m.issueOrder('follow');assert.equal(m.findBotLoot(a),null);m.issueOrder('collect');assert.equal(m.findBotLoot(a),m.loot[0]);
 for(let i=0;i<300&&!m.loot[0].taken;i++)m.update(.02,{});assert.ok(m.loot[0].taken,'Collect command pursues nearby supplies');assert.equal(a.hp,70);
}
{
 const m=make(),a=m.actors[1];a.z=513;a.hp=50;a.shield=0;m.issueOrder('build');assert.ok(m.botBuildForOrder(a),'Build works without a real opponent and when injured');assert.equal(m.builds.length,2);assert.equal(a.wood,10);assert.equal(m.botBuildForOrder(a),false,'Once per bot per order');
 const keep=m.squadOrder;m.damage(a,1000,m.actors[4]);m.time+=10;m.updateRespawns();assert.equal(m.squadOrder,keep,'Order persists through respawn');
}
{
 const m=make(),a=m.player;m.addLoot('chest',{x:507,z:508});const e=m.loot[0];assert.ok(m.pickup());assert.equal(e.taken,true);assert.equal(m.loot.length,5);const gun=m.loot.find(e=>e.type==='weapon');assert.ok(gun.rarity>=1&&gun.rarity<=3);assert.equal(m.openChest(e),false);assert.equal(m.loot.length,5);
 const n=make(),bot=n.actors[1];bot.z=513;n.addLoot('chest',{x:507,z:514});assert.ok(n.botPickup(bot,n.loot[0]));assert.equal(n.loot.length,5);n.addLoot('chest',{x:507,z:514});n.builds.push({id:9,type:'wall',x:507,z:513.5,y:0,w:4,d:.18,h:3,hp:200});assert.equal(n.openChest(n.loot.at(-1),bot),false,'Chest cannot open through a wall');
}
{
 const m=make(),a=m.actors[1],e=m.actors[4];a.z=513;Object.assign(e,{x:507,z:530,y:0});m.actors[5].x=505;m.actors[5].z=529;
 assert.ok(m.markTarget({x:507,y:1.45,z:507},{x:0,y:0,z:1}));assert.equal(m.getPing().type,'place','First ray meets ally and marks a place');
 a.x=505;m.markTarget({x:507,y:1.45,z:507},{x:0,y:0,z:1});assert.equal(m.getPing().actorId,4);a.think=0;m.botThink(a,.02);assert.equal(a.target,e,'Allies prioritize marked enemy');
 e.alive=false;assert.equal(m.getPing(),null);m.markTarget({x:507,y:2,z:507},{x:1,y:-.2,z:0});assert.equal(m.getPing().type,'place');m.time+=12;assert.equal(m.getPing(),null);assert.equal(m.markTarget({x:0,y:0,z:0},{x:0,y:0,z:0}),false);
 m.mode='solo';assert.equal(m.issueOrder('follow'),false);
}
console.log('OK: follow/defend/collect/build commands, safe zone/respawn/reset, marker targeting/expiry/prioritization, player/bot chest rewards and duplicate/wall protection');
