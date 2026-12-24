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
