'use strict';

// A deterministic, continuous city. Buildings occupy the collision grid rather
// than being iterated for every ray; rendering and props use nearby chunks.
const cityBlocks=[],cityCell=new Int32Array(WORLD_SIZE*WORLD_SIZE),cityChunks=new Map();
const CITY_CHUNK=48,CITY_START={x:123,y:123},cityMaterials=[];
let citySpawnTime=2,cityHudTime=0,cityDistance=0,cityLastPosition=null;
function cityChunkKey(x,y){return Math.floor(x/CITY_CHUNK)+','+Math.floor(y/CITY_CHUNK)}
function cityAddProp(e){const key=cityChunkKey(e.x,e.y);if(!cityChunks.has(key))cityChunks.set(key,[]);cityChunks.get(key).push(e)}
function cityNearbyProps(x,y,r=50){const result=[];for(let yy=Math.floor((y-r)/CITY_CHUNK);yy<=Math.floor((y+r)/CITY_CHUNK);yy++)for(let xx=Math.floor((x-r)/CITY_CHUNK);xx<=Math.floor((x+r)/CITY_CHUNK);xx++)for(const e of cityChunks.get(xx+','+yy)||[])if(Math.hypot(e.x-x,e.y-y)<r)result.push(e);return result}
for(let by=0;by+24<WORLD_MAX;by+=24)for(let bx=0;bx+24<WORLD_MAX;bx+=24){
 const seed=forestRandom(bx+13,by+9),park=seed<.12;
 if(park){for(let i=0;i<5;i++)cityAddProp({type:'cityTree',x:bx+9+forestRandom(bx+i,by)*11,y:by+9+forestRandom(bx,by+i)*11,h:5+seed*15,r:.25,treeType:i%3});continue}
 const index=cityBlocks.length,style=Math.floor(seed*3),building={id:40000+index,type:'cityBlock',x:bx+15,y:by+15,w:14,d:14,h:8+Math.floor(forestRandom(bx,by)*5)*3,style,seed,hp:1e9,max:1e9};cityBlocks.push(building);
 for(let y=by+8;y<by+22;y++){
  MAP[y]=MAP[y].slice(0,bx+8)+'1'.repeat(14)+MAP[y].slice(bx+22);
  for(let x=bx+8;x<bx+22;x++)cityCell[y*WORLD_SIZE+x]=index+1;
 }
 // Parked cars stay outside the carriageway and leave both sidewalks open.
 if(seed>.35)cityAddProp({type:'cityCar',x:bx+6.6,y:by+12,w:1.55,d:3.5,h:1.35,r:1.1,color:['#455c65','#6b3f36','#b4b1a2','#42474a'][index%4]});
 cityAddProp({type:'cityLamp',x:bx+5.7,y:by+4,h:4.7,r:.12});
}
function cityBlockAt(x,y){return cityBlocks[cityCell[Math.floor(y)*WORLD_SIZE+Math.floor(x)]-1]}
function cityDistrictName(x,y){if(x>700&&y>650)return 'PORT I MAGAZYNY';if(x>650)return 'DZIELNICA BIUROWA';if(y>650)return 'STARE MIASTO';if(x>350&&y>350)return 'ŚRÓDMIEŚCIE';return 'DZIELNICA MIESZKANIOWA'}

