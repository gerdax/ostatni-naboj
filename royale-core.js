'use strict';
(function(root){
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const WEAPONS=[
 {name:'Pistolet',mag:16,rate:.28,reload:1.25,damage:24,range:65,spread:.013,pellets:1},
 {name:'Karabin',mag:30,rate:.12,reload:1.8,damage:25,range:90,spread:.018,pellets:1},
 {name:'Strzelba',mag:6,rate:.85,reload:2.1,damage:13,range:22,spread:.095,pellets:7},
 {name:'Karabin wyborowy',mag:5,rate:1.15,reload:2.4,damage:85,range:160,spread:.003,pellets:1},
 {name:'Pistolet maszynowy',mag:32,rate:.075,reload:1.6,damage:16,range:48,spread:.035,pellets:1}
];
const DIFFICULTIES={easy:{name:'Łatwy',reaction:.8,jitter:.35,vision:35,miss:.11,damage:.65},normal:{name:'Normalny',reaction:.35,jitter:.25,vision:45,miss:.055,damage:1},hard:{name:'Trudny',reaction:.2,jitter:.15,vision:55,miss:.025,damage:1.2}};
const BOT_COUNTS=[7,15,23,39];
const crouchAmount=a=>clamp(a.crouch||0,0,1),actorHeight=a=>1.8-.65*crouchAmount(a),eyeHeight=a=>1.6-.57*crouchAmount(a),muzzleHeight=a=>1.45-.5*crouchAmount(a),collisionHeight=a=>1.75-.6*crouchAmount(a),aimHeight=a=>muzzleHeight(a)-.03*crouchAmount(a);
function botCount(value){return Number.isInteger(value)?clamp(value,0,39):23}
function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296}}
function noise(x,z){const v=Math.sin(x*127.1+z*311.7)*43758.5453;return v-Math.floor(v)}
function createWorld(){const blocks=[],grid=new Map(),props=[];for(let z=0;z+24<1024;z+=24)for(let x=0;x+24<1024;x+=24){const n=noise(x+13,z+9),park=n<.12;if(park){for(let i=0;i<4;i++)props.push({type:'tree',x:x+10+noise(x+i,z)*10,z:z+10+noise(x,z+i)*10,y:0,h:5,r:.6});continue}const b={id:blocks.length,type:'building',x:x+15,z:z+15,y:0,w:14,d:14,h:8+Math.floor(noise(x,z)*5)*3,style:Math.floor(n*3)};blocks.push(b);grid.set((x/24)+','+(z/24),b);if(n>.35)props.push({type:'car',x:x+6.6,z:z+12,y:0,w:1.55,d:3.5,h:1.35,r:1,hp:100});if(n>.65)props.push({type:'crate',x:x+6.8,z:z+5,y:0,w:1,d:1,h:1,r:.6,hp:80})}const propGrid=new Map();props.forEach((e,id)=>{e.id=id;const key=Math.floor(e.x/24)+','+Math.floor(e.z/24);if(!propGrid.has(key))propGrid.set(key,[]);propGrid.get(key).push(e)});return{blocks,grid,props,propGrid,size:1024}}
function blockNear(world,x,z,r=1){const out=[];for(let zz=Math.floor((z-r)/24);zz<=Math.floor((z+r)/24);zz++)for(let xx=Math.floor((x-r)/24);xx<=Math.floor((x+r)/24);xx++){const b=world.grid.get(xx+','+zz);if(b)out.push(b)}return out}
function nearProps(world,x,z,r=3){
 if(!world.propGrid)return world.props||[];
 const result=[];for(let zz=Math.floor((z-r)/24);zz<=Math.floor((z+r)/24);zz++)for(let xx=Math.floor((x-r)/24);xx<=Math.floor((x+r)/24);xx++)for(const e of world.propGrid.get(xx+','+zz)||[])result.push(e);return result;
}
function propBounds(e){return e.type==='tree'?{...e,w:.42,d:.42,h:4.2}:e}
function boundsOverlap(a,b){return Math.abs(a.x-b.x)<(a.w+b.w)/2-.02&&Math.abs(a.z-b.z)<(a.d+b.d)/2-.02}

