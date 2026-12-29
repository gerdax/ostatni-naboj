'use strict';
const assert=require('node:assert/strict'),{Match}=require('../royale-core.js');
const make=()=>{const m=new Match({bots:23,seed:42,world:{blocks:[],grid:new Map(),props:[],propGrid:new Map(),size:1024}});m.start(null,[],'squads');m.loot=[];m.actors.slice(4).forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800}));Object.assign(m.player,{x:507,z:507});Object.assign(m.actors[1],{x:507,z:513,y:0,think:0});return m};
{
 const m=make(),a=m.actors[1];a.hp=35;a.shield=10;a.reserve=0;const get=(type,kind=0,rarity=0)=>{m.addLoot(type,a,kind,rarity);return m.loot.at(-1)};
 const h=get('health');assert.ok(m.botPickup(a,h));assert.equal(a.hp,85);assert.equal(m.botPickup(a,h),false);a.hp=100;assert.ok(m.botPickup(a,get('health')));assert.equal(a.medkits,2);assert.equal(m.botPickup(a,get('health')),false);
 assert.ok(m.botPickup(a,get('shield')));assert.equal(a.shield,60);a.shield=100;assert.equal(m.botPickup(a,get('shield')),false);
 assert.ok(m.botPickup(a,get('ammo')));assert.equal(a.reserve,90);const w=a.wood;assert.ok(m.botPickup(a,get('wood')));assert.equal(a.wood,w+50);
 assert.ok(m.botPickup(a,get('weapon',1,3)));assert.equal(a.inventory[a.slot].rarity,3);assert.equal(m.botPickup(a,get('weapon',1,1)),false);
 const reserve=a.reserve;m.fire(a,{x:0,y:0,z:1});a.ammo=0;m.reloadActor(a);for(let i=0;i<200;i++){a.cooldown=100;m.update(.01,{})}assert.ok(a.ammo>0);assert.ok(a.reserve<reserve);
 const gear=JSON.stringify(a.inventory),wood=a.wood;m.damage(a,1000,m.actors[4]);m.time+=10;m.updateRespawns();assert.equal(JSON.stringify(a.inventory),gear);assert.equal(a.wood,wood);
}
{
 const m=make(),a=m.actors[1];a.hp=30;m.addLoot('health',{x:507,z:520});const e=m.loot[0];assert.equal(m.findBotLoot(a),e);const before=a.z;for(let i=0;i<200&&!e.taken;i++)m.update(.02,{});assert.ok(e.taken);assert.equal(a.hp,80);assert.ok(a.z>before+3,'Bot walks to loot');
 m.loot=[];m.addLoot('health',m.player);assert.equal(m.findBotLoot(a),null,'Leaves player immediate pickup range alone');
 m.loot=[];m.addLoot('health',{x:a.x+1,z:a.z});m.builds.push({id:9,type:'wall',x:a.x+.5,z:a.z,y:0,w:.18,d:4,h:3,hp:200});assert.equal(m.botPickup(a,m.loot[0]),false,'No pickup through wall');
 m.phase='pause';assert.equal(m.botPickup(a,m.loot[0]),false);m.phase='play';a.alive=false;assert.equal(m.botPickup(a,m.loot[0]),false);
}
{
 const m=make(),a=m.actors[1],target=m.actors[4];Object.assign(target,{x:507,z:533});a.shield=0;assert.ok(m.botBuildCover(a,target));assert.equal(a.wood,20);assert.equal(m.builds.length,1);assert.equal(m.builds[0].ownerId,a.id);assert.equal(m.botBuildCover(a,target),false,'Cooldown prevents wall spam');
 const hp=m.builds[0].hp;a.think=0;m.botThink(a,.02);assert.equal(m.builds[0].hp,hp,'Bot does not shoot its own cover');
 const n=make(),b=n.actors[1],enemy=n.actors[4];b.shield=0;Object.assign(enemy,{x:507,z:533});b.wood=9;assert.equal(n.botBuildCover(b,enemy),false);b.wood=30;Object.assign(n.actors[2],{x:507,z:515.8});assert.equal(n.botBuildCover(b,enemy),false,'Does not trap teammate');n.actors[2].x=520;n.mode='solo';assert.equal(n.botBuildCover(b,enemy),false);
}
console.log('OK: bot needs/consumption/weapon rarity/ammo/reload/respawn, actual approach/pickup, player priority, walls/pause/death, cover resource/cooldown/collision/solo');