// The original small forest districts are replaced by the collision-grid city.
currentDistrict=function(){return []};
worldStructures=function(){return humanWorldStructures()};
const cityFreeBase=free;
free=function(x,y,r=.2){if(!cityFreeBase(x,y,r))return false;for(const e of cityNearbyProps(x,y,4))if(e.type==='cityCar'&&circleBox(x,y,r,e)||e.type==='cityTree'&&Math.hypot(e.x-x,e.y-y)<r+e.r)return false;return true};
cast=function(x,y,dx,dy,rayHeight=null){
 let mx=Math.floor(x),my=Math.floor(y),ddx=Math.abs(1/dx),ddy=Math.abs(1/dy),sx=dx<0?-1:1,sy=dy<0?-1:1;
 let tx=(dx<0?x-mx:mx+1-x)*ddx,ty=(dy<0?y-my:my+1-y)*ddy,side=0,d=CITY_CONFIG.viewDistance,block=null;
 for(let i=0;i<200;i++){
  if(tx<ty){d=tx;tx+=ddx;mx+=sx;side=0}else{d=ty;ty+=ddy;my+=sy;side=1}
  if(d>CITY_CONFIG.viewDistance){d=CITY_CONFIG.viewDistance;break}
  if(MAP[my]?.[mx]!=='0'){block=cityBlockAt(mx,my);break}
 }
 let building=block;
 for(const b of worldStructures()){
  if(b.hp<=0||isTrap(b)||b.type==='gate'&&b.open||circleBox(x,y,.001,b)||rayHeight!==null&&rayHeight>b.h+.1)continue;
  const hit=rayBox(x,y,dx,dy,b);if(hit>.02&&hit<d){d=hit;building=b}
 }
 // Trees and cars are real cover, independent of the player's viewing direction.
 for(const e of cityRayProps){if(e.type!=='cityCar'&&e.type!=='cityTree')continue;if(Math.hypot(e.x-x,e.y-y)>d+4)continue;
  const box=e.type==='cityCar'?e:{...e,w:.5,d:.5};if(rayHeight!==null&&rayHeight>e.h)continue;
  const hit=rayBox(x,y,dx,dy,box);if(hit>.02&&hit<d){d=hit;building={...e,id:e.type==='cityCar'?60000:65000,h:e.h,type:'cityProp'}}
 }
 const hx=x+d*dx,hy=y+d*dy,u=building?.type==='cityBlock'?(side?(hx-(building.x-7))/14:(hy-(building.y-7))/14):(side?hx:hy);
 return{d,side,u:u-Math.floor(u),mx,my,hx,hy,tree:null,building};
};
let cityRayProps=[];
// Limit pathfinding to the active neighbourhood, even on a million-cell map.
rebuildNavigation=function(){
 navigation.fill(999);const sx=Math.floor(p.x),sy=Math.floor(p.y),queue=[[sx,sy]];navigation[sy*WORLD_SIZE+sx]=0;
 for(let i=0;i<queue.length;i++){const [x,y]=queue[i];if(Math.abs(x-sx)>28||Math.abs(y-sy)>28)continue;
  for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,key=ny*WORLD_SIZE+nx;if(nx<1||ny<1||nx>=WORLD_MAX||ny>=WORLD_MAX||navigation[key]!==999||!free(nx+.5,ny+.5,.25))continue;navigation[key]=navigation[y*WORLD_SIZE+x]+1;queue.push([nx,ny])}
 }
};

// Character cutouts match the photographic weapon assets.
const cityPeopleAtlas=new Image();
cityPeopleAtlas.onload=()=>{
 const quarter=cityPeopleAtlas.naturalWidth/4;
 for(let n=0;n<4;n++){const c=document.createElement('canvas');c.width=320;c.height=640;const g=c.getContext('2d');g.drawImage(cityPeopleAtlas,n*quarter,0,quarter,cityPeopleAtlas.naturalHeight,0,0,320,640);sprites[n]=c}
};
cityPeopleAtlas.src='assets/city-bandits-v2.png';
const cityMaterialAtlas=new Image();
cityMaterialAtlas.onload=()=>{
 const half=cityMaterialAtlas.naturalWidth/2,hh=cityMaterialAtlas.naturalHeight/2;
 for(let i=0;i<4;i++){
  const c=document.createElement('canvas');c.width=Math.round(half);c.height=Math.round(hh);const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(cityMaterialAtlas,i%2*half,Math.floor(i/2)*hh,half,hh,0,0,c.width,c.height);
  cityMaterials[i]={canvas:c,size:c.width,data:g.getImageData(0,0,c.width,c.height).data};
 }
 // Mip levels suppress distant road shimmer without destroying the close texture.
 cityMaterials[2].mips=[cityMaterials[2]];
 let previous=cityMaterials[2];
 while(previous.size>1){
  const c=document.createElement('canvas');c.width=c.height=Math.max(1,Math.floor(previous.size/2));const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(previous.canvas,0,0,c.width,c.height);const mip={canvas:c,size:c.width,data:g.getImageData(0,0,c.width,c.height).data};
  cityMaterials[2].mips.push(mip);previous=mip;
 }
 cityFacadeCache.clear();
};
cityMaterialAtlas.src='assets/city-materials-v2.png';
const cityFacadeCache=new Map();
function cityFacade(b){
 const material=cityMaterials[[0,1,3][b.style]];
 if(!material)return{canvas:districtTexture(b.style+1),size:256};
 // The source is a square facade covering 12 x 12 metres. Crop/repeat it in
 // world space, rather than squeezing four storeys into every building height.
 const key=b.style+':'+b.w+':'+b.h;if(cityFacadeCache.has(key))return cityFacadeCache.get(key);
 const c=document.createElement('canvas');c.width=Math.round(material.size*b.w/12);c.height=Math.round(material.size*b.h/12);
 const g=c.getContext('2d');for(let y=0;y<c.height;y+=material.size)for(let x=0;x<c.width;x+=material.size)g.drawImage(material.canvas,x,y);
 const texture={canvas:c,size:c.width};cityFacadeCache.set(key,texture);return texture;
}