function inside(x,z,b,r=0){return x>b.x-b.w/2-r&&x<b.x+b.w/2+r&&z>b.z-b.d/2-r&&z<b.z+b.d/2+r}
function boxHit(o,v,b,max=Infinity){let near=0,far=max;for(const [axis,half,center]of [['x',b.w/2,b.x],['y',b.h/2,b.y+b.h/2],['z',b.d/2,b.z]]){const delta=o[axis]-center;if(Math.abs(v[axis])<1e-8){if(Math.abs(delta)>half)return Infinity;continue}let a=(-half-delta)/v[axis],c=(half-delta)/v[axis];if(a>c)[a,c]=[c,a];near=Math.max(near,a);far=Math.min(far,c);if(far<near)return Infinity}return near>.01?near:far>.01?far:Infinity}
function rampHeight(b,x,z){const dx=x-b.x,dz=z-b.z,c=Math.cos(b.rot),s=Math.sin(b.rot),along=dx*s+dz*c,side=dx*c-dz*s;return Math.abs(side)<=2.02&&Math.abs(along)<=2.02?b.y+(along+2)*.75:null}
function newStats(){return{damageDealt:0,damageTaken:0,shotsFired:0,shotsHit:0,headshots:0,assists:0,respawns:0,buildsPlaced:0,healthShared:0,ammoShared:0,healthReceived:0,ammoReceived:0}}
function actor(id,x,z,random){return{id,x,z,y:0,vy:0,crouch:0,crouching:false,crouchBlocked:false,yaw:random()*TAU,hp:100,shield:50,medkits:id?1:0,smokeCount:id?0:2,radius:.34,grounded:true,coyote:.12,jumpBuffer:0,vx:0,vz:0,alive:true,cooldown:random()*1.5,reload:0,weapon:id?1:0,ammo:id?30:16,reserve:id?180:72,inventory:id?[]:[{kind:0,rarity:0,ammo:16,reserve:72}],slot:0,wood:id?30:200,kills:0,stats:newStats(),walk:0,route:null,think:0,flash:0}}
function advanceShots(a,dt){
 // Visual impulses only. Keep enough history for overlapping automatic fire.
 const shots=a.shots;
 if(!shots?.length)return;
 for(const shot of shots)shot.age+=dt;
 while(shots.length&&shots[shots.length-1].age>=.60)shots.pop();
}
// Animation only. Measure resolved motion so bots, sliding along obstacles
// and running into a wall all use the same gait as the player.
function updateGait(a,dx,dz,dt,floor,impact){
 if(dt<=0)return;
 const g=a.gait??={x:0,z:0,phase:0,air:0,land:0,lead:1};
 const c=Math.cos(a.yaw),s=Math.sin(a.yaw),blend=1-Math.exp(-dt*17);
 // Blend only the visual pose. Shooting and movement retain their own timing.
 a.fireHold=Math.max(0,(a.fireHold||0)-dt);
 const aiming=a.aimPose||a.fireHold>0;
 g.ready=(g.ready||0)+(Number(aiming)-(g.ready||0))*(1-Math.exp(-dt*(aiming?17:10)));
 g.pitch=(g.pitch||0)+((a.viewPitch||0)-(g.pitch||0))*blend;
 g.x+=((dx*c-dz*s)/dt-g.x)*blend;
 g.z+=((dx*s+dz*c)/dt-g.z)*blend;
 const speed=Math.hypot(g.x,g.z);
 if(speed<.008)g.x=g.z=0;
 // Full cycles per second. During contact the foot travels precisely
 // one cycle length per cycle, in the opposite direction to the body.
 const standingCadence=.82+.22*Math.min(speed,6)+.14*Math.abs(g.x)/(speed||1);
 g.cadence=standingCadence+(.9+.65*speed-standingCadence)*crouchAmount(a);
 if(a.grounded){
  if(g.flying){
   // Absorb the actual impact quickly, then rise more slowly. Landing
   // starts at zero compression so the feet meet the floor first.
   g.impact=clamp((impact-1.2)/6.4,0,1.42);
   g.recovery=g.land=0;
  }else if(g.impact){
   g.recovery+=dt;
   const t=g.recovery,peak=.079+.015*g.impact;
   const u=clamp(t<peak?t/peak:1-(t-peak)/(.15+.07*g.impact),0,1);
   g.land=g.impact*u*u*(3-2*u);
   if(!u)g.impact=0;
  }
  if(!g.flying&&speed>.008)g.phase=(g.phase+dt*g.cadence)%1;
  g.flying=false;
  g.air=0;
 }else{
  if(!g.flying){
   g.lead=g.phase>=.5?1:-1;
   g.flight=0;
   g.launched=a.vy>0;
   g.push=Number(g.launched);
   g.tuck=g.launched?0:.26;
  }else if(!g.launched&&a.vy>0){
   // A coyote jump starts after the feet have already left the ledge.
   g.launched=true;
   g.flight=0;
  }
  g.flying=true;
  g.flight+=dt;
  g.land=Math.max(0,g.land-dt*12);
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  if(g.launched){
   const tuck=ease((g.flight-.045)/.31)*(1-.74*ease((g.flight-.36)/.39));
   g.tuck+=clamp(tuck-g.tuck,-dt*5,dt*5);
   g.push=Math.min(g.push+dt*9,1-ease((g.flight-.12)/.29));
  }
  // Estimate time to the resolved surface, including drops from ledges.
  // Limit changes when the surface under a moving player changes height.
  const remaining=(a.vy+Math.sqrt(a.vy*a.vy+40*(a.y-floor)))/20;
  g.air+=clamp(Math.min(1,remaining/.245)-g.air,-dt*7,dt*5.5);
  // Transfer to the next heel strike while both legs mask the walk cycle.
  if(g.air===1)g.phase=g.lead>0?0:.5;
 }
}
class Match{
 constructor(options={}){this.world=options.world||createWorld();this.random=rng(options.seed||Date.now());this.botCount=botCount(options.bots??23);this.stormEnabled=options.stormEnabled!==false;this.difficulty=DIFFICULTIES[options.difficulty]?options.difficulty:'normal';this.mode=['squads','training'].includes(options.mode)?options.mode:'solo';this.reset()}
 reset(bots=this.botCount){this.botCount=botCount(bots);this.footsteps=[];this.nextFootstepId=1;this.smokeGrenades=[];this.smokes=[];this.nextSmokeId=1;this.squadOrder={type:'follow',issued:false,serial:0,point:null};this.teamPing=null;this.harvested=new Set();for(const prop of this.world.props)prop.hp=prop.type==='car'?100:80;this.phase='ready';this.time=0;this.actors=[];this.loot=[];this.builds=[];this.tracers=[];this.feed=[];this.events=[];this.buildMode=false;this.buildType='wall';this.buildRotation=0;this.nextBuild=1;this.shootTimer=0;this.zone={x:507,z:507,r:180,fromX:507,fromZ:507,fromR:180,toX:507,toZ:507,toR:180,index:0,stage:'wait',timer:35,duration:35};this.player=actor(0,507,507,this.random);this.actors.push(this.player);for(let i=1;i<=this.botCount;i++){const pos=this.spawnPoint(45,155);const bot=actor(i,pos.x,pos.z,this.random);bot.weapon=i%WEAPONS.length;bot.ammo=WEAPONS[bot.weapon].mag;this.actors.push(bot)}for(let i=0;i<95;i++){const pos=this.spawnPoint(5,170);this.addLoot(i%5===0?'weapon':i%5===1?'ammo':i%5===2?'wood':i%5===3?'shield':'health',pos,Math.floor(this.random()*5),Math.min(3,Math.floor(this.random()*4)))}for(let i=0;i<3;i++)this.addLoot('weapon',{x:507+(i+1)*1.2,z:510},i+1,i%3+1);this.addLoot('wood',{x:505,z:509});this.addLoot('shield',{x:506,z:510});const chestRandom=rng(6136);for(let i=0;i<18;i++)this.addLoot('chest',this.spawnPoint(18,155,chestRandom),0,1);this.buildCooldown=0;this.lastDamage=null;this.lastHit=null;this.hitMarker=0;this.preview=null;this.result=null;this.playerElimination=null;for(const a of this.actors)a.team=a.id}
 spawnPoint(min,max,random=this.random){for(let i=0;i<500;i++){const a=random()*TAU,r=min+random()*(max-min),x=515+Math.cos(a)*r,z=515+Math.sin(a)*r;if(this.free(x,z,0,.5)&&!this.actors.some(o=>dist(o,{x,z})<3))return{x,z}}return{x:507,z:483}}
 start(playerSkin=this.player.skin,skinIds=root.RoyaleSkins?.list||[],mode=this.mode,difficulty=this.difficulty,stormEnabled=this.stormEnabled){
  this.stormEnabled=stormEnabled!==false;this.difficulty=DIFFICULTIES[difficulty]?difficulty:'normal';this.mode=['squads','training'].includes(mode)?mode:'solo';if(this.mode==='training')this.setupTraining();else if(!this.hasStorm())this.zone={...this.zone,x:512,z:512,r:2000,fromX:512,fromZ:512,fromR:2000,toX:512,toZ:512,toR:2000};this.setupTeams();
  const names=new Map(skinIds.map(s=>typeof s==='string'?[s,root.RoyaleSkins?.get(s).name||s]:[s.id,s.name]));
  const available=[...names.keys()];
  if(available.length){
   this.player.skin=available.includes(playerSkin)?playerSkin:available[0];
   const pool=available.filter(id=>id!==this.player.skin);
   for(const bot of this.actors)if(bot!==this.player){
    bot.skin=pool.length?pool[Math.floor(this.random()*pool.length)]:null;
    bot.name=names.get(bot.skin)||'Przeciwnik';
   }
  }
  this.phase='play';this.player.cooldown=0;this.notice(this.mode==='training'?'STRZELNICA · 1–5 BROŃ · B BUDOWANIE':this.mode==='squads'?'DRUŻYNY · OSTATNIA DRUŻYNA WYGRYWA':'PRZETRWAJ · OSTATNI OCALAŁY WYGRYWA')}
 hasStorm(){return this.stormEnabled&&this.mode!=='training'}
 setupTraining(){
  // Reuse the city and existing characters; training never changes the map.
  const p=this.player;p.inventory=WEAPONS.map((g,kind)=>({kind,rarity:0,ammo:g.mag,reserve:999}));p.ammo=WEAPONS[0].mag;p.reserve=p.wood=999;p.smokeCount=4;
  this.actors=[p];this.loot=[];this.zone={...this.zone,x:512,z:512,r:2000,fromR:2000,toR:2000};
  for(const [i,distance]of [12,25,40,60].entries()){
   const point={x:507+(i%2?1.4:-1.4),z:507+distance},a=actor(i+1,point.x,point.z,this.random);
   Object.assign(a,{trainingTarget:true,trainingSpawn:point,yaw:Math.PI,shield:0,ammo:0,reserve:0});this.actors.push(a);
  }
 }
 resetTrainingTargets(){
  if(this.mode!=='training'||this.phase!=='play')return false;
  for(const a of this.actors)if(a.trainingTarget){Object.assign(a,{...a.trainingSpawn,y:0,vy:0,alive:true,hp:100,shield:0,respawnAt:null,damageContributors:null});a.gait=null}
  this.notice('CELE ODNOWIONE');return true;
 }
 clearTrainingBuilds(){
  if(this.mode!=='training'||this.phase!=='play')return false;
  this.builds=[];this.buildCooldown=0;this.notice('KONSTRUKCJE USUNIĘTE');return true;
 }
 endTraining(){if(this.mode!=='training'||!['play','pause'].includes(this.phase))return false;this.finish(false);return true}
 updateTraining(){
  const p=this.player;p.reserve=p.wood=999;p.smokeCount=4;for(const item of p.inventory)item.reserve=999;
  for(const a of this.actors)if(a.trainingTarget&&!a.alive&&a.respawnAt!=null&&this.time>=a.respawnAt){Object.assign(a,{...a.trainingSpawn,y:0,vy:0,alive:true,hp:100,shield:0,respawnAt:null,damageContributors:null});a.gait=null}
 }
 setupTeams(){
  for(const a of this.actors)a.team=this.mode==='squads'?Math.floor(a.id/4):a.id;
  if(this.mode!=='squads')return;
  for(const leader of this.actors.filter(a=>a.id%4===0)){
   const members=this.actors.filter(a=>a.team===leader.team&&a!==leader);
   for(const [i,a]of members.entries()){
    const angle=(i+1)*Math.PI/2,point=this.safePoint(leader.x+Math.cos(angle)*4,leader.z+Math.sin(angle)*4);
    // Dense streets can resolve several offsets to the same corner.
    let chosen=point;
    for(let n=0;n<24&&this.actors.some(b=>b!==a&&dist(b,chosen)<1.2);n++)chosen=this.safePoint(point.x+Math.cos(n)* (2+n*.3),point.z+Math.sin(n)*(2+n*.3));
    a.x=chosen.x;a.z=chosen.z;
   }
  }
 }
 sameTeam(a,b){return !!a&&!!b&&a!==b&&this.mode==='squads'&&a.team===b.team}
 livingTeams(){return new Set(this.actors.filter(a=>a.alive).map(a=>a.team))}
 teammates(){return this.actors.filter(a=>a===this.player||this.sameTeam(a,this.player))}
 botSkill(a){return a===this.player||this.sameTeam(a,this.player)?DIFFICULTIES.normal:DIFFICULTIES[this.difficulty]}
 smokeBlocks(from,to){
  for(const s of this.smokes){
   if(this.time<s.start+.3||this.time>=s.expires-.5)continue;
   const dx=to.x-from.x,dz=to.z-from.z,ox=from.x-s.x,oz=from.z-s.z,A=dx*dx+dz*dz,B=2*(ox*dx+oz*dz),C=ox*ox+oz*oz-s.radius*s.radius;let lo=0,hi=1;
   if(A<1e-8){if(C>0)continue}else{const discriminant=B*B-4*A*C;if(discriminant<0)continue;const root=Math.sqrt(discriminant);lo=Math.max(0,(-B-root)/(2*A));hi=Math.min(1,(-B+root)/(2*A));if(lo>hi)continue}
   const y1=from.y+(to.y-from.y)*lo,y2=from.y+(to.y-from.y)*hi;
   if(Math.min(y1,y2)<=s.y+4.5&&Math.max(y1,y2)>=s.y)return true;
  }return false;
 }
 throwSmoke(dir){
  const a=this.player,len=Math.hypot(dir.x,dir.y,dir.z);if(this.phase!=='play'||!a.alive||a.smokeCount<=0||this.time<(a.nextSmokeAt||0)||!Number.isFinite(len)||len<.01)return false;
  const dx=dir.x/len,dy=dir.y/len,dz=dir.z/len,origin={x:a.x,y:a.y+1.4,z:a.z},offset=this.trace(origin,{x:dx,y:dy,z:dz},.6,a.id,false),reach=Math.max(0,offset.d-.1);
  this.smokeGrenades.push({id:this.nextSmokeId++,x:a.x+dx*reach,y:a.y+1.4+dy*reach,z:a.z+dz*reach,vx:dx*12,vy:Math.max(3,dy*12+4),vz:dz*12,fuse:1});
  a.smokeCount--;a.nextSmokeAt=this.time+1.5;this.notice('GRANAT DYMNY');return true;
 }
 updateSmoke(dt){
  for(const g of this.smokeGrenades){
   g.fuse-=dt;g.vy-=10*dt;const len=Math.hypot(g.vx,g.vy,g.vz)*dt;
   if(len>.00001){const dir={x:g.vx*dt/len,y:g.vy*dt/len,z:g.vz*dt/len},hit=this.trace(g,dir,len,null,false);
    if(hit.type!=='none'){g.x=hit.x-dir.x*.05;g.y=Math.max(0,hit.y-dir.y*.05);g.z=hit.z-dir.z*.05;g.vx*=-.2;g.vz*=-.2;g.vy=hit.type==='ground'?Math.abs(g.vy)*.25:Math.min(g.vy,1)}else{g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt}
   }
   if(g.fuse<=0){const y=this.ground(g.x,g.z,g.y+.5);this.smokes.push({id:g.id,x:g.x,y,z:g.z,start:this.time,expires:this.time+10,radius:5})}
  }
  this.smokeGrenades=this.smokeGrenades.filter(g=>g.fuse>0);this.smokes=this.smokes.filter(s=>s.expires>this.time).slice(-8);
 }
 needsSupport(a){
  const p=this.player;return this.phase==='play'&&a.alive&&p.alive&&this.sameTeam(a,p)&&this.time>=(a.nextSupportAt||0)&&((p.hp<=60&&a.hp>=60&&a.medkits>0)||(p.reserve<WEAPONS[p.weapon].mag&&a.reserve>WEAPONS[a.weapon].mag*2));
 }
 shareSupplies(a){
  if(!this.needsSupport(a)||dist(a,this.player)>3.2||Math.abs(a.y-this.player.y)>1.8)return false;
  const p=this.player,from={x:a.x,y:a.y+1,z:a.z},dx=p.x-a.x,dy=p.y-a.y,dz=p.z-a.z,len=Math.hypot(dx,dy,dz);
  if(len>.01&&this.trace(from,{x:dx/len,y:dy/len,z:dz/len},len,a.id,false).d<len-.1)return false;
  let text;
  if(p.hp<=60&&a.hp>=60&&a.medkits>0){const gain=Math.min(50,100-p.hp);a.medkits--;p.hp+=gain;a.stats.healthShared+=gain;p.stats.healthReceived+=gain;text='Apteczka · +'+gain+' zdrowia'}
  else{const n=Math.min(WEAPONS[p.weapon].mag*2,Math.max(0,a.reserve-WEAPONS[a.weapon].mag*2));if(!n)return false;a.reserve-=n;p.reserve+=n;a.stats.ammoShared+=n;p.stats.ammoReceived+=n;if(a.inventory[a.slot])a.inventory[a.slot].reserve=a.reserve;p.inventory[p.slot].reserve=p.reserve;text='Amunicja · +'+n}
  a.nextSupportAt=this.time+6;a.lastPickup={time:this.time,build:true,text:'Przekazano: '+text};this.notice((a.name||'Sojusznik')+' → '+text);return true;
 }
 issueOrder(type){
  if(this.phase!=='play'||this.mode!=='squads'||!this.player.alive||!['follow','defend','collect','build'].includes(type))return false;
  const p=this.safePoint(this.player.x,this.player.z);
  this.teamPing=null;this.squadOrder={type,issued:true,serial:this.squadOrder.serial+1,point:{...p},yaw:this.player.yaw};
  for(const a of this.teammates())if(a.id){a.route=null;a.routeGoal=null;a.platformRoute=null;a.lootTarget=null;a.lootScanAt=0;a.nextOrderBuildTry=0;a.think=0;a.target=null}
  this.notice('ROZKAZ: '+({follow:'ZA MNĄ',defend:'BROŃ TEGO MIEJSCA',collect:'ZBIERAJ',build:'BUDUJ'})[type]);return true;
 }
 botOrder(a){return this.sameTeam(a,this.player)&&this.squadOrder.issued?this.squadOrder:null}
 orderAnchor(){
  const o=this.squadOrder,leader=this.player,ping=this.getPing();
  let p=o.issued&&['defend','build'].includes(o.type)?o.point:ping?.type==='place'?ping:leader;
  const d=Math.hypot(p.x-this.zone.x,p.z-this.zone.z),r=Math.max(0,this.zone.r-6),scale=Math.min(1,r/(d||1));
  return this.safePoint(this.zone.x+(p.x-this.zone.x)*scale,this.zone.z+(p.z-this.zone.z)*scale);
 }
 markTarget(origin,dir){
  if(this.phase!=='play'||!this.player.alive||![origin.x,origin.y,origin.z,dir.x,dir.y,dir.z].every(Number.isFinite))return false;
  const len=Math.hypot(dir.x,dir.y,dir.z);if(len<.01)return false;
  const hit=this.trace(origin,{x:dir.x/len,y:dir.y/len,z:dir.z/len},100,this.player.id);
  const enemy=hit.type==='actor'&&!this.sameTeam(this.player,hit.object)?hit.object:null;
  this.teamPing={type:enemy?'enemy':'place',actorId:enemy?.id??null,x:hit.x,y:Math.max(0,hit.y),z:hit.z,expires:this.time+12};
  for(const a of this.teammates())if(a.id){a.think=0;a.route=null}
  this.notice(enemy?'OZNACZONY WRÓG: '+(enemy.name||'Przeciwnik'):'OZNACZONO MIEJSCE');return true;
 }
 getPing(){
  const p=this.teamPing;if(!p||this.time>=p.expires)return null;
  if(p.actorId!=null){const a=this.actors.find(a=>a.id===p.actorId&&a.alive);return a?{...p,x:a.x,y:a.y+2.3,z:a.z}:null}return p;
 }
 openChest(e,a=this.player){
  if(this.phase!=='play'||!a.alive||e.type!=='chest'||e.taken||dist(a,e)>=(a.id?2.4:2.6)||Math.abs(a.y-e.y)>1.8||!this.botCanReachLoot(a,e))return false;
  e.taken=true;
  const kind=Math.floor(this.random()*WEAPONS.length),rarity=1+Math.floor(this.random()*3),types=['weapon','ammo',this.random()<.5?'health':'shield','wood','smoke'];
  types.forEach((type,i)=>{const angle=i*Math.PI/2,p=this.safePoint(e.x+Math.cos(angle)*.9,e.z+Math.sin(angle)*.9);this.addLoot(type,{...p,y:e.y},kind,type==='weapon'?rarity:0)});
  a.lastPickup={time:this.time,text:'Skrzynia z łupami'};a.lootTarget=null;a.route=null;if(!a.id)this.notice('SKRZYNIA OTWARTA · ZBIERZ ŁUPY');return true;
 }
 protectionRemaining(a){return a.alive?Math.max(0,(a.protectedUntil||0)-this.time-1e-8):0}
 respawnRemaining(a){return !a.alive&&a.respawnAt!=null?Math.max(0,a.respawnAt-this.time):null}
 updateRespawns(){
  if(this.mode!=='squads'||this.phase!=='play')return;
  for(const a of this.actors){
   if(a.alive||a.respawnAt==null||this.time+1e-8<a.respawnAt)continue;
   const ally=this.actors.find(b=>b.alive&&b.team===a.team);
   if(!ally){a.respawnAt=null;continue}
   const zone=this.zone,d=Math.hypot(ally.x-zone.x,ally.z-zone.z),scale=Math.min(1,Math.max(0,zone.r-4)/(d||1));
   const center={x:zone.x+(ally.x-zone.x)*scale,z:zone.z+(ally.z-zone.z)*scale};
   let point=null;
   for(let i=0;i<96;i++){
    const angle=i*2.39996,r=2+(i%12)*.6,x=center.x+Math.cos(angle)*r,z=center.z+Math.sin(angle)*r;
    if(this.free(x,z,0,.4)&&Math.hypot(x-zone.x,z-zone.z)<zone.r-.5&&!this.actors.some(b=>b.alive&&dist(b,{x,z})<1.2)){point={x,z};break}
   }
   // If the safe zone is fully obstructed, use the existing free-ground search.
   point=point||this.safePoint(center.x,center.z);
   const loadout=a.deathLoadout;
   const keep={skin:a.skin,name:a.name,team:a.team,kills:a.kills,stats:a.stats};a.stats.respawns++;
   Object.assign(a,actor(a.id,point.x,point.z,this.random),keep,{nextSmokeAt:0,nextSupportAt:0,nextPlatformAt:0,platformRoute:null,nextCoverAt:0,lootTarget:null,routeLoot:null,lootScanAt:0,lastPickup:null,respawnAt:null,protectedUntil:this.time+3,target:null,canSee:false,blocker:null,routeGoal:null,stuckTime:0,gait:null,shots:null,fireHold:0,aimPose:false,viewPitch:0});
   if(loadout)Object.assign(a,loadout);a.deathLoadout=null;
   if(!a.id){this.playerElimination=null;this.lastDamage=null;this.lastHit=null;this.hitMarker=0;this.buildMode=false;this.notice('ODRODZENIE · 3 SEKUNDY OCHRONY')}
  }
 }
 notice(text){this.events.push({text,life:3});if(this.events.length>3)this.events.shift()}
 free(x,z,y=0,r=.34,height=1.75){
  if(x<1||z<1||x>1023||z>1023)return false;
  for(const b of blockNear(this.world,x,z,r))if(y<b.h-.05&&y+height>b.y+.1&&inside(x,z,b,r))return false;
  for(const e of nearProps(this.world,x,z,r+3)){if(this.harvested.has(e.id))continue;const b=propBounds(e);if(y<b.h-.05&&y+height>(b.y||0)+.1&&inside(x,z,b,r))return false}
  for(const b of this.builds)if(b.hp>0&&b.type==='wall'&&y<b.y+3-.05&&y+height>b.y+.05&&inside(x,z,b,r))return false;for(const b of this.builds)if(b.hp>0){const ceiling=b.type==='floor'&&inside(x,z,b,r)?b.y-.12:b.type==='ramp'?rampHeight(b,x,z):null;if(ceiling!==null&&ceiling>y+.48&&ceiling<y+height-.015)return false}return true;
 }
 safePoint(x,z,radius=14){
  if(this.free(x,z,0,.4))return{x,z};
  for(let r=.5;r<=radius;r+=.5)for(let i=0;i<24;i++){const a=i/24*TAU,xx=clamp(x+Math.cos(a)*r,2,1022),zz=clamp(z+Math.sin(a)*r,2,1022);if(this.free(xx,zz,0,.4))return{x:xx,z:zz}}
  return{x:this.player.x,z:this.player.z};
 }
 ground(x,z,foot){
  let height=0;
  for(const b of this.builds){if(b.hp<=0)continue;const h=b.type==='ramp'?rampHeight(b,x,z):b.type==='floor'&&inside(x,z,b)?b.y:null;if(h!==null&&h<=foot+.48)height=Math.max(height,h)}
  for(const b of blockNear(this.world,x,z,.1))if(inside(x,z,b)&&b.h<=foot+.4)height=Math.max(height,b.h);
  for(const e of nearProps(this.world,x,z,3)){if(this.harvested.has(e.id)||e.type==='tree')continue;if(inside(x,z,e)&&e.h<=foot+.4)height=Math.max(height,e.h)}return height;
 }
 surfaceAt(x,z,y=0){
  for(const b of this.builds)if(b.hp>0){const top=b.type==='ramp'?rampHeight(b,x,z):b.type==='floor'&&inside(x,z,b)?b.y:null;if(top!==null&&Math.abs(y-top)<.28)return 'wood'}
  for(const e of nearProps(this.world,x,z,2))if(!this.harvested.has(e.id)&&e.type==='crate'&&inside(x,z,e)&&Math.abs(y-e.h)<.28)return 'wood';
  if(y>.3)return 'concrete';
  const cx=((x%24)+24)%24,cz=((z%24)+24)%24;
  return cx<5.5||cz<5.5?'asphalt':cx<8||cz<8||cx>22||cz>22?'concrete':'grass';
 }
 updateStance(a,wanted,dt){
  a.crouchBlocked=!wanted&&(a.crouch||0)>.001&&!this.free(a.x,a.z,a.y,a.radius,1.75);
  a.crouching=!!wanted||a.crouchBlocked;const target=Number(a.crouching);
  a.crouch=(a.crouch||0)+(target-(a.crouch||0))*(1-Math.exp(-dt*14));if(Math.abs(a.crouch-target)<.001)a.crouch=target;
 }
 move(a,dx,dz,dt,jump=false){
  if(!a.alive)return;const ox=a.x,oz=a.z,oldY=a.y,oldPhase=a.gait?.phase||0,wasGrounded=a.grounded;
  let impact=0;
  if(this.free(a.x+dx,a.z,a.y,a.radius,collisionHeight(a)))a.x+=dx;if(this.free(a.x,a.z+dz,a.y,a.radius,collisionHeight(a)))a.z+=dz;
  const floor=this.ground(a.x,a.z,a.y);a.coyote=a.grounded?.12:Math.max(0,(a.coyote||0)-dt);a.jumpBuffer=jump?.12:Math.max(0,(a.jumpBuffer||0)-dt);
  if(a.jumpBuffer>0&&a.coyote>0){a.vy=7.6;a.grounded=false;a.coyote=0;a.jumpBuffer=0}
  if(a.grounded&&floor>=a.y-.55){a.y=floor;a.vy=0}else{
   a.vy-=20*dt;a.y+=a.vy*dt;
   if(a.vy>0)for(const b of this.builds){const ceiling=b.type==='floor'&&inside(a.x,a.z,b)?b.y:b.type==='ramp'?rampHeight(b,a.x,a.z):null;if(b.hp>0&&ceiling!==null&&oldY+collisionHeight(a)<=ceiling+.02&&a.y+collisionHeight(a)>ceiling){a.y=ceiling-collisionHeight(a);a.vy=0}}
   if(a.y<=floor){impact=-a.vy;a.y=floor;a.vy=0;a.grounded=true}else a.grounded=false;
  }
  a.walk+=Math.hypot(a.x-ox,a.z-oz)*2.8;
  updateGait(a,a.x-ox,a.z-oz,dt,floor,impact);
  const distance=Math.hypot(a.x-ox,a.z-oz),speed=dt>0?distance/dt:0;
  if(dt>0&&this.phase==='play'&&a.grounded&&((!wasGrounded&&impact>3)||(speed>.6&&distance>.002&&Math.floor(oldPhase*2)!==Math.floor((a.gait?.phase||0)*2)))){
   this.footsteps.push({id:this.nextFootstepId++,time:this.time,actorId:a.id,x:a.x,y:a.y,z:a.z,surface:this.surfaceAt(a.x,a.z,a.y),speed,crouching:crouchAmount(a)>.5,landing:!wasGrounded});if(this.footsteps.length>96)this.footsteps.shift();
  }
 }

