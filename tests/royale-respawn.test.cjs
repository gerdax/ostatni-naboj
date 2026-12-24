'use strict';
const assert=require('node:assert/strict'),{Match}=require('../royale-core.js'),skins=require('../royale-skins.js');
const make=()=>{const m=new Match({bots:23,seed:42});m.start('snoop',skins.list,'squads');m.botThink=()=>{};m.updateZone=()=>{};return m};
const tick=(m,t)=>{for(let i=0;i<Math.round(t*100);i++)m.update(.01,{})};
{
 const m=make(),p=m.player,skin=p.skin;p.kills=3;m.damage(p,1000,m.actors[4]);assert.ok(Math.abs(m.respawnRemaining(p)-10)<1e-8);tick(m,9.99);assert.equal(p.alive,false);assert.ok(m.respawnRemaining(p)<.011);tick(m,.01);assert.equal(p.alive,true);assert.equal(m.player,p);assert.equal(p.hp,100);assert.equal(p.shield,50);assert.equal(p.skin,skin);assert.equal(p.kills,3);assert.equal(p.weapon,0);assert.equal(p.inventory.length,1);assert.equal(m.playerElimination,null);assert.ok(m.free(p.x,p.z));assert.ok(m.teammates().some(a=>a!==p&&Math.hypot(a.x-p.x,a.z-p.z)<15));assert.equal(m.respawnRemaining(p),null);
 tick(m,3);m.damage(p,1000,m.actors[4]);assert.ok(Math.abs(m.respawnRemaining(p)-10)<1e-8);m.phase='pause';tick(m,20);assert.ok(Math.abs(m.respawnRemaining(p)-10)<1e-8);m.phase='play';tick(m,10);assert.ok(p.alive);
}
{
 const m=make(),a=m.actors[1],b=m.actors[4],askin=a.skin,bskin=b.skin;m.damage(a,1000,b);m.damage(b,1000,m.actors[5+3]);tick(m,10);assert.ok(a.alive&&b.alive,'Both allied and enemy bots respawn');assert.equal(a.skin,askin);assert.equal(b.skin,bskin);
}
{
 const m=make();for(const a of m.actors.filter(a=>a.team===1))m.damage(a,1000,m.player);tick(m,15);assert.ok(m.actors.filter(a=>a.team===1).every(a=>!a.alive&&a.respawnAt==null));assert.equal(m.livingTeams().size,5);
 const n=make();for(const a of n.teammates())n.damage(a,1000,n.actors[4]);assert.equal(n.phase,'over');tick(n,20);assert.ok(n.teammates().every(a=>!a.alive&&a.respawnAt==null));
}
{
 const m=make();m.damage(m.player,1000,m.actors[4]);m.reset();m.start('snoop',skins.list,'solo');m.damage(m.player,1000,m.actors[1]);assert.equal(m.result.win,false);assert.equal(m.player.respawnAt,null);
}
console.log('OK: exact 10 seconds, pause, repeated death, player/bot respawns, equipment/identity, free spawn near ally, team wipe cancellation, solo and restart');