// Cache narrow source tiles so a one-pixel ray never resamples an entire
// high-resolution facade. Vertical sampling stays exact in perspective.
function cityFacadeStrip(texture,tx){
 if(!texture.strips)texture.strips=new Map();const key=(tx/16)|0;
 if(!texture.strips.has(key)){
  const c=document.createElement('canvas'),start=key*16;c.width=Math.min(16,texture.size-start);c.height=texture.canvas.height;
  c.getContext('2d').drawImage(texture.canvas,start,0,c.width,c.height,0,0,c.width,c.height);texture.strips.set(key,c);
 }
 return texture.strips.get(key);
}
walls=function(){
 depthOwner.fill(-1);cityRayProps=cityNearbyProps(p.x,p.y,CITY_CONFIG.viewDistance);
 for(let col=0;col<W;col+=2){
  const camera=2*col/W-1,dx=Math.cos(p.a)-Math.sin(p.a)*FOV*camera,dy=Math.sin(p.a)+Math.cos(p.a)*FOV*camera,r=cast(p.x,p.y,dx,dy,cameraHeight()),d=Math.max(.06,r.d),b=r.building;
  depth[col]=depth[col+1]=d;depthOwner[col]=depthOwner[col+1]=b?1000+b.id:-1;
  if(!b||b.type!=='cityBlock')continue;
  const texture=cityFacade(b),height=H*.84*b.h/d,top=H/2+p.pitch+cameraKick+H*.84*(cameraHeight()-b.h)/d;
  const tx=Math.min(texture.size-1,Math.floor(r.u*texture.size)),strip=cityFacadeStrip(texture,tx);
  ctx.drawImage(strip,tx%16,0,1,strip.height,col,top,2,height);
  const shade=clamp((.3+dayLight()*.7)*(r.side?.9:1)/(1+d*.003),.2,1);
  ctx.fillStyle='rgba(15,22,28,'+(1-shade)+')';ctx.fillRect(col,top,2,height);
 }
};

