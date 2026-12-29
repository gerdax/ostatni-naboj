'use strict';
const assert=require('node:assert/strict'),{Match,DIFFICULTIES}=require('../royale-core.js');
const make=(difficulty='normal')=>{const m=new Match({bots:23,seed:42,difficulty,world:{blocks:[],grid:new Map(),props:[],propGrid:new Map(),size:1024}});m.start(null,[],'squads',difficulty);m.loot=[];m.actors.forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800,cooldown:1000}));Object.assign(m.player,{x:507,z:507});Object.assign(m.actors[1],{x:507,z:509});return m};
{
 const m=make(),p=m.player,a=m.actors[1];p.hp=20;assert.ok(m.shareSupplies(a));assert.equal(p.hp,70);assert.equal(a.medkits,0);assert.equal(m.shareSupplies(a),false);m.time+=6;p.reserve=0;const reserve=a.reserve;assert.ok(m.shareSupplies(a));assert.equal(p.reserve,32);assert.equal(a.reserve,reserve-32);assert.equal(p.inventory[p.slot].reserve,32);
 m.time+=6;p.hp=20;a.medkits=1;m.builds.push({id:9,type:'wall',x:507,z:508,y:0,w:4,d:.18,h:3,hp:200});assert.equal(m.shareSupplies(a),false);assert.equal(a.medkits,1);m.builds=[];a.hp=40;assert.equal(m.shareSupplies(a),false);a.hp=100;m.mode='solo';assert.equal(m.shareSupplies(a),false);
}
{
 const m=make(),p=m.player,a=m.actors[1];p.hp=10;a.z=522;for(let i=0;i<500&&p.hp===10;i++)m.update(.02,{});assert.equal(p.hp,60,'Ally walks over and gives a real kit');assert.equal(a.medkits,0);assert.ok(Math.hypot(a.x-p.x,a.z-p.z)<3.3);
 m.damage(a,1000,m.actors[4]);m.time+=10;m.updateRespawns();assert.equal(a.medkits,0,'Respawn does not duplicate donated kit');
}
{
 const m=make(),p=m.player;assert.equal(p.smokeCount,2);const ammo=p.ammo;assert.ok(m.throwSmoke({x:0,y:0,z:1}));assert.equal(p.smokeCount,1);assert.equal(p.ammo,ammo);assert.equal(m.throwSmoke({x:0,y:0,z:1}),false);for(let i=0;i<101;i++){m.time+=.01;m.updateSmoke(.01)}assert.equal(m.smokes.length,1);const s=m.smokes[0];assert.ok(s.z>p.z+5);assert.equal(m.smokeBlocks({x:s.x,y:2,z:s.z-8},{x:s.x,y:2,z:s.z+8}),false);m.time=s.start+.31;assert.equal(m.smokeBlocks({x:s.x,y:2,z:s.z-8},{x:s.x,y:2,z:s.z+8}),true);assert.equal(m.smokeBlocks({x:s.x,y:8,z:s.z-8},{x:s.x,y:8,z:s.z+8}),false);assert.equal(m.smokeBlocks({x:s.x+8,y:2,z:s.z-8},{x:s.x+8,y:2,z:s.z+8}),false);
 const t=m.time;m.phase='pause';m.update(.05,{});assert.equal(m.time,t);m.phase='play';m.time=s.expires;m.updateSmoke(0);assert.equal(m.smokes.length,0);
 m.loot=[];p.smokeCount=3;m.addLoot('smoke',p);assert.ok(m.pickup());assert.equal(p.smokeCount,4);m.addLoot('smoke',p);assert.equal(m.pickup(),false);m.damage(p,1000,m.actors[4]);m.time+=10;m.updateRespawns();assert.equal(p.smokeCount,4);m.reset();assert.equal(m.player.smokeCount,2);assert.equal(m.smokes.length,0);
}
{
 const m=make(),p=m.player,e=m.actors[4];Object.assign(e,{x:507,z:527,cooldown:0,think:0,weapon:0,ammo:16});m.smokes=[{id:1,x:507,y:0,z:517,radius:5,start:0,expires:10}];m.time=1;m.botThink(e,.02);assert.notEqual(e.target,p);assert.equal(e.ammo,16,'Enemy does not fire through smoke');
 m.smokes=[];e.think=0;m.botThink(e,.02);assert.ok(e.target&&e.ammo<16);
}
{
 for(const name of ['easy','normal','hard']){const m=make(name);assert.equal(m.difficulty,name);assert.equal(m.botSkill(m.actors[1]),DIFFICULTIES.normal);assert.equal(m.botSkill(m.actors[4]),DIFFICULTIES[name]);}
 const damage=name=>{const m=make(name),p=m.player,e=m.actors[4];Object.assign(e,{x:507,z:515,weapon:0,cooldown:0});m.actors[1].x=520;m.random=()=>.5;const before=p.hp+p.shield;m.fire(e,{x:0,y:0,z:-1});return before-p.hp-p.shield};assert.ok(damage('easy')<damage('normal'));assert.ok(damage('normal')<damage('hard'));
 const m=make('invalid');assert.equal(m.difficulty,'normal');assert.ok(DIFFICULTIES.easy.reaction>DIFFICULTIES.normal.reaction&&DIFFICULTIES.hard.reaction<DIFFICULTIES.normal.reaction);
}
{
 const m=make();m.builds.push({id:9,type:'wall',x:507,z:510,y:0,w:4,d:.18,h:3,hp:200});assert.ok(m.throwSmoke({x:0,y:0,z:1}));for(let i=0;i<101;i++){m.time+=.01;m.updateSmoke(.01)}assert.ok(m.smokes[0].z<510,'Grenade bounces off wall');m.player.smokeCount=0;assert.equal(m.throwSmoke({x:0,y:0,z:1}),false);m.player.smokeCount=2;m.player.alive=false;assert.equal(m.throwSmoke({x:0,y:0,z:1}),false);m.player.alive=true;m.phase='pause';assert.equal(m.throwSmoke({x:0,y:0,z:1}),false);
}
console.log('OK: supply conservation/approach/LOS/cooldown/respawn, grenade flight/timing/count/cap, smoke segment occlusion and enemy fire, difficulty validation and real damage');