 trace(origin,dir,max=100,ignore=null,bodies=true){let result={d:max,type:'none',object:null};const end={x:origin.x+dir.x*max,z:origin.z+dir.z*max};const minX=Math.min(origin.x,end.x)-1,maxX=Math.max(origin.x,end.x)+1,minZ=Math.min(origin.z,end.z)-1,maxZ=Math.max(origin.z,end.z)+1;for(const b of blockNear(this.world,(minX+maxX)/2,(minZ+maxZ)/2,Math.max(maxX-minX,maxZ-minZ)/2+7)){if(b.x+7<minX||b.x-7>maxX||b.z+7<minZ||b.z-7>maxZ)continue;const d=boxHit(origin,dir,b,result.d);if(d<result.d)result={d,type:'building',object:b}}for(const b of this.builds){if(b.hp<=0)continue;let d;if(b.type==='ramp'){
 const s=Math.sin(b.rot),c=Math.cos(b.rot),along=(origin.x-b.x)*s+(origin.z-b.z)*c,va=dir.x*s+dir.z*c,den=dir.y-va*.75;
 d=Math.abs(den)<1e-8?Infinity:(b.y+1.5+along*.75-origin.y)/den;const x=origin.x+dir.x*d,z=origin.z+dir.z*d;if(d<.02||rampHeight(b,x,z)===null)d=Infinity;
 }else d=boxHit(origin,dir,b.type==='floor'?{...b,y:b.y-.12,h:.16}:b,result.d);if(d<result.d)result={d,type:'build',object:b}}
 for(const e of nearProps(this.world,(minX+maxX)/2,(minZ+maxZ)/2,Math.max(maxX-minX,maxZ-minZ)/2+3)){if(this.harvested.has(e.id))continue;const d=boxHit(origin,dir,propBounds(e),result.d);if(d<result.d)result={d,type:'prop',object:e}}
 if(bodies)for(const a of this.actors){if(!a.alive||a.id===ignore)continue;const d=boxHit(origin,dir,{x:a.x,z:a.z,y:a.y,w:.65,d:.65,h:actorHeight(a)},result.d);if(d<result.d)result={d,type:'actor',object:a}}
 if(dir.y<-.00001){const d=-origin.y/dir.y;if(d>.02&&d<result.d)result={d,type:'ground',object:null}}return{...result,x:origin.x+dir.x*result.d,y:origin.y+dir.y*result.d,z:origin.z+dir.z*result.d}}
 damage(target,amount,attacker=null,storm=false){if(storm&&!this.hasStorm()||!target.alive||this.phase!=='play'||!Number.isFinite(amount)||amount<=0||this.mode==='training'&&target===this.player||this.protectionRemaining(target)>0||!storm&&this.sameTeam(target,attacker))return;
  const actual=Math.min(target.hp,Math.max(0,amount-(storm?0:target.shield)))+(storm?0:Math.min(target.shield,amount));target.stats.damageTaken+=actual;
  if(attacker&&attacker!==target&&!storm){attacker.stats.damageDealt+=actual;(target.damageContributors??=new Map()).set(attacker.id,this.time)}
  if(target.id===0)this.lastDamage={time:this.time,amount,storm,shield:target.shield>0&&!storm,from:attacker?{x:attacker.x,z:attacker.z}:null};if(!storm){const shield=Math.min(target.shield,amount);target.shield-=shield;amount-=shield}target.hp=Math.max(0,target.hp-amount);if(target.hp>0)return;target.deathLoadout={medkits:target.medkits,smokeCount:target.smokeCount,weapon:target.weapon,ammo:target.ammo,reserve:target.reserve,slot:target.slot,wood:target.wood,inventory:target.inventory.map(item=>({...item}))};target.alive=false;target.respawnAt=this.mode==='training'?this.time+3:this.mode==='squads'?this.time+10:null;
  for(const [id,at]of target.damageContributors||[])if(id!==attacker?.id&&this.time-at<=10){const helper=this.actors.find(a=>a.id===id);if(helper&&helper!==target)helper.stats.assists++}target.damageContributors=null;if(attacker){attacker.kills++;this.feed.unshift({text:(attacker.id?attacker.name||'Przeciwnik':'Ty')+' → '+(target.id?target.name||'Przeciwnik':'Ty'),life:7})}if(target.id&&this.mode==='solo'){this.addLoot('weapon',target,target.weapon,1);this.addLoot('ammo',target,target.weapon);this.addLoot('wood',target)}if(target.id===0)this.playerElimination={name:storm?'Strefa':attacker?.name||'Nieznany przeciwnik',id:storm?null:attacker?.id};
  if(this.mode==='training')return;
  if(this.mode==='squads'){
   const teams=this.livingTeams(),ours=this.player.team;
   if(!teams.has(target.team))for(const a of this.actors)if(a.team===target.team)a.respawnAt=null;
   if(!teams.has(ours)){const death=this.playerElimination||{};this.finish(false,death.name,death.id)}
   else if(teams.size===1)this.finish(true);
   else if(target.id===0)this.notice('ODRODZENIE ZA 10 S · OBSERWUJESZ SOJUSZNIKA');
  }else if(target.id===0)this.finish(false,this.playerElimination.name,this.playerElimination.id);else if(this.actors.filter(a=>a.alive).length===1&&this.player.alive)this.finish(true)}
 finish(win,eliminatedBy=null,eliminatedById=null){if(this.phase==='over')return;this.phase='over';for(const a of this.actors)a.respawnAt=null;this.result={participants:this.actors.length,botCount:this.actors.length-1,stormEnabled:this.hasStorm(),stats:{...this.player.stats},teamSupport:this.teammates().reduce((s,a)=>({health:s.health+a.stats.healthShared,ammo:s.ammo+a.stats.ammoShared,builds:s.builds+a.stats.buildsPlaced}),{health:0,ammo:0,builds:0}),win,eliminatedBy:win?null:eliminatedBy,eliminatedById:win?null:eliminatedById,mode:this.mode,teamKills:this.teammates().reduce((n,a)=>n+a.kills,0),place:this.mode==='training'?null:(this.mode==='squads'?this.livingTeams().size:this.actors.filter(a=>a.alive).length)+(win?0:1),kills:this.player.kills,time:this.time};this.notice(win?'ZWYCIĘSTWO!':'KONIEC MECZU')}
 fire(a,direction,options={}){if(this.phase!=='play'||!a.alive||a.cooldown>0||a.reload>0)return false;const gun=WEAPONS[a.weapon];if(a.ammo<=0){this.reloadActor(a);return false}if(this.mode==='training'&&a!==this.player)return false;a.stats.shotsFired++;a.ammo--;a.cooldown=gun.rate;a.flash=.08;a.fireHold=.36;
  (a.shots??=[]).unshift({age:0,aimed:!!options.aim,drift:Math.sin(a.ammo*2.4+1)});
  if(a.id)a.viewPitch=Math.asin(clamp(direction.y,-1,1));const origin={x:a.x,y:a.y+muzzleHeight(a),z:a.z},rarity=a.inventory[a.slot]?.rarity||0;let hit=false,headHit=false;for(let n=0;n<gun.pellets;n++){const dir={x:direction.x+(this.random()-.5)*gun.spread*(options.aim?.38:1),y:direction.y+(this.random()-.5)*gun.spread*(options.aim?.38:1),z:direction.z+(this.random()-.5)*gun.spread*(options.aim?.38:1)};const len=Math.hypot(dir.x,dir.y,dir.z);dir.x/=len;dir.y/=len;dir.z/=len;const result=this.trace(origin,dir,gun.range,a.id);if(result.type==='actor'&&!this.sameTeam(a,result.object)&&this.protectionRemaining(result.object)===0){const head=result.y>result.object.y+actorHeight(result.object)-.32+.12*crouchAmount(result.object),mult=head?(gun.pellets>1?1.2:1.6):1,falloff=gun.pellets>1?clamp(1-result.d/45,.35,1):clamp(1-Math.max(0,result.d-25)/200,.65,1),damage=gun.damage*(1+rarity*.12)*mult*falloff*(a.id?.78*this.botSkill(a).damage:1);if(!hit)a.stats.shotsHit++;if(head&&!headHit)a.stats.headshots++;headHit=headHit||head;this.damage(result.object,damage,a);if(!a.id)this.lastHit={time:this.time,amount:Math.round(damage),head,shield:result.object.shield>0};hit=true}if(result.type==='prop'){this.hurtProp(result.object,gun.damage)}if(result.type==='build'){result.object.hp-=gun.damage;if(result.object.hp<=0)this.notice('KONSTRUKCJA ZNISZCZONA')}if(n===0)this.tracers.push({actorId:a.id,from:origin,to:result,life:.08,player:a.id===0})}if(a.inventory[a.slot])a.inventory[a.slot].ammo=a.ammo;if(!a.id){if(hit)this.hitMarker=.15}return true}
 hurtProp(prop,amount){if(this.harvested.has(prop.id))return;prop.hp-=amount;if(prop.hp<=0)this.harvested.add(prop.id)}