background=function(){
 const horizon=H/2+p.pitch+cameraKick,im=floorFrame.data,dirX=Math.cos(p.a),dirY=Math.sin(p.a),planeX=-dirY*FOV,planeY=dirX*FOV,daylight=dayLight();
 const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'rgb('+(54+daylight*57)+','+(65+daylight*77)+','+(78+daylight*96)+')');sky.addColorStop(1,'rgb('+(54+daylight*105)+','+(65+daylight*116)+','+(78+daylight*122)+')');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 const asphalt=cityMaterials[2],firstRow=Math.max(0,Math.floor(horizon));
 for(let row=firstRow;row<floorHeight;row++){
  const y=row+.5,rd=H*.84*cameraHeight()/Math.max(1,y-horizon),stepX=rd*planeX*2/floorWidth,stepY=rd*planeY*2/floorWidth;
  let x=p.x+rd*(dirX-planeX),yy=p.y+rd*(dirY-planeY);
  // The original asphalt image spans three metres, keeping aggregate at a
  // believable centimetre scale. Filter according to the pixel's footprint.
  const lod=asphalt?clamp(Math.floor(Math.log2(Math.max(1,rd*2*FOV/floorWidth*asphalt.size/3))),0,asphalt.mips.length-1):0;
  const mip=asphalt?.mips[lod],sz=mip?.size||1,data=mip?.data,scale=sz/3;
  const fog=1/(1+rd*.008),shade=(.25+daylight*.75)*fog;
  for(let col=0;col<floorWidth;col++,x+=stepX,yy+=stepY){const i=(row*floorWidth+col)*4;
   let ux=x%24,uy=yy%24;if(ux<0)ux+=24;if(uy<0)uy+=24;const road=ux<5.5||uy<5.5,sidewalk=!road&&(ux<8||uy<8||ux>22||uy>22);
   let r=road?61:sidewalk?137:78,g=road?65:sidewalk?136:88,b=road?68:sidewalk?128:68;
   if(data&&road){
    let u=(x*scale)%sz,v=(yy*scale)%sz;if(u<0)u+=sz;if(v<0)v+=sz;const x0=u|0,y0=v|0,fx=u-x0,fy=v-y0,x1=x0+1===sz?0:x0+1,y1=y0+1===sz?0:y0+1;
    const aa=(y0*sz+x0)*4,bb=(y0*sz+x1)*4,cc=(y1*sz+x0)*4,dd=(y1*sz+x1)*4;
    const wa=(1-fx)*(1-fy),wb=fx*(1-fy),wc=(1-fx)*fy,wd=fx*fy;
    r=data[aa]*wa+data[bb]*wb+data[cc]*wc+data[dd]*wd;g=data[aa+1]*wa+data[bb+1]*wb+data[cc+1]*wc+data[dd+1]*wd;b=data[aa+2]*wa+data[bb+2]*wb+data[cc+2]*wc+data[dd+2]*wd;
   }
   const lane=(ux>2.65&&ux<2.8&&uy>6&&uy%7<3.6)||(uy>2.65&&uy<2.8&&ux>6&&ux%7<3.6);
   const crossing=(ux<5.4&&uy>6&&uy<8&&ux%1.3<.7)||(uy<5.4&&ux>6&&ux<8&&uy%1.3<.7);
   if(lane||crossing){r=190;g=184;b=163}
   if(sidewalk&&(Math.abs(ux-5.6)<.2||Math.abs(uy-5.6)<.2||ux%1.2<.025||uy%1.2<.025)){r*=.7;g*=.7;b*=.7}
   im[i]=r*shade+68*(1-fog);im[i+1]=g*shade+80*(1-fog);im[i+2]=b*shade+89*(1-fog);im[i+3]=255;
  }
 }
 if(firstRow<floorHeight){floorContext.putImageData(floorFrame,0,0,0,firstRow,floorWidth,floorHeight-firstRow);ctx.drawImage(floorSurface,0,firstRow,W,H-firstRow,0,firstRow,W,H-firstRow)}
};

drawDistantForest=function(){};
forestMist=function(){};
drawVillageGround=function(){};

const cityPropTextures=new Map();
function citySolidTexture(color){if(cityPropTextures.has(color))return cityPropTextures.get(color);const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gradient=g.createLinearGradient(0,0,64,64);gradient.addColorStop(0,color);gradient.addColorStop(.45,color);gradient.addColorStop(1,'#242b30');g.fillStyle=gradient;g.fillRect(0,0,64,64);cityPropTextures.set(color,c);return c}
function drawCityProp(e){
 if(!staticObjectVisible(e,3))return;
 if(e.type==='cityTree'){drawForestObject({...e,type:e.treeType,phase:0},false);return}
 if(e.type==='cityCar'){
  const paint=citySolidTexture(e.color);propBox(e,1.55,3.5,.65,paint);drawFlatTop(e,1.55,3.5,.65,paint);
  propBox({x:e.x,y:e.y+.1},1.35,1.65,1.18,citySolidTexture('#364951'));drawFlatTop({x:e.x,y:e.y+.1},1.35,1.65,1.18,paint);
  for(const side of [-1,1])for(const offset of [-1,1]){const wheel={x:e.x+side*.76,y:e.y+offset*1.1};drawPanelSet([fixedPanel(wheel,.55,Math.PI/2,.08,.56,citySolidTexture('#161b20'))],.8)}
  for(const side of [-1,1]){const lamp={x:e.x+side*.52,y:e.y-1.76};drawPanelSet([fixedPanel(lamp,.3,0,.4,.55,citySolidTexture('#c8c0a3'))],1)}return;
 }
 propBox(e,.12,.12,4.7,citySolidTexture('#525e65'));drawPanelSet([fixedPanel({x:e.x+.3,y:e.y},.75,0,4.55,4.7,citySolidTexture('#56636a'))],.8);
}
const cityOldWorldEffects=worldEffects;
worldEffects=function(){cityOldWorldEffects();const props=cityNearbyProps(p.x,p.y,45);props.sort((a,b)=>Math.hypot(b.x-p.x,b.y-p.y)-Math.hypot(a.x-p.x,a.y-p.y));for(const e of props)drawCityProp(e)};

