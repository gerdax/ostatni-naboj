'use strict';
const assert=require('node:assert/strict'),{Match}=require('../royale-core.js');
const skins=require('../royale-skins.js');
const make=()=>{const m=new Match({bots:23,seed:42});m.start('snoop',skins.list,'squads');return m};
{
 const m=make();assert.equal(m.livingTeams().size,6);assert.equal(m.teammates().length,4);
 for(let t=0;t<6;t++){const members=m.actors.filter(a=>a.team===t);assert.equal(members.length,4);assert.ok(members.every(a=>m.free(a.x,a.z)));assert.ok(members.every(a=>Math.hypot(a.x-members[0].x,a.z-members[0].z)<20))}
 assert.ok(m.actors.slice(1).every(a=>a.skin!==m.player.skin));
 const ally=m.actors[1],enemy=m.actors[4];m.damage(ally,1000,m.player);assert.equal(ally.hp,100);assert.equal(ally.shield,50);assert.equal(m.feed.length,0);
 m.damage(m.player,1000,ally);assert.equal(m.player.alive,true);
 // At a clear ray, an ally blocks a shot but never produces damage feedback.
 m.actors.forEach((a,i)=>Object.assign(a,{x:300+i*5,z:300}));Object.assign(m.player,{x:507,z:507,cooldown:0});Object.assign(ally,{x:507,z:513});Object.assign(enemy,{x:507,z:517});
 m.fire(m.player,{x:0,y:0,z:1});assert.equal(ally.hp,100);assert.equal(ally.shield,50);assert.equal(enemy.hp,100);assert.equal(m.lastHit,null);assert.equal(m.hitMarker,0);
 m.damage(ally,10,null,true);assert.equal(ally.hp,90,'Storm still damages allies');
}
{
 const m=make(),bot=m.actors[1];m.botThink(bot,.02);assert.ok(!bot.target||!m.sameTeam(bot,bot.target));
 // With enemies far away, an ally routes to its living leader instead of wandering off.
 m.actors.filter(a=>a.team!==0).forEach(a=>Object.assign(a,{x:800,z:800}));Object.assign(bot,{x:507,z:531,think:0,route:null});m.botThink(bot,.02);assert.ok(bot.routeGoal);assert.ok(Math.hypot(bot.routeGoal.x-m.player.x,bot.routeGoal.z-m.player.z)<18);
}
{
 const m=make(),killer=m.actors[4];m.damage(m.player,1000,killer);assert.equal(m.phase,'play');assert.equal(m.result,null);assert.equal(m.playerElimination.id,killer.id);
 const time=m.time;m.update(.02,{});assert.ok(m.time>time,'Simulation continues after individual elimination');
 for(const a of m.teammates().slice(1))m.damage(a,1000,killer);
 assert.equal(m.phase,'over');assert.equal(m.result.win,false);assert.equal(m.result.place,6);assert.equal(m.result.eliminatedBy,killer.name);
 m.reset();m.start('snoop',skins.list,'solo');assert.equal(m.teammates().length,1);assert.equal(m.livingTeams().size,24);m.damage(m.player,1000,m.actors[1]);assert.equal(m.result.place,24);
}
{
 const m=make(),ally=m.actors[1];m.damage(m.player,1000,m.actors[4]);
 for(const enemy of m.actors.filter(a=>a.team!==0))m.damage(enemy,1000,ally);
 assert.equal(m.result.win,true,'Living teammates win even if player is eliminated');assert.equal(m.result.place,1);assert.equal(m.result.teamKills,20);assert.equal(m.result.kills,0);
 const saved=m.result;m.damage(ally,1000,null,true);assert.equal(m.result,saved);
}
console.log('OK: squad composition/spawns/skins, friendly-fire protection and hit feedback, AI targeting/regrouping, storm, team wipe/placement, dead-player victory, solo/restart');