 reloadActor(a){if(a.reload>0||a.ammo>=WEAPONS[a.weapon].mag||a.reserve<=0)return false;a.reload=WEAPONS[a.weapon].reload;return true}
 selectSlot(slot){const a=this.player;if(!a.inventory[slot])return false;a.inventory[a.slot].ammo=a.ammo;a.inventory[a.slot].reserve=a.reserve;if(a.slot!==slot)a.shots=null;a.slot=slot;a.weapon=a.inventory[slot].kind;a.ammo=a.inventory[slot].ammo;a.reserve=a.inventory[slot].reserve;a.reload=0;return true}
 addLoot(type,pos,kind=0,rarity=0){this.loot.push({id:this.loot.length+this.time*1000,type,x:pos.x,z:pos.z,y:pos.y||0,kind,rarity,taken:false})}
 nearestLoot(){
  let best=null,d=2.6;const a=this.player;if(!a.alive)return null;
  for(const e of this.loot){const dd=dist(e,a);if(e.taken||dd>=d||Math.abs(e.y-a.y)>=2||e.type==='shield'&&a.shield>=100||e.type==='health'&&a.hp>=100||e.type==='smoke'&&a.smokeCount>=4)continue;
   const origin={x:a.x,y:a.y+1,z:a.z},dy=e.y+.2-origin.y,len=Math.hypot(e.x-a.x,dy,e.z-a.z);const hit=this.trace(origin,{x:(e.x-a.x)/len,y:dy/len,z:(e.z-a.z)/len},len,a.id,false);
   if(hit.d<len-.1)continue;best=e;d=dd;
  }return best;
 }