// Loot is persistent across the full city, not regenerated by walking away.
SITE_SPECS.splice(0);
for(let y=0;y<8;y++)for(let x=0;x<8;x++)SITE_SPECS.push({id:SITE_SPECS.length,x:126.8+x*120,y:125+y*120,name:['SKLEP Z ZAOPATRZENIEM','PORZUCONY TRANSPORT','MAGAZYN','WARSZTAT'][x%4],kind:'cargo'});
generateSupplySites=function(){return SITE_SPECS.map(s=>({...s,searched:false}))};
applyJourneyLayout=function(){for(const t of forestTrees){t.felled=true;t.hp=0;t.fallTime=0}};
resetJourney=function(){journeyStage=0;journeyCamp=null;journeyRested=false;journeyWon=false;kingSpawned=false;applyJourneyLayout();p.x=CITY_START.x;p.y=CITY_START.y;p.a=-Math.PI/2;campAnchor={x:p.x,y:p.y};campPinned=campEstablished=false;joinSurvivor();gatherTravellers();resetWorkerJobs();supplySites=generateSupplySites();journeyHud()};
resetJourneyTrees=applyJourneyLayout;
updateJourney=function(){};
restoreJourney=function(s){journeyStage=0;journeyCamp=s?.camp??null;journeyRested=false;journeyWon=false;kingSpawned=false;applyJourneyLayout();journeyHud()};
updateTrailArrow=function(){$('trailCompass').classList.add('hidden')};
journeyHint=function(){return false};
interactJourney=function(){return false};
travelJourney=function(){announce('JEDNA OTWARTA MAPA · M POKAZUJE CAŁE MIASTO');return false};
prepareBossNight=function(){bossPending=false};
startDay=function(){day++;period='day';periodTime=0;skyLight=1;remaining=0;bossPending=false;wave=day;for(const a of companions)a.hp=Math.min(100,a.hp+25);hud();announce('ŚWIT · BANDYCI NADAL SĄ W MIEŚCIE')};
startNight=function(){if(state!=='play'||period==='night')return;period='night';periodTime=0;remaining=0;bossPending=false;hud();announce('NOC W MIEŚCIE · UWAŻAJ NA UZBROJONE PATROLE')};
$('skipDay').onclick=startNight;

summon=function(){
 for(let i=0;i<100;i++){
  const a=Math.random()*TAU,d=14+Math.random()*15,x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
  if(!free(x,y,.4)||foes.some(e=>!e.dead&&Math.hypot(e.x-x,e.y-y)<2))continue;
  const hp=65+Math.min(day,10)*3;
  foes.push({x,y,hp,max:hp,speed:.85+Math.random()*.25,phase:Math.random()*TAU,type:Math.floor(Math.random()*4),variant:'normal',flash:0,stagger:0,hit:0,dead:false,death:0,pistolCooldown:1.5+Math.random()*2});return true;
 }return false;
};
const cityBegin=begin;
begin=function(){cityBegin();forestBrush.length=0;scenery.length=0;lights.length=0;citySpawnTime=2;cityDistance=0;cityLastPosition={x:p.x,y:p.y};gun=2;ammoReserve[2]=180;p.inv=3;cityRayProps=cityNearbyProps(p.x,p.y,CITY_CONFIG.viewDistance);for(let i=0;i<8;i++)summon();navTimer=0;hud();announce('MIASTO · PISTOLET GOTOWY · PATROLE DZIAŁAJĄ CAŁĄ DOBĘ')};
$('start').onclick=()=>{state==='pause'?resume():begin();initAudio();lock()};
const citySurvival=updateSurvival;
updateSurvival=function(dt){
 cityRayProps=cityNearbyProps(p.x,p.y,CITY_CONFIG.viewDistance);citySurvival(dt);if(state!=='play')return;
 cityDistance+=cityLastPosition?Math.hypot(p.x-cityLastPosition.x,p.y-cityLastPosition.y):0;cityLastPosition={x:p.x,y:p.y};
 foes=foes.filter(e=>e.dead?e.death>0:Math.hypot(e.x-p.x,e.y-p.y)<55);citySpawnTime-=dt;
 if(citySpawnTime<=0){citySpawnTime=1.5;if(foes.filter(e=>!e.dead).length<CITY_CONFIG.activeEnemies)summon()}
 cityHudTime-=dt;if(cityHudTime<=0){cityHudTime=.25;journeyHud()}
};
// Armed adults stop to aim instead of running into the player's body.
const cityUpdateEnemies=updateEnemies;
updateEnemies=function(dt){
 const held=[];for(const e of foes){if(e.dead)continue;const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy);if(d>4&&d<14&&cast(e.x,e.y,dx/d,dy/d,.95).d>d-.2){held.push([e,e.speed]);e.speed=0}}
 cityUpdateEnemies(dt);for(const [e,speed]of held)e.speed=speed;
};
// Real-world scale: every adult is the same height, including the former boss slot.
drawClown=function(e){
 const s=project(e.x,e.y);if(!s||s.d>45)return;
 const height=H*.84*1.78/s.d,width=height*.5,left=s.x-width/2,top=s.y-height+(e.dead?(1-e.death/.85)*height*.85:Math.abs(Math.sin(clock*5+e.phase))*height*.003);
 const image=cachedShade(sprites[e.type],clamp(.65+dayLight()*.35-s.d*.006,.4,1));ctx.save();ctx.globalAlpha=e.dead?clamp(e.death/.85,0,1):1;
 for(let x=Math.max(0,Math.floor(left));x<Math.min(W,left+width);x+=2){if(depth[x]+.08<s.d)continue;const sx=(x-left)/width*image.width;ctx.drawImage(image,sx,0,Math.min(image.width-sx,2*image.width/width),image.height,x,top,2,height)}
 if((e.pistolFlash||0)>0&&!e.dead){ctx.globalCompositeOperation='lighter';glow(s.x,top+height*.18,H*.045/s.d,'#ffd793bb')}ctx.restore();
};

