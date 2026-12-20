'use strict';

// Human silhouettes use the existing animation, lighting and hit detection.
function humanSprite(index){
 const c=document.createElement('canvas');c.width=160;c.height=256;const g=c.getContext('2d');
 const coats=['#57644a','#495565','#79664c','#393d42'],skin=['#bd8b69','#936447','#d4a985','#a77656'];
 ell(g,80,246,43,7,'#0007');g.lineCap='round';
 for(const side of [-1,1]){
  g.strokeStyle='#252b30';g.lineWidth=22;g.beginPath();g.moveTo(80+side*15,166);g.lineTo(80+side*20,229);g.stroke();
  ell(g,80+side*23,237,17,8,'#12171c');
  g.strokeStyle=coats[index];g.lineWidth=17;g.beginPath();g.moveTo(80+side*27,97);g.lineTo(80+side*38,150);g.lineTo(80+side*31,176);g.stroke();
  ell(g,80+side*31,177,8,11,skin[index]);
 }
 path(g,[[55,87],[104,87],[113,173],[47,173]],coats[index]);
 g.fillStyle='#242e2e';g.fillRect(58,103,44,48);g.fillStyle='#717568';g.fillRect(61,116,15,20);g.fillRect(83,116,15,20);
 ell(g,80,61,23,29,skin[index]);ell(g,80,40,24,12,'#302b27');
 g.fillStyle='#302b27';g.fillRect(57,40,46,12);g.fillStyle='#242422';g.fillRect(65,59,8,3);g.fillRect(87,59,8,3);
 g.strokeStyle='#745342';g.lineWidth=2;g.beginPath();g.moveTo(73,77);g.lineTo(88,77);g.stroke();
 if(index===3){g.fillStyle='#7d8467';g.fillRect(56,36,48,13)}
 return c;
}
for(let i=0;i<4;i++)sprites[i]=humanSprite(i);

const districtBuildings=[];
for(let stage=0;stage<4;stage++){
 const blocks=[];
 if(stage>0)for(let side of [0,1])for(let row=0;row<5;row++)blocks.push({
  type:'district',name:stage===1?'BUDYNEK MIEJSKI':'HALA',id:30000+stage*100+side*10+row,
  x:side?18.8:2.2,y:3+row*3.4,w:2.1,d:2.4,h:stage===1?4+row%3*1.3:2.5+row%2,
  hp:1e9,max:1e9,rotation:0,stage
 });
 districtBuildings.push(blocks);
}
function currentDistrict(){return typeof journeyStage!=='undefined'&&!inVillage?districtBuildings[journeyStage]:[]}
const humanWorldStructures=worldStructures;
worldStructures=function(){return humanWorldStructures().concat(currentDistrict())};
const districtTextures=[];
function districtTexture(stage){
 if(districtTextures[stage])return districtTextures[stage];
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
 g.fillStyle=stage===1?'#777c78':stage===2?'#606d71':'#6d665c';g.fillRect(0,0,256,256);
 for(let y=0;y<256;y+=16){g.fillStyle='#222b3035';g.fillRect(0,y,256,2)}
 for(let y=18;y<240;y+=62)for(let x=18;x<240;x+=60){g.fillStyle='#303c43';g.fillRect(x,y,36,42);g.fillStyle='#93b8b755';g.fillRect(x+3,y+3,13,34);g.fillStyle='#babcb0';g.fillRect(x-2,y+42,40,3)}
 districtTextures[stage]=c;return c;
}
const humanDrawBuilding=drawBuilding;
drawBuilding=function(b){
 if(b.type!=='district')return humanDrawBuilding(b);
 if(!staticObjectVisible(b,3))return;
 const x0=b.x-b.w/2,x1=b.x+b.w/2,y0=b.y-b.d/2,y1=b.y+b.d/2;
 const corners=[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}],image=districtTexture(b.stage);
 drawPanelSet(corners.map((a,i)=>({a,b:corners[(i+1)%4],z0:0,z1:b.h,image,owner:1000+b.id})),clamp(.4+dayLight()*.6,.3,1));
};
const humanDrawTree=drawForestObject;
drawForestObject=function(e,brush=false){if(currentDistrict().some(b=>circleBox(e.x,e.y,.45,b)))return;humanDrawTree(e,brush)};
const humanLayout=applyJourneyLayout;
applyJourneyLayout=function(stage){humanLayout(stage);for(let t of forestTrees)if(districtBuildings[stage].some(b=>circleBox(t.x,t.y,.5,b))){t.x=stage===1?5:6;t.y=clamp(t.y,2,19)}};
$('title').textContent='PRZEPROWADŹ DRUŻYNĘ PRZEZ PUSTKOWIA.';
$('desc').textContent='Las, opuszczone miasto, strefa przemysłowa i baza bandytów. Zbieraj zapasy, buduj obozy i broń ocalałych przed ludzkimi przeciwnikami. G · obóz, E · podróż, M · mapa.';

// Aimed pistol fire: a visible wind-up, bounded range, and cover checks.
const humanUpdateEnemies=updateEnemies;
updateEnemies=function(dt){
 humanUpdateEnemies(dt);
 if(state!=='play'||period!=='night'&&typeof CITY_CONFIG==='undefined')return;
 for(const e of foes){
  e.pistolFlash=Math.max(0,(e.pistolFlash||0)-dt);if(e.dead||e.stagger>0)continue;
  e.pistolCooldown=(e.pistolCooldown??(1.1+Math.random()))-dt;
  const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy);
  if(d<1.2||d>9||cast(e.x,e.y,dx/d,dy/d,typeof CITY_CONFIG==='undefined'?.95:1.45).d<d-.2)continue;
  if(e.pistolCooldown>0)continue;
  e.pistolCooldown=1.6+Math.random()*1.3;e.pistolFlash=.12;
  const hit=Math.random()<clamp(.8-d*.055,.25,.75);
  tracers.push({x:p.x+(hit?0:.65),y:p.y,z:cameraHeight(),life:.13,max:.13,ally:true,fromX:e.x,fromY:e.y,fromZ:typeof CITY_CONFIG==='undefined'?1:1.45});
  sound('shot');
  if(hit&&p.inv<=0){p.hp=Math.max(0,p.hp-8);p.inv=.3;damageFlash=.35;shake=3;hud();
   if(p.hp===0){state='over';firing=false;keys={};if(document.pointerLockElement)document.exitPointerLock();show('DRUŻYNA STRACIŁA DOWÓDCĘ.','Przetrwane dni: '+day+' · Pokonani bandyci: '+kills,'NOWA WYPRAWA');break}
  }
 }
};
// Add the pistol to each hand-painted human sprite.
for(const image of sprites){const g=image.getContext('2d');g.fillStyle='#171d23';g.fillRect(103,162,9,23);g.fillRect(101,157,25,9);g.fillStyle='#879199';g.fillRect(102,156,25,3)}
const humanDrawEnemy=drawClown;
drawClown=function(e){humanDrawEnemy(e);if((e.pistolFlash||0)>0&&!e.dead){const s=project(e.x,e.y,1);if(s){ctx.save();ctx.globalCompositeOperation='lighter';glow(s.x+H*.09/s.d,s.y,H*.035/s.d,'#ffd990aa');ctx.restore()}e.pistolFlash=Math.max(0,e.pistolFlash-.016)}};