 pickup(){const e=this.nearestLoot(),a=this.player;if(this.phase!=='play'||!e)return false;if(e.type==='chest')return this.openChest(e,a);if(e.type==='weapon'){const slot=a.inventory.findIndex(g=>g.kind===e.kind);if(slot>=0){a.inventory[slot].rarity=Math.max(a.inventory[slot].rarity,e.rarity);a.inventory[slot].reserve+=WEAPONS[e.kind].mag*2;if(slot===a.slot)a.reserve=a.inventory[slot].reserve;this.selectSlot(slot)}else{if(a.inventory.length>=5)return false;a.inventory.push({kind:e.kind,rarity:e.rarity,ammo:WEAPONS[e.kind].mag,reserve:WEAPONS[e.kind].mag*3});this.selectSlot(a.inventory.length-1)}}else if(e.type==='smoke'){if(a.smokeCount>=4)return false;a.smokeCount++}else if(e.type==='ammo'){a.reserve+=WEAPONS[a.weapon].mag*3;a.inventory[a.slot].reserve=a.reserve}else if(e.type==='wood')a.wood+=50;else if(e.type==='shield'){if(a.shield>=100)return false;a.shield=Math.min(100,a.shield+50)}else if(e.type==='health'){if(a.hp>=100)return false;a.hp=Math.min(100,a.hp+50)}e.taken=true;this.notice(e.type==='weapon'?'PODNIESIONO: '+WEAPONS[e.kind].name:e.type==='wood'?'+50 DREWNA':e.type==='shield'?'+50 OSŁONY':e.type==='health'?'+50 ZDROWIA':'UZUPEŁNIONO AMUNICJĘ');return true}
 previewBuild(){const a=this.player,rot=this.buildRotation*Math.PI/2,x=Math.round((a.x+Math.sin(a.yaw)*4)/4)*4,z=Math.round((a.z+Math.cos(a.yaw)*4)/4)*4,y=Math.max(0,Math.round(a.y/3)*3),wall=this.buildType==='wall',across=(this.buildRotation%2)===0;const b={type:this.buildType,x,z,y,rot,w:wall?(across?4:.18):4,d:wall?(across?.18:4):4,h:wall?3:this.buildType==='ramp'?3:.16,hp:200,id:this.nextBuild};let reason='';if(a.wood<10)reason='BRAK DREWNA';if(x<3||z<3||x>1021||z>1021)reason='POZA MAPĄ';if(blockNear(this.world,x,z,4).some(o=>y<o.h&&Math.abs(o.x-x)<7+b.w/2&&Math.abs(o.z-z)<7+b.d/2))reason='BUDYNEK BLOKUJE MIEJSCE';if(this.builds.some(o=>o.hp>0&&o.type===b.type&&Math.abs(o.x-x)<.1&&Math.abs(o.z-z)<.1&&Math.abs(o.y-y)<.1&&(o.rot===rot||b.type==='floor'||b.type==='wall'&&Math.abs(Math.sin(o.rot-rot))<.01)))reason='JUŻ ZBUDOWANO';if(this.actors.some(o=>o.alive&&wall&&inside(o.x,o.z,b,.4)&&o.y<b.y+3&&o.y+collisionHeight(o)>b.y))reason='POSTAĆ STOI W TYM MIEJSCU';if(nearProps(this.world,x,z,6).some(e=>!this.harvested.has(e.id)&&y<e.h&&boundsOverlap(b,propBounds(e))))reason='PRZESZKODA BLOKUJE MIEJSCE';if(y>0&&!this.builds.some(o=>o.hp>0&&Math.hypot(o.x-x,o.z-z)<6&&Math.abs((o.type==='ramp'?o.y+3:o.y)-y)<.2))reason='BRAK PODPARCIA';return{...b,valid:!reason,reason}}
 placeBuild(){if(this.phase!=='play'||!this.player.alive||!this.buildMode||this.buildCooldown>0)return false;const b=this.previewBuild();if(!b.valid){this.notice(b.reason);return false}if(this.mode!=='training')this.player.wood-=10;this.player.stats.buildsPlaced++;this.builds.push({...b,id:this.nextBuild++});this.buildCooldown=.18;return true}
 removeBuild(direction=null){
  if(this.phase!=='play'||!this.player.alive)return false;const a=this.player,origin={x:a.x,y:a.y+1.1,z:a.z},hit=this.trace(origin,direction||{x:Math.sin(a.yaw),y:0,z:Math.cos(a.yaw)},6,a.id,false);
  if(hit.type!=='build')return false;hit.object.hp=0;a.wood+=5;this.notice('ROZEBRANO · +5 DREWNA');return true;
 }