journeyHud=function(){
 if(!p)return;$('forestName').textContent=cityDistrictName(p.x,p.y);$('journeyGoal').textContent='OTWARTE MIASTO · 1,05 km² · M: MAPA · '+Math.round(cityDistance)+' m PRZEBYTE';$('pitchCamp').textContent=journeyCamp?'G · OBÓZ ROZBITY':'G · ROZBIJ OBÓZ';$('pitchCamp').disabled=!!journeyCamp;updateTrailArrow();
};
const citySurvivalHud=survivalHud;
survivalHud=function(){citySurvivalHud();$('phaseLabel').textContent='UZBROJONE PATROLE · CAŁĄ DOBĘ';$('wave').textContent=(period==='day'?'DZIEŃ ':'NOC ')+day;$('dayLabel').textContent='SWOBODNA EKSPLORACJA';$('expeditionGoal').textContent='E · ZAPASY  |  M · MAPA MIASTA';journeyHud()};
minimap=function(){
 if(!p)return;const size=Math.min(110,W*.16),scale=size/68,x=W-size-14,y=H*.2,left=p.x-34,top=p.y-34;
 ctx.save();ctx.fillStyle='#111b23de';ctx.fillRect(x-4,y-4,size+8,size+8);ctx.beginPath();ctx.rect(x,y,size,size);ctx.clip();
 for(const b of cityBlocks)if(Math.abs(b.x-p.x)<45&&Math.abs(b.y-p.y)<45){ctx.fillStyle='#78848b';ctx.fillRect(x+(b.x-b.w/2-left)*scale,y+(b.y-b.d/2-top)*scale,b.w*scale,b.d*scale)}
 for(const e of foes)if(!e.dead){ctx.fillStyle='#e07c65';ctx.fillRect(x+(e.x-left)*scale-1,y+(e.y-top)*scale-1,3,3)}
 for(const a of companions){ctx.fillStyle='#70bbae';ctx.fillRect(x+(a.x-left)*scale-1,y+(a.y-top)*scale-1,3,3)}
 for(const site of supplySites)if(!site.searched){ctx.fillStyle='#d9bf81';ctx.fillRect(x+(site.x-left)*scale-2,y+(site.y-top)*scale-2,4,4)}
 ell(ctx,x+size/2,y+size/2,3,3,'#ecedde');ctx.strokeStyle='#ecedde';ctx.beginPath();ctx.moveTo(x+size/2,y+size/2);ctx.lineTo(x+size/2+Math.cos(p.a)*10,y+size/2+Math.sin(p.a)*10);ctx.stroke();ctx.restore();
};
const cityRenderAdventure=renderAdventure;
renderAdventure=function(){
 if(adventurePanel==='quests'){
  const body=$('adventureBody');body.replaceChildren();$('adventureTitle').textContent='EKSPLORACJA MIASTA';
  for(const text of ['Przebyta droga: '+Math.round(cityDistance)+' m','Pokonani bandyci: '+kills,'Przeszukane magazyny: '+supplySites.filter(s=>s.searched).length+' / '+supplySites.length,'Swobodnie eksploruj dzielnice. E: przeszukuj zapasy, G: obóz, C: polecenia drużyny.']){const row=document.createElement('p');row.className='work-help';row.textContent=text;body.append(row)}return;
 }
 if(adventurePanel!=='map')return cityRenderAdventure();
 const body=$('adventureBody');body.replaceChildren();$('adventureTitle').textContent='MAPA MIASTA · 1024 × 1024 m';
 const note=document.createElement('p');note.className='work-help';note.textContent='Całe miasto jest dostępne pieszo. Biały punkt: Ty. Złote punkty: zapasy. Szare pola: budynki. Patrole są aktywne za dnia i w nocy.';body.append(note);
 const map=document.createElement('canvas');map.width=map.height=640;map.style.width='100%';map.style.height='auto';map.setAttribute('aria-label','Mapa całego miasta z pozycją gracza i zapasami');const g=map.getContext('2d'),scale=640/WORLD_SIZE;
 g.fillStyle='#26332f';g.fillRect(0,0,640,640);for(const b of cityBlocks){g.fillStyle=['#7b807c','#64747c','#9a9488'][b.style];g.fillRect((b.x-7)*scale,(b.y-7)*scale,b.w*scale,b.d*scale)}
 for(const site of supplySites)if(!site.searched){g.fillStyle='#edc77b';g.fillRect(site.x*scale-1,site.y*scale-1,3,3)}
 ell(g,p.x*scale,p.y*scale,5,5,'#fff9dc');g.strokeStyle='#fff9dc';g.beginPath();g.moveTo(p.x*scale,p.y*scale);g.lineTo(p.x*scale+Math.cos(p.a)*13,p.y*scale+Math.sin(p.a)*13);g.stroke();body.append(map);
 const position=document.createElement('p');position.className='work-help';position.textContent=cityDistrictName(p.x,p.y)+' · X '+Math.round(p.x)+' m / Y '+Math.round(p.y)+' m';body.append(position);
};
const cityMakeSave=makeSave;
makeSave=function(){const s=cityMakeSave();s.city={version:1,distance:cityDistance};return s};
const cityLoadGame=loadGame;
loadGame=function(){const ok=cityLoadGame();if(ok){const s=JSON.parse(localStorage.getItem(SAVE_KEY));cityDistance=s.city?.distance||0;cityLastPosition={x:p.x,y:p.y};cityRayProps=cityNearbyProps(p.x,p.y,CITY_CONFIG.viewDistance);forestBrush.length=0;scenery.length=0;lights.length=0;journeyHud()}return ok};
$('loadGame').onclick=loadGame;$('continueGame').onclick=()=>{if(loadGame()){initAudio();lock()}};
$('title').textContent='MIASTO BEZ CISZY.';
$('eyebrow').textContent='OTWARTY ŚWIAT · UZBROJONE PATROLE';
$('desc').textContent='Ponad kilometr kwadratowy ulic, kamienic, biurowców i parków. Zacznij z pistoletem, zbieraj zaopatrzenie i eksploruj miasto. Bandyci patrolują je za dnia i w nocy. M · mapa całego miasta.';
$('forestName').textContent='DZIELNICA MIESZKANIOWA';

// Human eye level and weapon hit volumes share metre-based dimensions.
cameraHeight=function(){return 1.65+(activeTower&&activeTower.hp>0?2:0)};
p={x:CITY_START.x,y:CITY_START.y,a:-Math.PI/2,pitch:0,hp:100,inv:0};
cityRayProps=cityNearbyProps(p.x,p.y,CITY_CONFIG.viewDistance);
const cityValidateSave=validateSave;
validateSave=function(s){return cityValidateSave(s)&&s.city?.version===1&&Number.isFinite(s.city.distance)&&s.city.distance>=0&&s.city.distance<1e10};
