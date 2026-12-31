'use strict';
const assert=require('node:assert/strict'),{Match,BOT_COUNTS,actorHeight,eyeHeight,muzzleHeight}=require('../royale-core.js');
const world=()=>({blocks:[],grid:new Map(),props:[],propGrid:new Map(),size:1024});
function make(){const m=new Match({bots:7,seed:42,world:world()});m.start(null,[],'solo','normal',false);m.botThink=()=>{};m.actors.slice(1).forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800,cooldown:0}));return m}
function tick(m,t,input={}){for(let i=0;i<Math.round(t*60);i++)m.update(1/60,input)}
for(const bots of BOT_COUNTS)for(const mode of ['solo','squads']){
 const m=new Match({bots,seed:42});m.start('a',[{id:'a',name:'A'},{id:'b',name:'B'}],mode);
 assert.equal(m.actors.length,bots+1);assert.ok(m.actors.every(a=>m.free(a.x,a.z,a.y)));assert.ok(m.actors.slice(1).every(a=>a.skin==='b'&&a.name==='B'));
 if(mode==='squads'){const teams=new Map();for(const a of m.actors)teams.set(a.team,(teams.get(a.team)||0)+1);assert.ok([...teams.values()].every(n=>n===4));assert.equal(m.teammates().length,4)}
 m.finish(true);assert.equal(m.result.participants,bots+1);m.reset(7);m.start(null,[],mode);assert.equal(m.actors.length,8);
 m.reset(bots);m.start(null,[],'training');assert.equal(m.actors.length,5,'Training still has exactly four targets');m.reset();m.start(null,[],mode);assert.equal(m.actors.length,bots+1);
}
for(const [input,expected]of [[Infinity,23],[NaN,23],[-1,0],[1000,39],[7.5,23],['39',23]]){const m=new Match({bots:input,world:world()});assert.equal(m.botCount,expected);m.reset(input);assert.equal(m.actors.length,expected+1)}
{
 const m=new Match({bots:39,seed:42});m.start(null,[],'squads');tick(m,3);assert.equal(m.actors.length,40);assert.ok(m.actors.every(a=>[a.x,a.y,a.z,a.hp,a.shield,a.vx,a.vz].every(Number.isFinite)),'Full forty-person match simulates with real AI');
}
{
 const m=make(),p=m.player;assert.equal(actorHeight(p),1.8);tick(m,.15,{crouch:true});assert.ok(p.crouch>.85&&p.crouch<1,'Stance transitions smoothly');tick(m,.5,{crouch:true});assert.equal(p.crouch,1);assert.equal(actorHeight(p),1.15);assert.ok(Math.abs(eyeHeight(p)-1.03)<1e-8);assert.equal(muzzleHeight(p),.95);
 const z=p.z;tick(m,1,{crouch:true,forward:1,sprint:true,yaw:0});assert.ok(p.z-z>1.2&&p.z-z<1.41,'Sprint cannot bypass crouch speed');assert.ok(m.footsteps.some(e=>e.crouching));const z2=p.z;tick(m,1,{crouch:true,forward:1,aim:true,yaw:0});assert.ok(p.z-z2<1.1);
 m.phase='pause';const amount=p.crouch;tick(m,1,{});assert.equal(p.crouch,amount);m.phase='play';tick(m,.6,{});assert.equal(p.crouch,0);assert.equal(p.crouching,false);
}
{
 const m=make(),p=m.player;m.builds=[{id:1,type:'floor',x:507,z:507,y:1.45,w:4,d:4,hp:200}];p.crouch=1;p.crouching=true;
 assert.equal(m.free(507,507,0,.34,1.15),true);assert.equal(m.free(507,507,0,.34,1.75),false);tick(m,.5,{});assert.equal(p.crouch,1);assert.equal(p.crouchBlocked,true,'Low ceilings block standing');p.x=515;tick(m,.6,{});assert.equal(p.crouch,0);assert.equal(p.crouchBlocked,false);
}
{
 const m=make(),p=m.player,t=m.actors[1];Object.assign(t,{x:507,z:513,y:0});const from={x:507,y:1.45,z:507},dir={x:0,y:0,z:1};assert.equal(m.trace(from,dir,10,p.id).object,t);t.crouch=1;assert.equal(m.trace(from,dir,10,p.id).type,'none','Upper standing hitbox disappears while crouched');assert.equal(m.trace({...from,y:1.02},dir,10,p.id).object,t);
 p.crouch=1;m.random=()=>.5;assert.ok(m.fire(p,{x:0,y:0,z:1}));assert.equal(m.tracers[0].from.y,.95);assert.ok(t.shield<50);p.cooldown=0;assert.ok(m.fire(p,{x:0,y:.08,z:1}));assert.ok(m.lastHit.head,'Crouched headshots use the lowered head');
}
{
 const m=make(),p=m.player,e=m.actors[1];Object.assign(e,{x:507,z:499,weapon:0,ammo:16,think:0,cooldown:0});p.crouch=1;p.crouching=true;
 const cover={id:999,type:'car',x:507,z:503,y:0,w:2,d:2,h:1.35,hp:100};m.world.props.push(cover);m.world.propGrid.set('21,20',[cover]);const think=Match.prototype.botThink;m.random=()=>.5;think.call(m,e,.02);assert.equal(e.canSee,false);assert.equal(p.hp+p.shield,150,'Low cover protects the crouched player');assert.ok(cover.hp<100,'A bot may hit the destructible cover');
 p.crouch=0;p.crouching=false;e.think=0;e.cooldown=0;think.call(m,e,.02);assert.equal(e.canSee,true);assert.ok(p.hp+p.shield<150,'Standing exposes the player over the same cover');
}
console.log('OK: all bot counts/full squads/skin exclusion, limits/training, crouch transition and speed, lower hitbox/muzzle/headshots, low ceilings, footsteps, pause and real bot aim behind low cover');