 harvest(){
  const a=this.player;if(this.phase!=='play'||!a.alive||a.cooldown>0)return false;let best=null,d=2.8;
  for(const e of nearProps(this.world,a.x,a.z,3)){
   if(this.harvested.has(e.id)||Math.abs(a.y-(e.y||0))>1.8)continue;const dd=dist(e,a);if(dd>=d)continue;
   const origin={x:a.x,y:a.y+1,z:a.z},dy=(e.y||0)+Math.min(e.h*.5,1.1)-origin.y,len=Math.hypot(e.x-a.x,dy,e.z-a.z)||1;
   const hit=this.trace(origin,{x:(e.x-a.x)/len,y:dy/len,z:(e.z-a.z)/len},len+.1,a.id,false);
   if(hit.type!=='prop'||hit.object!==e)continue;best=e;d=dd;
  }
  if(!best)return false;a.cooldown=.55;this.hurtProp(best,40);a.wood+=20;this.notice('+20 DREWNA');return true;
 }

 updateZone(dt){
  if(!this.hasStorm())return;
  const z=this.zone;z.timer-=dt;
  if(z.stage==='shrink'){const t=clamp(1-z.timer/z.duration,0,1);z.r=z.fromR+(z.toR-z.fromR)*t;z.x=z.fromX+(z.toX-z.fromX)*t;z.z=z.fromZ+(z.toZ-z.fromZ)*t}
  if(z.timer>0)return;
  if(z.stage==='wait'){
   z.stage='shrink';z.index++;z.fromR=z.r;z.fromX=z.x;z.fromZ=z.z;z.toR=Math.max(8,z.r*.58);
   z.toX=z.x;z.toZ=z.z;
   // Every future centre is accessible on foot and its circle stays in the old one.
   const maxOffset=Math.max(0,z.r-z.toR);
   for(let i=0;i<100;i++){const angle=this.random()*TAU,r=maxOffset*this.random()*.65,x=z.x+Math.cos(angle)*r,zz=z.z+Math.sin(angle)*r;if(this.free(x,zz,0,.7)){z.toX=x;z.toZ=zz;break}}
   z.duration=35;z.timer=35;this.notice('STREFA SIĘ KURCZY');
  }else{z.stage='wait';z.duration=z.r<=8?8:25;z.timer=z.duration}
 }
 botLootScore(a,e){
  if(e.taken||Math.abs(e.y-a.y)>=1.8)return 0;
  if(e.type==='chest')return 3;
  if(e.type==='health')return a.hp<100?4+(100-a.hp)/25:this.sameTeam(a,this.player)&&a.medkits<2?1.5:0;
  if(e.type==='shield')return a.shield<100?3+(100-a.shield)/50:0;
  if(e.type==='ammo')return a.reserve<WEAPONS[a.weapon].mag*4?4:0;
  if(e.type==='wood')return a.wood<200?1:0;
  if(e.type==='weapon'){
   const owned=a.inventory.find(g=>g.kind===e.kind),rarity=owned?.rarity??(a.weapon===e.kind?0:-1);
   return e.rarity>rarity?2+e.rarity:0;
  }
  return 0;
 }
 botCanReachLoot(a,e){
  const dx=e.x-a.x,dy=e.y+.2-(a.y+1),dz=e.z-a.z,len=Math.hypot(dx,dy,dz);
  return len<.01||this.trace({x:a.x,y:a.y+1,z:a.z},{x:dx/len,y:dy/len,z:dz/len},len,a.id,false).d>=len-.1;
 }
 botPickup(a,e){
  if(this.phase!=='play'||this.mode!=='squads'||!a.id||!a.alive||dist(a,e)>=2.4||!this.botLootScore(a,e)||!this.botCanReachLoot(a,e))return false;
  if(this.player.alive&&this.sameTeam(a,this.player)&&dist(this.player,e)<2.6)return false;
  if(e.type==='chest')return this.openChest(e,a);
  if(!a.inventory.length){a.slot=0;a.inventory.push({kind:a.weapon,rarity:0,ammo:a.ammo,reserve:a.reserve})}
  const current=a.inventory[a.slot];current.ammo=a.ammo;current.reserve=a.reserve;
  if(e.type==='weapon'){
   let slot=a.inventory.findIndex(g=>g.kind===e.kind);
   if(slot<0){if(a.inventory.length>=5)return false;slot=a.inventory.length;a.inventory.push({kind:e.kind,rarity:e.rarity,ammo:WEAPONS[e.kind].mag,reserve:WEAPONS[e.kind].mag*3})}
   else{a.inventory[slot].rarity=Math.max(a.inventory[slot].rarity,e.rarity);a.inventory[slot].reserve+=WEAPONS[e.kind].mag*2}
   const candidate=a.inventory[slot],rank=g=>g.rarity*2+[1,3,2,2.5,2.5][g.kind];
   if(slot===a.slot||rank(candidate)>rank(current)){
    if(slot!==a.slot){a.reload=0;a.shots=null}a.slot=slot;a.weapon=candidate.kind;a.ammo=candidate.ammo;a.reserve=candidate.reserve;
   }
  }else if(e.type==='ammo'){a.reserve+=WEAPONS[a.weapon].mag*3;current.reserve=a.reserve}
  else if(e.type==='wood')a.wood+=50;
  else if(e.type==='shield')a.shield=Math.min(100,a.shield+50);
  else if(e.type==='health'){if(a.hp<100)a.hp=Math.min(100,a.hp+50);else a.medkits++}
  e.taken=true;a.lootTarget=null;a.route=null;
  a.lastPickup={time:this.time,text:e.type==='weapon'?WEAPONS[e.kind].name:({ammo:'Amunicja',wood:'Drewno',shield:'Osłona',health:'Apteczka'})[e.type]};return true;
 }
 findBotLoot(a){
  if(this.mode!=='squads')return null;
  const leader=this.actors.find(b=>b.alive&&b.team===a.team),order=this.botOrder(a),anchor=order?this.orderAnchor():leader;let best=null,score=0;
  for(const e of this.loot){
   const need=this.botLootScore(a,e),d=dist(a,e);
   if(order&&(order.type==='follow'&&d>2.4||order.type==='defend'&&dist(anchor,e)>8||order.type==='build'&&e.type!=='wood'&&e.type!=='chest'))continue;
   if(!need||d>(order?.type==='collect'?18:10)||Math.hypot(e.x-this.zone.x,e.z-this.zone.z)>this.zone.r-3||anchor&&anchor!==a&&dist(anchor,e)>(order?.type==='collect'?28:18))continue;
   // Leave items within the player's immediate pickup range to the player.
   if(this.player.alive&&this.sameTeam(a,this.player)&&dist(this.player,e)<2.6)continue;
   const value=need/(1+d*.35);if(value<=score||!this.free(e.x,e.z,a.y,.34)||!this.botCanReachLoot(a,e))continue;
   best=e;score=value;
  }return best;
 }
 botBuildCover(a,target){
  if(this.phase!=='play'||this.mode!=='squads'||!this.sameTeam(a,this.player)||!a.alive||!target?.alive||this.sameTeam(a,target)||!a.grounded||a.y>.1||a.wood<10||this.time<(a.nextCoverAt||0))return false;
  const distance=dist(a,target);if(distance<10||distance>28||a.hp+a.shield>=120)return false;
  const dx=target.x-a.x,dz=target.z-a.z,across=Math.abs(dz)>=Math.abs(dx);
  const b={id:this.nextBuild,type:'wall',x:a.x+dx/distance*2.8,z:a.z+dz/distance*2.8,y:0,w:across?4:.18,d:across?.18:4,h:3,hp:200,rot:across?0:Math.PI/2,ownerId:a.id,team:a.team};
  if(b.x<3||b.z<3||b.x>1021||b.z>1021||Math.hypot(b.x-this.zone.x,b.z-this.zone.z)>this.zone.r-2)return false;
  if(blockNear(this.world,b.x,b.z,4).some(o=>boundsOverlap(b,o))||nearProps(this.world,b.x,b.z,6).some(o=>!this.harvested.has(o.id)&&boundsOverlap(b,propBounds(o)))||this.builds.some(o=>o.hp>0&&o.y<3&&boundsOverlap(b,o))||this.actors.some(o=>o.alive&&o.y<3&&inside(o.x,o.z,b,.4)))return false;
  this.builds.push(b);this.nextBuild++;a.wood-=10;a.nextCoverAt=this.time+12;a.stats.buildsPlaced++;a.lastPickup={time:this.time,build:true,text:'Ściana · −10 drewna'};return true;
 }
 botBuildPlatform(a,target,ordered=false){
  if(this.phase!=='play'||this.mode!=='squads'||!this.sameTeam(a,this.player)||!a.alive||!a.grounded||a.y>.1||a.wood<20||a.platformRoute||this.time<(a.nextPlatformAt||0)||!target?.alive||this.sameTeam(a,target)||!ordered&&a.hp+a.shield<120)return false;
  const distance=dist(a,target);if(distance<12||distance>40)return false;
  const dx=target.x-a.x,dz=target.z-a.z,alongX=Math.abs(dx)>Math.abs(dz),sx=alongX?Math.sign(dx):0,sz=alongX?0:Math.sign(dz),rot=Math.atan2(sx,sz);
  const ramp={id:this.nextBuild,type:'ramp',x:a.x+sx*3.2,z:a.z+sz*3.2,y:0,w:4,d:4,h:3,hp:200,rot,ownerId:a.id,team:a.team};
  const floor={...ramp,id:this.nextBuild+1,type:'floor',x:ramp.x+sx*4,z:ramp.z+sz*4,y:3,h:.16,rot:0};
  for(const b of [ramp,floor]){
   if(b.x<3||b.z<3||b.x>1021||b.z>1021||Math.hypot(b.x-this.zone.x,b.z-this.zone.z)>this.zone.r-5)return false;
   if(blockNear(this.world,b.x,b.z,4).some(o=>b.y<o.h&&boundsOverlap(b,o))||nearProps(this.world,b.x,b.z,6).some(o=>!this.harvested.has(o.id)&&b.y<o.h&&boundsOverlap(b,propBounds(o)))||this.builds.some(o=>o.hp>0&&o.y<b.y+b.h+.1&&o.y+o.h>b.y-.1&&boundsOverlap(b,o)))return false;
   if(this.actors.some(o=>o.alive&&o.y+collisionHeight(o)>b.y-.12&&o.y<b.y+b.h&&inside(o.x,o.z,b,.4)))return false;
  }
  // The ramp rests on the ground; the adjoining floor touches its upper edge.
  this.builds.push(ramp,floor);this.nextBuild+=2;a.stats.buildsPlaced+=2;a.wood-=20;a.nextPlatformAt=this.time+18;
  a.platformRoute={ids:[ramp.id,floor.id],expires:this.time+10,points:[{x:ramp.x-sx*2.15,z:ramp.z-sz*2.15},{x:ramp.x+sx*1.95,z:ramp.z+sz*1.95},{x:floor.x,z:floor.z}]};
  a.route=null;a.lastPickup={time:this.time,build:true,text:'Rampa + podłoga · −20 drewna'};return true;
 }
 botFollowPlatform(a,dt){
  const plan=a.platformRoute;if(!plan)return false;
  if(this.time>plan.expires||plan.ids.some(id=>!this.builds.some(b=>b.id===id&&b.hp>0))){a.platformRoute=null;return false}
  while(plan.points.length&&dist(a,plan.points[0])<.18)plan.points.shift();
  if(!plan.points.length){a.platformRoute=null;return false}
  const p=plan.points[0],dx=p.x-a.x,dz=p.z-a.z,len=Math.hypot(dx,dz);a.yaw=Math.atan2(dx,dz);this.move(a,dx/len*Math.min(3*dt,len),dz/len*Math.min(3*dt,len),dt);return true;
 }
 botBuildForOrder(a){
  const order=this.botOrder(a);if(order?.type!=='build'||a.orderBuilt===order.serial||this.time<(a.nextOrderBuildTry||0)||dist(a,this.orderAnchor())>12)return false;
  a.nextOrderBuildTry=this.time+1;
  for(let i=0;i<4;i++){const yaw=order.yaw+i*Math.PI/2,target={alive:true,team:-1,x:a.x+Math.sin(yaw)*20,z:a.z+Math.cos(yaw)*20};if(this.botBuildPlatform(a,target,true)){a.orderBuilt=order.serial;return true}}
  return false;
 }
 botThink(a,dt){
  const skill=this.botSkill(a),order=this.botOrder(a),anchor=order?this.orderAnchor():null,ping=this.sameTeam(a,this.player)?this.getPing():null;
  a.think-=dt;
  if(a.think<=0){
   a.think=skill.reaction+this.random()*skill.jitter;let target=null,d=skill.vision;
   for(const b of this.actors){if(b===a||!b.alive||this.sameTeam(a,b)||order?.type==='defend'&&dist(b,anchor)>24||this.smokeBlocks({x:a.x,y:a.y+muzzleHeight(a),z:a.z},{x:b.x,y:b.y+aimHeight(b),z:b.z}))continue;const dd=dist(a,b);if(dd<d){d=dd;target=b}}
   if(ping?.type==='enemy'){const marked=this.actors.find(b=>b.id===ping.actorId&&b.alive);if(marked&&dist(a,marked)<45&&!this.smokeBlocks({x:a.x,y:a.y+muzzleHeight(a),z:a.z},{x:marked.x,y:marked.y+aimHeight(marked),z:marked.z})&&(!order||order.type!=='defend'||dist(marked,anchor)<24)){target=marked;d=dist(a,marked)}}
   a.target=target;a.canSee=false;a.blocker=null;
   if(target&&d<30){const dx=target.x-a.x,dz=target.z-a.z,dy=target.y+aimHeight(target)-(a.y+muzzleHeight(a)),len=Math.hypot(dx,dz,dy)||1;const shot=this.trace({x:a.x,y:a.y+muzzleHeight(a),z:a.z},{x:dx/len,y:dy/len,z:dz/len},len,a.id,false);a.canSee=shot.d>=len-.5;if(shot.type==='build'||shot.type==='prop')a.blocker=shot}
  }
  if(this.mode==='squads'&&(!a.lootScanAt||this.time>=a.lootScanAt)){a.lootScanAt=this.time+.5;a.lootTarget=this.findBotLoot(a)}
  const target=a.target?.alive&&!this.sameTeam(a,a.target)?a.target:null,outside=this.hasStorm()&&Math.hypot(a.x-this.zone.x,a.z-this.zone.z)>this.zone.r-5;
  if(!outside)this.shareSupplies(a);
  if(outside)a.platformRoute=null;
  if(!outside&&this.botFollowPlatform(a,dt))return;
  if(!outside&&this.botBuildForOrder(a)){this.move(a,0,0,dt);return}
  if(a.lootTarget&&(a.lootTarget.taken||!this.botLootScore(a,a.lootTarget))){a.lootTarget=null;a.route=null}
  if(!outside&&a.lootTarget)this.botPickup(a,a.lootTarget);
  const obscured=target&&this.smokeBlocks({x:a.x,y:a.y+muzzleHeight(a),z:a.z},{x:target.x,y:target.y+aimHeight(target),z:target.z});if(obscured){a.canSee=false;a.blocker=null;a.target=null}
  if(target&&!obscured&&!outside&&(!order||dist(a,anchor)<12||dist(a,target)<8)&&dist(a,target)<28&&(a.canSee||a.blocker)){
   if(a.canSee&&(!order||order.type==='defend')&&this.botBuildPlatform(a,target)){this.move(a,0,0,dt);return}
   if(a.canSee&&(!order||order.type==='defend')&&this.botBuildCover(a,target)){a.think=0;this.move(a,0,0,dt);return}
   a.yaw=Math.atan2(target.x-a.x,target.z-a.z);
   const cover=a.blocker?.type==='build'&&a.blocker.object.team===a.team;
   if(cover){const side=a.id%2?1:-1;this.move(a,Math.cos(a.yaw)*side*1.8*dt,-Math.sin(a.yaw)*side*1.8*dt,dt);return}
   const point=a.canSee?{x:target.x,y:target.y+aimHeight(target),z:target.z}:a.blocker,dx=point.x-a.x,dz=point.z-a.z,dy=point.y-(a.y+muzzleHeight(a)),len=Math.hypot(dx,dz,dy)||1;
   a.yaw=Math.atan2(dx,dz);
   if(a.ammo>0){const miss=a.canSee?skill.miss:.005;this.fire(a,{x:dx/len+(this.random()-.5)*miss,y:dy/len+(this.random()-.5)*miss,z:dz/len+(this.random()-.5)*miss})}
   else if(a.reserve>0)this.reloadActor(a);
   else if(a.canSee&&dist(a,target)<1.4&&a.cooldown<=0){a.cooldown=1;this.damage(target,8,a)}
   if(a.ammo>0||a.reserve>0){const side=a.canSee?(a.id%2?1:-1)*.65:0;this.move(a,Math.cos(a.yaw)*side*dt,-Math.sin(a.yaw)*side*dt,dt);return}
  }
  const leader=this.mode==='squads'?this.actors.find(b=>b.alive&&b.team===a.team):null;
  const regroup=leader&&leader!==a&&(!target||dist(a,target)>32);
  const formation=regroup?{x:leader.x+Math.sin(a.id)*4,z:leader.z+Math.cos(a.id)*4}:null;
  const lootGoal=!outside&&(!target||!a.canSee&&dist(a,target)>15)?a.lootTarget:null;
  if(a.routeLoot!==lootGoal){a.route=null;a.routeLoot=lootGoal}
  const commandGoal=order?{x:anchor.x+Math.sin(a.id)* (order.type==='build'?6:3),z:anchor.z+Math.cos(a.id)*(order.type==='build'?6:3)}:ping?.type==='place'?this.orderAnchor():null;
  const supportGoal=!outside&&this.needsSupport(a)&&dist(a,this.player)<24&&(!order||order.type!=='defend'||dist(this.player,anchor)<12)?this.player:null;
  const rawGoal=outside?{x:this.zone.x,z:this.zone.z}:supportGoal||lootGoal||commandGoal||formation||(!obscured&&target)||{x:this.zone.x+Math.sin(a.id)*8,z:this.zone.z+Math.cos(a.id)*8};
  const goal=this.safePoint(rawGoal.x,rawGoal.z);if(dist(a,goal)<1){this.move(a,0,0,dt);return}
  // Retain a route until it is finished, the target moves, or the actor gets stuck.
  // Recreating it every two seconds sent bots back to the previous junction.
  if(!a.route?.length||!a.routeGoal||dist(a.routeGoal,goal)>(order?2:10)||(a.stuckTime||0)>.8){
   a.stuckTime=0;a.routeGoal={...goal};
   const sx=clamp(Math.round((a.x-3)/24)*24+3,3,1011),sz=clamp(Math.round((a.z-3)/24)*24+3,3,1011),gx=clamp(Math.round((goal.x-3)/24)*24+3,3,1011),gz=clamp(Math.round((goal.z-3)/24)*24+3,3,1011),length=dist(a,goal);
   const direct=this.trace({x:a.x,y:a.y+1,z:a.z},{x:(goal.x-a.x)/length,y:0,z:(goal.z-a.z)/length},Math.min(70,length),a.id,false);
   a.route=length<70&&direct.d>=length-.5?[goal]:[{x:sx,z:sz},{x:gx,z:sz},{x:gx,z:gz},goal];
  }
  while(a.route.length&&dist(a,a.route[0])<.7)a.route.shift();
  const next=a.route[0]||goal,dx=next.x-a.x,dz=next.z-a.z,len=Math.hypot(dx,dz),oldX=a.x,oldZ=a.z;
  if(len>.1){a.yaw=Math.atan2(dx,dz);this.move(a,dx/len*3*dt,dz/len*3*dt,dt)}else this.move(a,0,0,dt);
  if(Math.hypot(a.x-oldX,a.z-oldZ)<dt*.3){a.stuckTime=(a.stuckTime||0)+dt;const side=a.id%2?1:-1;this.move(a,-dz/(len||1)*side*dt,dx/(len||1)*side*dt,0)}else a.stuckTime=0;
 }
 update(dt,input={}){if(this.phase!=='play')return;dt=Math.min(.05,Math.max(0,dt));this.time+=dt;this.updateSmoke(dt);this.buildCooldown=Math.max(0,this.buildCooldown-dt);this.updateZone(dt);if(this.mode==='training')this.updateTraining();this.hitMarker=Math.max(0,(this.hitMarker||0)-dt);for(const a of this.actors){advanceShots(a,dt);a.flash=Math.max(0,a.flash-dt);a.cooldown=Math.max(0,a.cooldown-dt);if(a.reload>0){a.reload-=dt;if(a.reload<=0){const n=Math.min(WEAPONS[a.weapon].mag-a.ammo,a.reserve);a.ammo+=n;a.reserve-=n;if(a.inventory[a.slot]){a.inventory[a.slot].ammo=a.ammo;a.inventory[a.slot].reserve=a.reserve}}}if(this.hasStorm()&&a.alive&&Math.hypot(a.x-this.zone.x,a.z-this.zone.z)>this.zone.r)this.damage(a,(2+this.zone.index*1.5)*dt,null,true)}if(this.phase!=='play')return;this.updateRespawns();
 const a=this.player;this.updateStance(a,!!input.crouch,dt);a.aimPose=!!input.aim;a.viewPitch=input.pitch||0;a.yaw=input.yaw??a.yaw;const f=input.forward||0,s=input.side||0,n=Math.max(1,Math.hypot(f,s)),speed=a.crouching?(input.aim?1:1.4):input.aim?2.3:input.sprint?6:4,targetX=(Math.sin(a.yaw)*f-Math.cos(a.yaw)*s)/n*speed,targetZ=(Math.cos(a.yaw)*f+Math.sin(a.yaw)*s)/n*speed,blend=1-Math.exp(-dt*20);a.vx+=(targetX-a.vx)*blend;a.vz+=(targetZ-a.vz)*blend;this.move(a,a.vx*dt,a.vz*dt,dt,!!input.jump);for(const bot of this.actors)if(this.mode!=='training'&&this.phase==='play'&&bot.id&&bot.alive)this.botThink(bot,dt);this.preview=this.buildMode?this.previewBuild():null;for(const t of this.tracers)t.life-=dt;this.tracers=this.tracers.filter(t=>t.life>0);for(const e of this.events)e.life-=dt;this.events=this.events.filter(e=>e.life>0);for(const e of this.feed)e.life-=dt;this.feed=this.feed.filter(e=>e.life>0).slice(0,4);this.builds=this.builds.filter(b=>b.hp>0)
 }
}
const api={Match,createWorld,WEAPONS,DIFFICULTIES,BOT_COUNTS,actorHeight,eyeHeight,muzzleHeight,boxHit,rampHeight,clamp,dist,nearProps};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RoyaleCore=api;
})(typeof window!=='undefined'?window:globalThis);
