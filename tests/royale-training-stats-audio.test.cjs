'use strict';
const assert=require('node:assert/strict'),{Match,WEAPONS}=require('../royale-core.js'),{footstepBuffer,Footsteps}=require('../royale-audio.js');
const world=()=>({blocks:[],grid:new Map(),props:[],propGrid:new Map(),size:1024});
function make(mode='solo',bots=7){const m=new Match({bots,seed:42,world:world()});m.start('a',[{id:'a',name:'A'},{id:'b',name:'B'}],mode);m.actors.slice(1).forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800,cooldown:1000}));return m}
function tick(m,t,input={}){for(let i=0;i<Math.round(t*60);i++)m.update(1/60,input)}
{
 const m=make('training'),p=m.player;assert.equal(m.actors.length,5);assert.equal(p.inventory.length,5);assert.ok(m.actors.slice(1).every(a=>a.skin==='b'));m.resetTrainingTargets();
 const coords=m.actors.slice(1).map(a=>[a.x,a.z]),timer=m.zone.timer;tick(m,180);assert.equal(m.phase,'play');assert.equal(m.zone.timer,timer);assert.deepEqual(m.actors.slice(1).map(a=>[a.x,a.z]),coords);assert.equal(p.hp,100);m.damage(p,10000,m.actors[1]);assert.equal(p.hp,100);
 const t=m.actors[1];m.damage(t,1000,p);assert.equal(p.kills,1);assert.equal(m.phase,'play');assert.equal(t.alive,false);assert.equal(m.loot.length,0);tick(m,2);assert.equal(t.alive,false);m.phase='pause';const time=m.time;tick(m,5);assert.equal(m.time,time);m.phase='play';tick(m,1.1);assert.equal(t.alive,true);assert.equal(t.hp,100);assert.equal(t.shield,0);assert.equal(t.respawnAt,null);
 for(const a of m.actors.slice(1))m.damage(a,1000,p);assert.equal(m.phase,'play');assert.ok(m.resetTrainingTargets());assert.ok(m.actors.every(a=>a.alive));
 p.ammo=0;assert.ok(m.reloadActor(p));tick(m,2);assert.equal(p.ammo,16);assert.equal(p.reserve,999);assert.equal(p.stats.shotsFired,0);for(let i=0;i<5;i++){assert.ok(m.selectSlot(i));assert.equal(p.ammo,WEAPONS[i].mag)}
 p.yaw=0;m.buildMode=true;m.buildType='floor';const wood=p.wood;assert.ok(m.placeBuild());assert.equal(p.wood,wood);assert.equal(p.stats.buildsPlaced,1);assert.ok(m.clearTrainingBuilds());assert.equal(m.builds.length,0);
 assert.ok(m.endTraining());assert.equal(m.phase,'over');assert.equal(m.result.mode,'training');assert.equal(m.result.place,null);assert.equal(m.result.stats.buildsPlaced,1);assert.equal(m.endTraining(),false);
 m.reset();m.start('a',['a','b'],'solo');assert.equal(m.actors.length,8);assert.equal(p===m.player,false);assert.equal(m.player.inventory.length,1);assert.equal(m.player.stats.damageDealt,0);assert.equal(m.zone.r,180);
}
{
 const m=make('squads'),p=m.player,e=m.actors[4],ally=m.actors[1];m.damage(e,40,p);assert.equal(p.stats.damageDealt,40);assert.equal(e.stats.damageTaken,40);assert.equal(e.hp,100);m.damage(e,1000,ally);assert.equal(ally.stats.damageDealt,110);assert.equal(p.stats.assists,1);assert.equal(p.kills,0);m.damage(ally,50,p);assert.equal(p.stats.damageDealt,40,'Friendly fire is excluded');
 m.damage(p,999,m.actors[5]);assert.equal(p.stats.damageTaken,150,'Overkill is capped at actual HP and shield');const stats=p.stats;m.time+=10;m.updateRespawns();assert.equal(p.stats,stats);assert.equal(p.stats.respawns,1);assert.equal(p.stats.damageTaken,150);m.damage(p,50,m.actors[5]);assert.equal(p.stats.damageTaken,150,'Protection excluded');
 Object.assign(ally,{x:p.x,z:p.z+2,hp:100,medkits:1});p.hp=25;m.shareSupplies(ally);assert.equal(p.stats.healthReceived,50);assert.equal(ally.stats.healthShared,50);m.finish(true);assert.equal(m.result.teamSupport.health,50);assert.equal(m.result.stats.respawns,1);p.stats.respawns=99;assert.equal(m.result.stats.respawns,1,'Summary is a frozen snapshot');
 const expired=make('squads');expired.damage(expired.actors[4],20,expired.player);expired.time=11;expired.damage(expired.actors[4],999,expired.actors[1]);assert.equal(expired.player.stats.assists,0,'Old hits do not become assists');
}
{
 const m=make('solo',1),p=m.player,t=m.actors[1];Object.assign(t,{x:507,z:513,shield:0,hp:10});m.random=()=>.5;
 assert.ok(m.fire(p,{x:0,y:0,z:1}));assert.equal(m.phase,'over');assert.equal(m.result.stats.shotsHit,1,'Final shot is included in summary');assert.equal(m.result.stats.shotsFired,1);assert.equal(m.result.stats.damageDealt,10);assert.equal(m.result.kills,1);
 const shotgun=make();shotgun.player.weapon=2;shotgun.random=()=>.5;Object.assign(shotgun.actors[1],{x:507,z:510,hp:100,shield:50});shotgun.fire(shotgun.player,{x:0,y:0,z:1});assert.equal(shotgun.player.stats.shotsFired,1);assert.equal(shotgun.player.stats.shotsHit,1,'Pellets count as one trigger pull');shotgun.fire(shotgun.player,{x:0,y:0,z:1});assert.equal(shotgun.player.stats.shotsFired,1,'Cooldown is not a shot');
}
{
 const m=make('training'),p=m.player;m.resetTrainingTargets();assert.equal(m.surfaceAt(507,507),'asphalt');assert.equal(m.surfaceAt(510,510),'concrete');assert.equal(m.surfaceAt(516,516),'grass');assert.equal(m.surfaceAt(507,507,8),'concrete');m.builds=[{type:'floor',x:507,z:507,y:3,w:4,d:4,hp:200}];assert.equal(m.surfaceAt(507,507,3),'wood');m.builds[0].hp=0;assert.equal(m.surfaceAt(507,507,3),'concrete');
 tick(m,1);assert.equal(m.footsteps.length,0);tick(m,2,{forward:1,yaw:0});assert.ok(m.footsteps.length>=4);assert.ok(m.footsteps.every(e=>e.actorId===0&&e.surface==='asphalt'));const walking=m.footsteps.length;m.phase='pause';tick(m,1,{forward:1});assert.equal(m.footsteps.length,walking);m.phase='play';p.grounded=false;p.y=2;p.vy=-2;m.footsteps=[];tick(m,.1);assert.equal(m.footsteps.length,0);tick(m,1);assert.equal(m.footsteps.filter(e=>e.landing).length,1);
 // Resolved motion, rather than held keys or decaying gait, drives sound.
 m.footsteps=[];p.y=0;p.grounded=true;const original=m.free;m.free=()=>false;tick(m,2,{forward:1});assert.equal(m.footsteps.length,0);m.free=original;
}
{
 const context={sampleRate:24000,createBuffer:(c,n,s)=>{const a=new Float32Array(n);return{sampleRate:s,length:n,getChannelData:()=>a}}};
 const signals=Object.keys(require('../royale-audio.js').MATERIALS).map(key=>footstepBuffer(context,key).getChannelData(0));for(const a of signals){assert.ok(a.every(Number.isFinite));assert.ok(a.some(v=>Math.abs(v)>.1));assert.ok(Math.max(...a.map(Math.abs))<1)}assert.equal(new Set(signals.map(a=>a.slice(0,2000).join(','))).size,4,'Four distinct Foley signatures');
 let starts=0;const node=()=>({connect(){},disconnect(){},gain:{value:0},pan:{value:0},playbackRate:{value:0},start(){starts++}}),ctx={...context,state:'running',destination:{},createBufferSource:node,createGain:node,createStereoPanner:node};const f=new Footsteps(ctx),m=make();m.footsteps=[{id:1,actorId:0,x:507,y:0,z:507,speed:4,surface:'wood',time:0},{id:2,actorId:1,x:800,y:0,z:800,speed:4,surface:'asphalt',time:0}];f.update(m);f.update(m);assert.equal(starts,1,'Only new nearby steps are played');m.phase='pause';m.footsteps.push({...m.footsteps[0],id:3});f.update(m);assert.equal(starts,1);f.reset();assert.equal(f.lastId,0);
}
console.log('OK: peaceful training, respawning targets, loadout/building/reset, real damage/accuracy/assists/team support/respawn summaries, resolved surface steps and distinct spatial Foley');
