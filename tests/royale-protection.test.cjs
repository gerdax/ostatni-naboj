'use strict';
const assert=require('node:assert/strict'),{Match}=require('../royale-core.js');
const m=new Match({bots:23,seed:42});m.start(null,[],'squads');m.botThink=()=>{};m.updateZone=()=>{};
const tick=t=>{for(let i=0;i<Math.round(t*100);i++)m.update(.01,{})};
const p=m.player,b=m.actors[4];assert.equal(m.protectionRemaining(p),0,'No protection before first respawn');
m.damage(p,1000,b);m.damage(b,1000,m.actors[8]);tick(10);
assert.ok(p.alive&&b.alive);assert.equal(Math.ceil(m.protectionRemaining(p)),3);assert.equal(Math.ceil(m.protectionRemaining(b)),3);
for(const a of [p,b]){m.damage(a,1000,m.actors[8]);m.damage(a,1000,null,true);assert.equal(a.hp,100);assert.equal(a.shield,50)}
assert.equal(m.lastDamage,null);assert.equal(m.playerElimination,null);
// A real shot against the protected bot consumes ammunition, with no hit feedback.
Object.assign(p,{x:507,z:507,cooldown:0});Object.assign(b,{x:507,z:513});m.actors.filter(a=>a!==p&&a!==b).forEach((a,i)=>Object.assign(a,{x:700+i*2,z:700}));
assert.ok(m.fire(p,{x:0,y:0,z:1}));assert.equal(b.shield,50);assert.equal(m.hitMarker,0);assert.equal(m.lastHit,null);
const before=m.protectionRemaining(p);m.phase='pause';tick(20);assert.equal(m.protectionRemaining(p),before);m.phase='play';
tick(2.99);assert.ok(m.protectionRemaining(p)>0);m.damage(p,1000,b);assert.ok(p.alive);tick(.01);assert.equal(m.protectionRemaining(p),0);m.damage(p,1000,b);assert.equal(p.alive,false,'Protection ends at three seconds');
m.reset();m.start(null,[],'solo');assert.equal(m.protectionRemaining(m.player),0);
console.log('OK: 3-second player/bot protection, bullets and storm, no false hit feedback, exact expiry, pause, clean restart/solo');
{
 const n=new Match({bots:23,seed:42});n.start(null,[],'squads');n.botThink=()=>{};n.updateZone=()=>{};
 const p=n.player,bot=n.actors[1];p.inventory=[{kind:0,rarity:2,ammo:9,reserve:41},{kind:2,rarity:3,ammo:4,reserve:26}];Object.assign(p,{slot:1,weapon:2,ammo:3,reserve:24,wood:357});Object.assign(bot,{weapon:3,ammo:2,reserve:59,wood:87});
 const count=n.loot.length;n.damage(p,1000,n.actors[4]);n.damage(bot,1000,n.actors[4]);assert.equal(n.loot.length,count,'No duplicate squad loadout drops');
 for(let i=0;i<1000;i++)n.update(.01,{});
 assert.equal(p.weapon,2);assert.equal(p.ammo,3);assert.equal(p.reserve,24);assert.equal(p.slot,1);assert.equal(p.wood,357);assert.equal(p.inventory.length,2);assert.equal(p.inventory[1].rarity,3);assert.equal(p.inventory[0].ammo,9);
 assert.equal(bot.weapon,3);assert.equal(bot.ammo,2);assert.equal(bot.reserve,59);assert.equal(bot.wood,87);
}
console.log('OK: player and bot retain exact loadout, ammo, rarity, slot and wood without duplicate drops');
