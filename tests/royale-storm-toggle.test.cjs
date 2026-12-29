'use strict';
const assert=require('node:assert/strict'),{Match}=require('../royale-core.js');
const world=()=>({blocks:[],grid:new Map(),props:[],propGrid:new Map(),size:1024});
const make=(mode='solo',stormEnabled=true)=>{const m=new Match({bots:7,seed:42,world:world(),stormEnabled});m.start(null,[],mode,'normal',stormEnabled);m.botThink=()=>{};return m};
const tick=(m,t)=>{for(let i=0;i<Math.round(t*20);i++)m.update(.05,{})};
for(const mode of ['solo','squads']){
 const m=make(mode,false);assert.equal(m.hasStorm(),false);const zone={...m.zone};
 Object.assign(m.player,{x:20,z:20});Object.assign(m.actors[1],{x:1000,z:1000});tick(m,150);
 assert.deepEqual(m.zone,zone,'Disabled storm never advances');assert.equal(m.phase,'play');assert.equal(m.player.hp,100);assert.equal(m.actors[1].hp,100);assert.equal(m.player.shield,50);assert.equal(m.actors[1].shield,50);
 m.damage(m.player,1000,null,true);assert.equal(m.player.hp,100,'No direct storm damage when disabled');
 if(mode==='squads'){
  m.damage(m.player,1000,m.actors[4]);assert.equal(m.player.alive,false);tick(m,10.1);assert.equal(m.player.alive,true);assert.ok(Math.hypot(m.player.x-1000,m.player.z-1000)<15,'Respawn follows distant ally without an artificial safe-zone boundary');
 }else{m.damage(m.actors[1],1000,m.player);assert.equal(m.player.kills,1,'Combat still works')}
 m.finish(true);assert.equal(m.result.stormEnabled,false);
 m.reset();m.start(null,[],mode,'normal',true);assert.equal(m.hasStorm(),true);assert.equal(m.zone.r,180);assert.equal(m.zone.timer,35);tick(m,36);assert.equal(m.zone.stage,'shrink');
 Object.assign(m.player,{x:10,z:10,protectedUntil:0});m.damage(m.player,5,null,true);assert.equal(m.player.hp,95,'Re-enabled storm damages health through shield');
}
{
 const m=make();assert.equal(m.hasStorm(),true);m.phase='pause';const timer=m.zone.timer;tick(m,10);assert.equal(m.zone.timer,timer);m.reset();m.start(null,[],'training','normal',true);assert.equal(m.stormEnabled,true);assert.equal(m.hasStorm(),false);tick(m,40);assert.equal(m.zone.timer,35);m.reset();m.start(null,[],'solo');assert.equal(m.hasStorm(),true,'Training does not overwrite the ordinary match preference');
}
console.log('OK: on/off in solo and squads, no timer or damage across full map, combat/remote respawn, pause, re-enable after restart and training preference');
