'use strict';
(function(){
const $=id=>document.getElementById(id),canvas=$('royale'),{Match,WEAPONS,DIFFICULTIES,BOT_COUNTS,eyeHeight,muzzleHeight,clamp}=RoyaleCore,keys=new Set();
const match=new Match({bots:23});let renderer,hadLock=false,yaw=0,pitch=-.08,shooting=false,aiming=false,jump=false,crouchRequested=false,drag=false,last=0,uiTime=0,menuMode='start',audio=null,footsteps=null,ready=false,presentedResult=null,accumulator=0,recoil=0,aimBlend=0,slotSignature='';
const touch={moveX:0,moveY:0,lookX:0,lookY:0},touchResetters=[];
function resetTouch(){for(const reset of touchResetters)reset()}
const rarityColors=['#7b8b83','#70bc72','#6ca9ee','#be89ed'];
let deathCamera=null;
let selectedBots=23;try{const saved=Number(localStorage.getItem('royale-bots'));if(BOT_COUNTS.includes(saved))selectedBots=saved}catch{}
let selectedStorm=true;try{selectedStorm=localStorage.getItem('royale-storm-enabled')!=='off'}catch{}
let selectedMode='solo';try{selectedMode=['squads','training'].includes(localStorage.getItem('royale-mode'))?localStorage.getItem('royale-mode'):'solo'}catch{}
function refreshStorm(){
 for(const b of document.querySelectorAll('[data-storm]'))b.setAttribute('aria-pressed',String((b.dataset.storm==='on')===selectedStorm));
 $('stormPicker').classList.toggle('hidden',selectedMode==='training'||match.phase==='pause');
 $('stormDescription').textContent=selectedStorm?'Strefa kurczy się, a burza zadaje obrażenia poza nią.':'Całe miasto jest dostępne przez cały mecz. Brak burzy i obrażeń od strefy. Wygrywa ostatni gracz lub drużyna.';
 if(match.phase==='ready'&&selectedMode!=='training')$('menuText').textContent=selectedStorm?(selectedBots+1)+' uczestników. Jedno miasto. Strefa, która nie przestaje się kurczyć. Zbieraj broń, stawiaj ściany i rampy, przetrwaj do końca.':(selectedBots+1)+' uczestników. Całe miasto bez burzy. Zbieraj broń, stawiaj ściany i rampy, przetrwaj do końca.';
}
for(const b of document.querySelectorAll('[data-storm]'))b.onclick=()=>{selectedStorm=b.dataset.storm==='on';try{localStorage.setItem('royale-storm-enabled',selectedStorm?'on':'off')}catch{}refreshStorm()};
function refreshMode(){
 refreshStorm();
 $('botCountPicker').classList.toggle('hidden',selectedMode==='training'||match.phase==='pause');for(const b of document.querySelectorAll('[data-bots]'))b.setAttribute('aria-pressed',String(Number(b.dataset.bots)===selectedBots));$('botCountDescription').textContent='Ty + '+selectedBots+' botów · '+(selectedBots+1)+' uczestników'+(selectedMode==='squads'?' · '+((selectedBots+1)/4)+' drużyn po 4 osoby':'');
 document.querySelector('.mode-note').textContent=selectedMode==='training'?'Strzelnica · 1–5 broń · B budowanie · H odnów cele · J usuń budowle · ESC pauza i zakończenie treningu. Wersja 1.10.0.':'Kliknij teren gry, żeby sterować postacią. Mecz z '+selectedBots+' botami · widok zza postaci · pełne 3D. Wersja 1.10.0.';
 if(ready&&match.phase!=='pause')$('startButton').textContent=selectedMode==='training'?'ROZPOCZNIJ TRENING ↗':'ROZPOCZNIJ MECZ ↗';
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===selectedMode));
 $('difficultyPicker').classList.toggle('hidden',selectedMode==='training'||match.phase==='pause');$('modeDescription').textContent=selectedMode==='training'?'Bez burzy i ostrzału. Cztery odnawiające się cele, pięć broni, nieograniczone zapasy i swobodne budowanie.':selectedMode==='squads'?((selectedBots+1)/4)+' drużyn po 4 osoby. Ty i 3 boty przeciw pozostałym drużynom. Brak obrażeń sojuszniczych. Odrodzenie po 10 s, jeśli żyje sojusznik.':'Każdy walczy na własny rachunek.';
}
for(const b of document.querySelectorAll('[data-bots]'))b.onclick=()=>{selectedBots=Number(b.dataset.bots);try{localStorage.setItem('royale-bots',String(selectedBots))}catch{}refreshMode()};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{selectedMode=b.dataset.mode;try{localStorage.setItem('royale-mode',selectedMode)}catch{}refreshMode()};refreshMode();
let selectedDifficulty='normal';try{const saved=localStorage.getItem('royale-difficulty');if(DIFFICULTIES[saved])selectedDifficulty=saved}catch{}
function refreshDifficulty(){for(const b of document.querySelectorAll('[data-difficulty]'))b.setAttribute('aria-pressed',String(b.dataset.difficulty===selectedDifficulty));$('difficultyDescription').textContent=({easy:'Wrogowie reagują wolniej, strzelają mniej celnie i zadają mniej obrażeń.',normal:'Standardowa celność, czas reakcji i obrażenia przeciwników.',hard:'Wrogowie reagują szybciej, strzelają celniej i zadają większe obrażenia.'})[selectedDifficulty]}
for(const b of document.querySelectorAll('[data-difficulty]'))b.onclick=()=>{selectedDifficulty=b.dataset.difficulty;try{localStorage.setItem('royale-difficulty',selectedDifficulty)}catch{}refreshDifficulty()};refreshDifficulty();
let selectedSkin=RoyaleSkins.get(null).id,previewYaw=0,previewClose=false;
try{selectedSkin=RoyaleSkins.get(localStorage.getItem('royale-selected-skin-v1')).id}catch{}
const skinButtons=new Map();
function skinPreview(active){
 match.player.preview=active;if(active)match.player.yaw=previewYaw;
 document.body.classList.toggle('skin-preview',active);
 $('skinPicker').classList.toggle('hidden',match.phase==='pause');$('modePicker').classList.toggle('hidden',match.phase==='pause');$('difficultyPicker').classList.toggle('hidden',match.phase==='pause'||selectedMode==='training');$('stormPicker').classList.toggle('hidden',match.phase==='pause'||selectedMode==='training');$('botCountPicker').classList.toggle('hidden',match.phase==='pause'||selectedMode==='training');
}
function refreshSkinPicker(){
 const look=RoyaleSkins.get(selectedSkin);
 for(const [id,button]of skinButtons){button.classList.toggle('selected',id===selectedSkin);button.setAttribute('aria-pressed',String(id===selectedSkin))}
 $('skinDescription').textContent=look.name+' · '+look.detail;
}
function selectSkin(id,persist=true){
 selectedSkin=RoyaleSkins.get(id).id;match.player.skin=selectedSkin;
 if(persist)try{localStorage.setItem('royale-selected-skin-v1',selectedSkin)}catch{}
 skinPreview(match.phase==='ready'||match.phase==='over');refreshSkinPicker();
}
function setupSkins(){
 const cards=$('skinCards');
 for(const look of RoyaleSkins.list){
  const button=document.createElement('button');button.type='button';button.className='skin-card';button.dataset.skin=look.id;button.style.setProperty('--skin-accent',look.accent);button.setAttribute('aria-label','Skin: '+look.name);button.title=look.detail;
  if(look.portrait){const image=document.createElement('img');image.src=look.portrait;image.alt='';image.className='skin-photo '+look.id;button.append(image)}else{const icon=document.createElement('span');icon.className='skin-default';icon.textContent='♟';icon.setAttribute('aria-hidden','true');button.append(icon)}
  const name=document.createElement('span');name.className='skin-name';name.textContent=look.name;button.append(name);button.onclick=()=>selectSkin(look.id);cards.append(button);skinButtons.set(look.id,button);
 }
 $('zoomSkin').onclick=()=>{previewClose=!previewClose;$('zoomSkin').textContent=previewClose?'CAŁA POSTAĆ':'ZBLIŻ TWARZ';$('zoomSkin').setAttribute('aria-pressed',String(previewClose))};
 $('rotateSkin').onclick=()=>{previewYaw+=Math.PI/2;if(match.player.preview)match.player.yaw=previewYaw};
 selectSkin(selectedSkin,false);
}

function sound(type='shot'){if(!audio)return;const t=audio.currentTime;if(type==='hit'){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=820;g.gain.setValueAtTime(.035,t);g.gain.exponentialRampToValueAtTime(.001,t+.07);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.075);return}const length=match.player.weapon===2?.22:match.player.weapon===3?.26:.12,buffer=audio.createBuffer(1,audio.sampleRate*length,audio.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/data.length*12);const src=audio.createBufferSource(),gain=audio.createGain();src.buffer=buffer;gain.gain.value=.075;src.connect(gain);gain.connect(audio.destination);src.start(t)}
function initAudio(){try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume();footsteps=footsteps||new RoyaleAudio.Footsteps(audio)}catch{}}
function focusGame(){canvas.focus({preventScroll:true})}
function lock(){focusGame();if(matchMedia('(pointer:coarse)').matches)return;try{const p=canvas.requestPointerLock?.();p?.catch?.(()=>{hadLock=false})}catch{hadLock=false}}
function showMenu(title,text,button){closeOrders();$('matchSummary').classList.add('hidden');$('exitSession').classList.toggle('hidden',match.phase!=='pause');$('exitSession').textContent=match.mode==='training'?'ZAKOŃCZ TRENING':'ZAKOŃCZ MECZ';skinPreview(match.phase==='ready'||match.phase==='over');$('menuTitle').textContent=title;$('menuText').textContent=text;$('startButton').textContent=button;$('menu').classList.remove('hidden');if(document.pointerLockElement)document.exitPointerLock();shooting=false;aiming=false;keys.clear();resetTouch()}
function start(){if(!ready)return;hadLock=false;if(match.phase==='pause'){resume();return}match.reset(selectedBots);crouchRequested=false;match.start(selectedSkin,RoyaleSkins.list,selectedMode,selectedDifficulty,selectedStorm);selectSkin(selectedSkin,false);presentedResult=null;deathCamera=null;accumulator=0;recoil=0;aimBlend=0;slotSignature='';yaw=0;pitch=-.08;menuMode='start';$('menu').classList.add('hidden');$('mapOverlay').classList.add('hidden');initAudio();footsteps?.reset();lock();updateUI()}
function pause(){if(match.phase!=='play')return;match.phase='pause';menuMode='pause';showMenu('CHWILA ODDECHU.','Mecz jest zatrzymany. Boty i burza poczekają.','WRÓĆ DO MECZU')}
function resume(){if(match.phase!=='pause')return;skinPreview(false);accumulator=0;last=0;match.phase='play';$('menu').classList.add('hidden');$('mapOverlay').classList.add('hidden');keys.clear();lock();updateUI()}
function toggleMap(){closeOrders();if(!['play','pause'].includes(match.phase))return;if(!$('mapOverlay').classList.contains('hidden')){resume();return}if(match.phase==='play')match.phase='pause';shooting=false;keys.clear();resetTouch();$('menu').classList.add('hidden');$('mapOverlay').classList.remove('hidden');if(document.pointerLockElement)document.exitPointerLock();drawMap($('fullMap'),true)}
function toggleBuild(){if(match.phase!=='play')return;match.buildMode=!match.buildMode;shooting=false;match.notice(match.buildMode?'BUDOWANIE · 1 ŚCIANA · 2 RAMPA · 3 PODŁOGA · R OBRÓT':'BROŃ GOTOWA');updateUI()}
function camera(){if(deathCamera)return deathCamera.view;
 if(!match.player.alive&&match.phase!=='over'){
  const ally=match.teammates().find(a=>a.alive);
  if(ally){const pivot={x:ally.x,y:ally.y+eyeHeight(ally),z:ally.z},dir={x:-Math.sin(ally.yaw),y:.15,z:-Math.cos(ally.yaw)},n=Math.hypot(dir.x,dir.y,dir.z);for(const k of ['x','y','z'])dir[k]/=n;const hit=match.trace(pivot,dir,4.6,ally.id,false),d=Math.max(.4,Math.min(4.6,hit.d-.2));return{x:pivot.x+dir.x*d,y:pivot.y+dir.y*d,z:pivot.z+dir.z*d,dx:-dir.x,dy:-dir.y,dz:-dir.z,aim:false,spectating:ally.id}}
 }
if(match.player.preview&&(match.phase==='ready'||match.phase==='over')){const a=match.player,x=a.x,y=a.y+(previewClose?1.63:1.05),z=a.z+(previewClose?.82:3.4),dx=previewClose?-.25:-1,dy=0,dz=previewClose?-.82:-3.4,len=Math.hypot(dx,dz);return{x,y,z,dx:dx/len,dy,dz:dz/len,aim:false}}const a=match.player,distance=4.6-aimBlend*2.5,shoulder=.7-aimBlend*.2,viewPitch=pitch+recoil,dx=Math.sin(yaw)*Math.cos(viewPitch),dy=Math.sin(viewPitch),dz=Math.cos(yaw)*Math.cos(viewPitch),pivot={x:a.x,y:a.y+eyeHeight(a)+(a.grounded?Math.sin(a.walk)*Math.min(.018,Math.hypot(a.vx,a.vz)*.004):0),z:a.z},desired={x:pivot.x-dx*distance-Math.cos(yaw)*shoulder,y:pivot.y-dy*distance+.55,z:pivot.z-dz*distance+Math.sin(yaw)*shoulder};let vx=desired.x-pivot.x,vy=desired.y-pivot.y,vz=desired.z-pivot.z,length=Math.hypot(vx,vy,vz);const hit=match.trace(pivot,{x:vx/length,y:vy/length,z:vz/length},length,a.id,false),safe=Math.max(.35,Math.min(length,hit.d-.2));const eye={x:pivot.x+vx/length*safe,y:pivot.y+vy/length*safe,z:pivot.z+vz/length*safe};const target={x:pivot.x+dx*70,y:pivot.y+dy*70,z:pivot.z+dz*70};vx=target.x-eye.x;vy=target.y-eye.y;vz=target.z-eye.z;length=Math.hypot(vx,vy,vz);return{...eye,dx:vx/length,dy:vy/length,dz:vz/length,aim:aiming}}
function fire(){if(!match.player.alive)return;if(match.buildMode){match.placeBuild();return}const cam=camera(),a=match.player,hit=match.trace(cam,{x:cam.dx,y:cam.dy,z:cam.dz},WEAPONS[a.weapon].range,a.id),dx=hit.x-a.x,dy=hit.y-(a.y+muzzleHeight(a)),dz=hit.z-a.z,len=Math.hypot(dx,dy,dz);if(match.fire(a,{x:dx/len,y:dy/len,z:dz/len},{aim:aiming})){recoil=Math.min(.065,recoil+(a.weapon===3?.036:a.weapon===2?.028:.012));sound();if(match.lastHit?.time===match.time)sound('hit')}}
function dismantle(){
 const a=match.player,cam=camera(),hit=match.trace(cam,{x:cam.dx,y:cam.dy,z:cam.dz},12,a.id,false);
 if(hit.type!=='build')return false;const dx=hit.x-a.x,dy=hit.y-(a.y+1.1),dz=hit.z-a.z,len=Math.hypot(dx,dy,dz)||1;
 return match.removeBuild({x:dx/len,y:dy/len,z:dz/len});
}

const orderNames={follow:'Za mną',defend:'Broń miejsca',collect:'Zbieraj',build:'Buduj'};
function closeOrders(){$('orderMenu').classList.add('hidden');$('ordersToggle').setAttribute('aria-expanded','false')}
function sendOrder(type){if(match.issueOrder(type)){closeOrders();lock();updateUI()}}
function toggleCrouch(){if(match.phase!=='play'||!match.player.alive)return;crouchRequested=!crouchRequested;updateUI()}
$('crouchButton').onclick=toggleCrouch;$('crouchButton').addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){e.preventDefault();toggleCrouch()}});
function smoke(){const c=camera();if(match.throwSmoke({x:c.dx,y:c.dy,z:c.dz})){closeOrders();updateUI()}}
$('smokeButton').onclick=smoke;$('smokeButton').addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){e.preventDefault();smoke()}});
function mark(){const c=camera();if(match.markTarget(c,{x:c.dx,y:c.dy,z:c.dz})){closeOrders();updateUI()}}
function toggleOrders(){if(match.phase!=='play'||match.mode!=='squads'||!match.player.alive)return;const open=$('orderMenu').classList.contains('hidden');$('orderMenu').classList.toggle('hidden',!open);$('ordersToggle').setAttribute('aria-expanded',String(open));if(open){shooting=false;aiming=false;drag=false;keys.clear();resetTouch();if(document.pointerLockElement)document.exitPointerLock()}else lock()}
$('ordersToggle').onclick=toggleOrders;
$('markButton').onclick=mark;for(const b of document.querySelectorAll('[data-order]'))b.onclick=()=>sendOrder(b.dataset.order);
function updateUI(){
 const duck=crouchRequested||match.player.crouchBlocked;$('crouchButton').setAttribute('aria-pressed',String(duck));$('crouchButton').textContent=match.player.crouchBlocked?'NISKI SUFIT · Z':duck?'Z · WSTAŃ':'Z · KUCNIJ';
 const training=match.mode==='training',s=match.player.stats;document.body.classList.toggle('training-match',training&&!['ready','over'].includes(match.phase));
 $('trainingControls').classList.toggle('hidden',!training||match.phase!=='play');$('trainingScore').textContent='Cele: '+match.player.kills+' · Trafienia: '+s.shotsHit+'/'+s.shotsFired+' · Celność: '+(s.shotsFired?Math.round(s.shotsHit/s.shotsFired*100):0)+'%';
 $('smokeButton').textContent='DYM · C · '+match.player.smokeCount;$('smokeButton').disabled=match.player.smokeCount<=0||match.time<(match.player.nextSmokeAt||0);
 const tactical=match.phase==='play'&&match.player.alive;
 $('tacticalControls').classList.toggle('hidden',!tactical);$('ordersToggle').classList.toggle('hidden',match.mode!=='squads');
 if(!tactical)closeOrders();
 const order=match.squadOrder;for(const b of document.querySelectorAll('[data-order]'))b.setAttribute('aria-pressed',String(order.issued&&order.type===b.dataset.order));
 $('orderStatus').textContent=match.mode==='squads'?(order.issued?'ROZKAZ: '+orderNames[order.type]:'DRUŻYNA DZIAŁA SAMODZIELNIE'):'';
 const teamMode=match.mode==='squads'&&!['ready','over'].includes(match.phase);
 document.body.classList.toggle('team-match',teamMode);
 $('teamRoster').classList.toggle('hidden',!teamMode);$('teamRoster').replaceChildren();
 if(teamMode){const title=document.createElement('strong');title.textContent='TWOJA DRUŻYNA';$('teamRoster').append(title);for(const member of match.teammates()){
  const row=document.createElement('div');row.className='team-member'+(member.alive?'':' eliminated');
  const label=document.createElement('span');label.textContent=(member.id?member.name:'Ty')+(member.alive?(match.protectionRemaining(member)>0?' · OCHRONA '+Math.ceil(match.protectionRemaining(member))+' s':''):match.respawnRemaining(member)!=null?' · '+Math.ceil(match.respawnRemaining(member))+' s':' · POZA GRĄ');row.append(label);
  for(const [stat,color]of [['hp','health'],['shield','shield']]){const track=document.createElement('i'),fill=document.createElement('em');track.className='team-bar '+color;fill.style.width=(member.alive?Math.ceil(member[stat]):0)+'%';track.append(fill);row.append(track)}
  if(member.alive&&member.lastPickup&&match.time-member.lastPickup.time<3){const item=document.createElement('small');item.className='team-pickup';item.textContent=(member.lastPickup.build?'':'+ ')+member.lastPickup.text;row.append(item)}
  row.title=member.alive?Math.ceil(member.hp)+' zdrowia · '+Math.ceil(member.shield)+' osłony':'Wyeliminowany';$('teamRoster').append(row);
 }}
 const watching=match.phase==='play'&&!match.player.alive,ally=watching?match.teammates().find(a=>a.alive):null;
 const protection=match.phase==='play'?match.protectionRemaining(match.player):0;
 $('spectatorHint').classList.toggle('respawn-protection',protection>0);$('spectatorHint').classList.toggle('hidden',!watching&&!protection);$('spectatorHint').textContent=protection?'OCHRONA PO ODRODZENIU · '+Math.ceil(protection)+' S':ally?'ODRODZENIE ZA '+Math.ceil(match.respawnRemaining(match.player)||0)+' S · OBSERWUJESZ: '+ally.name:'';
 document.body.classList.toggle('touch-playing',match.phase==='play'&&match.player.alive);const a=match.player,z=match.zone,alive=match.actors.filter(a=>a.alive).length;$('alive').textContent=training?'TRENING':match.mode==='squads'?'DRUŻYNY: '+match.livingTeams().size+' · GRACZE: '+alive:'W GRZE: '+(match.phase==='ready'?selectedBots+1:alive);$('kills').textContent=a.kills+(training?' CELÓW':' ELIMINACJI');$('hp').textContent=Math.ceil(a.hp);$('shield').textContent=Math.ceil(a.shield);$('hpBar').style.width=a.hp+'%';$('shieldBar').style.width=a.shield+'%';$('wood').textContent='▰ '+(training?'∞':a.wood)+' DREWNA';$('ammo').textContent=a.ammo;$('reserve').textContent='/ '+(training?'∞':a.reserve);$('weaponName').textContent=WEAPONS[a.weapon].name.toUpperCase();$('reloadState').textContent=a.reload>0?'PRZEŁADOWYWANIE…':'R · PRZEŁADUJ';$('stormPhase').textContent=!match.hasStorm()?'STREFA WYŁĄCZONA':z.stage==='shrink'?'STREFA SIĘ KURCZY':'CZAS DO ZWĘŻENIA';const seconds=Math.max(0,Math.ceil(z.timer));$('stormTime').textContent=!match.hasStorm()?'BEZ BURZY':String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');const away=Math.hypot(a.x-z.x,a.z-z.z)-z.r;$('stormDistance').textContent=!match.hasStorm()?'Całe miasto dostępne':away>0?Math.ceil(away)+' m do strefy':'Wewnątrz strefy';$('outside').classList.toggle('hidden',!match.hasStorm()||away<=0||match.phase!=='play');$('hitMarker').classList.toggle('hidden',!(match.hitMarker>0));const lastHit=match.lastHit,hitAge=lastHit?match.time-lastHit.time:99;$('damageNumber').textContent=hitAge<.7?(lastHit.head?'GŁOWA · ':'')+lastHit.amount:'';$('damageNumber').style.color=lastHit?.shield?'#91c8ea':'#e6e5c4';const damage=match.lastDamage,damageAge=damage?match.time-damage.time:99;$('damageOverlay').style.opacity=match.phase==='play'&&damageAge<.65?String((1-damageAge/.65)*.55):'0';$('damageOverlay').classList.toggle('shield-hit',!!damage?.shield);$('killFeed').replaceChildren();for(const e of match.feed){const row=document.createElement('div');row.textContent=e.text;$('killFeed').append(row)}$('notices').textContent=match.events.at(-1)?.text||'';const loot=match.nearestLoot(),names={smoke:'GRANAT DYMNY',chest:'OTWÓRZ SKRZYNIĘ',ammo:'AMUNICJA',wood:'DREWNO +50',shield:'OSŁONA +50',health:'APTECZKA +50'};$('mobilePickup').textContent=loot?.type==='chest'?'OTWÓRZ':'ZBIERZ';$('mobilePickup').setAttribute('aria-label',loot?.type==='chest'?'Otwórz skrzynię':'Zbierz przedmiot');$('pickupHint').textContent=!match.buildMode&&loot?'G · '+(loot.type==='weapon'?WEAPONS[loot.kind].name.toUpperCase():names[loot.type]):'';$('buildHint').classList.toggle('hidden',!match.buildMode);$('buildHint').textContent=(match.preview?.valid?'LPM · POSTAW ZA 10 DREWNA':match.preview?.reason||'WYBIERZ MIEJSCE')+' · R OBRÓT · X ROZBIÓRKA';$('buildButton').textContent=match.buildMode?'B · WRÓĆ DO BRONI':'B · BUDUJ';const signature=JSON.stringify([a.inventory.map(e=>[e.kind,e.rarity]),a.slot,match.buildMode,match.buildType]);if(signature!==slotSignature){slotSignature=signature;const slots=$('slots');slots.replaceChildren();for(let i=0;i<5;i++){const b=document.createElement('button'),item=a.inventory[i];b.className=(item?'':'empty')+(i===a.slot&&!match.buildMode?' selected':'');b.style.setProperty('--rarity',rarityColors[item?.rarity||0]);const key=document.createElement('small');key.textContent=i+1;b.append(key);b.append(document.createTextNode(item?WEAPONS[item.kind].name:'—'));b.setAttribute('aria-label',item?WEAPONS[item.kind].name:'Pusty slot '+(i+1));b.onclick=()=>{match.buildMode=false;match.selectSlot(i);focusGame();updateUI()};slots.append(b)}if(match.buildMode){slots.replaceChildren();for(const [i,type,label]of [[0,'wall','ŚCIANA'],[1,'ramp','RAMPA'],[2,'floor','PODŁOGA']]){const b=document.createElement('button');b.textContent=(i+1)+' · '+label;b.className=match.buildType===type?'selected':'';b.onclick=()=>{match.buildType=type;focusGame();updateUI()};slots.append(b)}}}drawMap($('radar'),false)}
function drawMap(c,full){$('mapLegend').textContent='D: obrona / budowa · romb: oznaczony cel · złote punkty: skrzynie · Biały punkt: Ty · turkusowe punkty: sojusznicy'+(match.hasStorm()?' · fioletowa granica: obecna strefa · biały okrąg: następna strefa':' · Brak strefy — całe miasto dostępne');const g=c.getContext('2d'),size=c.width,z=match.zone,a=match.player,span=full?1024:180,scale=size/span,left=full?0:a.x-span/2,top=full?0:a.z-span/2;g.fillStyle='#283631';g.fillRect(0,0,size,size);for(const b of match.world.blocks){if(b.x+7<left||b.x-7>left+span||b.z+7<top||b.z-7>top+span)continue;g.fillStyle=['#7f8075','#61747b','#a19a85'][b.style];g.fillRect((b.x-7-left)*scale,(b.z-7-top)*scale,14*scale,14*scale)}if(match.hasStorm()){g.fillStyle='#7934a766';g.beginPath();g.rect(0,0,size,size);g.arc((z.x-left)*scale,(z.z-top)*scale,z.r*scale,0,Math.PI*2,true);g.fill('evenodd');g.strokeStyle='#c48bf1';g.lineWidth=2;g.beginPath();g.arc((z.x-left)*scale,(z.z-top)*scale,z.r*scale,0,Math.PI*2);g.stroke();if(z.stage==='shrink'){g.strokeStyle='#e6eddb';g.lineWidth=1;g.setLineDash([5,4]);g.beginPath();g.arc((z.toX-left)*scale,(z.toZ-top)*scale,z.toR*scale,0,Math.PI*2);g.stroke();g.setLineDash([])}}for(const ally of match.teammates())if(ally.id&&ally.alive){g.fillStyle='#64e5d7';g.beginPath();g.arc((ally.x-left)*scale,(ally.z-top)*scale,3.5,0,Math.PI*2);g.fill()}if(!full)for(const bot of match.actors)if(bot.id&&bot.alive&&!match.sameTeam(bot,a)&&bot.flash>0&&Math.hypot(bot.x-a.x,bot.z-a.z)<60){g.fillStyle='#f68a67';g.fillRect((bot.x-left)*scale-2,(bot.z-top)*scale-2,4,4)}for(const e of match.loot)if(e.type==='chest'&&!e.taken){const x=(e.x-left)*scale,y=(e.z-top)*scale;g.fillStyle='#efd078';g.fillRect(x-2,y-2,4,4)}
 if(match.mode==='squads'&&match.squadOrder.issued&&['defend','build'].includes(match.squadOrder.type)){const p=match.orderAnchor();g.fillStyle='#64e5d7';g.font='bold 12px system-ui';g.fillText('D',(p.x-left)*scale-4,(p.z-top)*scale+4)}
 const ping=match.getPing();if(ping){const x=(ping.x-left)*scale,y=(ping.z-top)*scale;g.strokeStyle=ping.type==='enemy'?'#ff8b79':'#f3d87a';g.lineWidth=2;g.beginPath();g.moveTo(x,y-6);g.lineTo(x+6,y);g.lineTo(x,y+6);g.lineTo(x-6,y);g.closePath();g.stroke()}
 g.fillStyle='#f4f4d2';g.beginPath();g.arc((a.x-left)*scale,(a.z-top)*scale,3.5,0,Math.PI*2);g.fill();g.strokeStyle='#f4f4d2';g.lineWidth=2;g.beginPath();g.moveTo((a.x-left)*scale,(a.z-top)*scale);g.lineTo((a.x-left)*scale+Math.sin(a.yaw)*10,(a.z-top)*scale+Math.cos(a.yaw)*10);g.stroke()}
// A fixed simulation tick keeps movement, weapon rates and storm time consistent
// on slower machines instead of slowing the entire match below 25 FPS.
function advance(seconds){
 if(match.phase!=='play'){accumulator=0;resetTouch();return}
 accumulator=Math.min(.2,accumulator+Math.max(0,seconds));const step=1/60;
 while(accumulator+1e-8>=step&&match.phase==='play'){
  yaw+=((keys.has('KeyQ')?1:0)-(keys.has('KeyE')?1:0))*2*step-touch.lookX*2.2*step;
  pitch=clamp(pitch-touch.lookY*1.6*step,-.85,.65);
  const wasAlive=match.player.alive;
  match.update(step,{yaw,pitch,forward:clamp((keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)-touch.moveY,-1,1),side:clamp((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touch.moveX,-1,1),sprint:keys.has('ShiftLeft')||keys.has('ShiftRight'),aim:aiming,crouch:crouchRequested,jump});
  footsteps?.update(match);
  if(wasAlive!==match.player.alive){shooting=false;aiming=false;keys.clear();resetTouch();jump=false;crouchRequested=false;recoil=0;aimBlend=0;if(match.player.alive){yaw=match.player.yaw;pitch=-.08}updateUI()}
  jump=false;if(shooting)fire();recoil*=Math.exp(-step*15);aimBlend+=(Number(aiming)-aimBlend)*(1-Math.exp(-step*14));accumulator-=step;
 }
}
function showResult(){
 const r=match.result;menuMode='over';
 const training=r.mode==='training',manual=r.eliminatedBy==='Zakończenie meczu';
 showMenu(training?'TRENING ZAKOŃCZONY':manual?'MECZ ZAKOŃCZONY':r.win?'ZWYCIĘSTWO!':(r.mode==='squads'?'DRUŻYNA · MIEJSCE #':'MIEJSCE #')+r.place,
  (training?'Sprawdź swoje wyniki i spróbuj ponownie. ':manual?'Mecz zakończony przez gracza. ':r.win?(r.mode==='squads'?'Twoja drużyna zwyciężyła! ':'Jesteś ostatnim ocalałym. '):r.eliminatedBy==='Strefa'?'Wyeliminowała Cię strefa. ':'Wyeliminował Cię: '+(r.eliminatedBy||'Nieznany przeciwnik')+'. ')+'Czas: '+Math.floor(r.time/60)+' min '+Math.floor(r.time%60)+' s.',training?'TRENUJ PONOWNIE':'NOWY MECZ');
 const s=r.stats,values=[[training?'Ukończone cele':'Eliminacje',r.kills],['Obrażenia zadane',Math.round(s.damageDealt)],['Obrażenia otrzymane',Math.round(s.damageTaken)],['Celność',(s.shotsFired?Math.round(s.shotsHit/s.shotsFired*100):0)+'%'],['Trafione strzały',s.shotsHit+' / '+s.shotsFired],['Strzały w głowę',s.headshots],['Asysty',s.assists],['Odrodzenia',s.respawns],['Zbudowane elementy',s.buildsPlaced]];
 $('summaryStats').replaceChildren();for(const [label,value]of values){const item=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;item.append(dt,dd);$('summaryStats').append(item)}
 $('summarySupport').textContent=r.mode==='squads'?'Drużyna · '+r.teamKills+' eliminacji · przekazane zdrowie: '+Math.round(r.teamSupport.health)+' · naboje: '+r.teamSupport.ammo+' · zbudowane elementy: '+r.teamSupport.builds:'';
 $('matchSummary').classList.remove('hidden');
}
function endSession(){if(match.mode==='training')match.endTraining();else if(['play','pause'].includes(match.phase))match.finish(false,'Zakończenie meczu');if(match.result){presentedResult=match.result;deathCamera=null;showResult();updateUI()}}
$('resetTargets').onclick=()=>{match.resetTrainingTargets();updateUI();focusGame()};$('clearTrainingBuilds').onclick=()=>{match.clearTrainingBuilds();updateUI();focusGame()};$('endTraining').onclick=endSession;$('exitSession').onclick=endSession;
function beginDeathCamera(t){
 const killer=match.actors.find(a=>a.id===match.result.eliminatedById);
 if(match.result.win||!killer||killer===match.player){showResult();return}
 const from=camera(),a=match.player;
 let dx=a.x-killer.x,dz=a.z-killer.z,len=Math.hypot(dx,dz);
 if(len<.1){dx=Math.sin(killer.yaw);dz=Math.cos(killer.yaw);len=1}
 const pivot={x:killer.x,y:killer.y+1.45,z:killer.z},dir={x:dx/len,y:.10,z:dz/len},norm=Math.hypot(dir.x,dir.y,dir.z);
 for(const k of ['x','y','z'])dir[k]/=norm;
 const hit=match.trace(pivot,dir,4.2,killer.id,false),distance=Math.max(.5,Math.min(4.2,hit.d-.25));
 const to={x:pivot.x+dir.x*distance,y:pivot.y+dir.y*distance,z:pivot.z+dir.z*distance,dx:-dir.x,dy:-dir.y,dz:-dir.z,aim:false,spectating:killer.id};
 deathCamera={from,to,started:t,view:{...from,spectating:killer.id}};
 skinPreview(false);$('menu').classList.add('hidden');$('mapOverlay').classList.add('hidden');
 shooting=false;aiming=false;keys.clear();if(document.pointerLockElement)document.exitPointerLock();
}
function frame(t){
 const elapsed=last?Math.min(.2,Math.max(0,(t-last)/1000)):1/60;last=t;advance(elapsed);
 if(match.phase==='over'&&presentedResult!==match.result){presentedResult=match.result;beginDeathCamera(t)}
 if(deathCamera){
  const age=(t-deathCamera.started)/1000;
  if(age>=7){deathCamera=null;showResult()}
  else{const u=Math.min(1,age/2),blend=u*u*(3-2*u),{from,to}=deathCamera,view={aim:false,spectating:to.spectating};
   for(const k of ['x','y','z','dx','dy','dz'])view[k]=from[k]+(to[k]-from[k])*blend;
   const n=Math.hypot(view.dx,view.dy,view.dz)||1;view.dx/=n;view.dy/=n;view.dz/=n;deathCamera.view=view;
  }
 }
 if(renderer){renderer.render(match,camera(),elapsed);uiTime-=elapsed;if(uiTime<=0){uiTime=.1;updateUI()}}requestAnimationFrame(frame);
}

const keyFallback={z:'KeyZ',w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',q:'KeyQ',c:'KeyC',v:'KeyV',t:'KeyT',b:'KeyB',e:'KeyE',f:'KeyF',r:'KeyR',m:'KeyM',x:'KeyX',g:'KeyG',' ':'Space',Spacebar:'Space',Shift:'ShiftLeft',Escape:'Escape',Esc:'Escape',ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD',Up:'KeyW',Down:'KeyS',Left:'KeyA',Right:'KeyD'};
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight']);
function inputCode(e){
 const physical={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};
 if(e.code&&e.code!=='Unidentified')return physical[e.code]||e.code;
 const legacy={16:'Shift',27:'Escape',32:' ',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown'};
 const number=e.keyCode||e.which||0,key=e.key&&e.key!=='Unidentified'?e.key:legacy[number]||String.fromCharCode(number);
 return keyFallback[key]||keyFallback[key.toLowerCase()]||(/^[1-9]$/.test(key)?'Digit'+key:'');
}
window.addEventListener('keydown',e=>{
 const code=inputCode(e);
 if(['Space','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(code)&&match.phase==='play')e.preventDefault();
 // A held movement key must also recover after focus or pointer-lock changes.
 if(match.phase==='play'&&movementKeys.has(code))keys.add(code);
 if(e.repeat)return;
 if(code==='Escape'){if(!$('mapOverlay').classList.contains('hidden'))resume();else if(match.phase==='play')pause();else if(match.phase==='pause')resume();return}
 if(code==='KeyM'){toggleMap();return}if(match.phase!=='play'||!match.player.alive)return;
 if(code==='Space')jump=true;if(code==='KeyZ'){e.preventDefault();toggleCrouch()}
 if(code==='KeyB')toggleBuild();
 if(code==='KeyG')match.pickup();if(code==='KeyF')match.harvest();if(code==='KeyX')dismantle();
 if(code==='KeyR'){if(match.buildMode)match.buildRotation=(match.buildRotation+1)%4;else match.reloadActor(match.player)}
 if(/^Digit[6-9]$/.test(code))sendOrder(['follow','defend','collect','build'][Number(code.slice(-1))-6]);
 if(match.mode==='training'){if(code==='KeyH')match.resetTrainingTargets();if(code==='KeyJ')match.clearTrainingBuilds()}
 if(code==='KeyC')smoke();if(code==='KeyV')mark();if(code==='KeyT')toggleOrders();
 if(/^Digit[1-5]$/.test(code)){const n=Number(code.slice(-1))-1;if(match.buildMode){if(n<3)match.buildType=['wall','ramp','floor'][n]}else match.selectSlot(n)}
 updateUI();
},true);
window.addEventListener('keyup',e=>keys.delete(inputCode(e)),true);
window.addEventListener('blur',()=>{keys.clear();shooting=false;aiming=false;resetTouch();if(document.hidden)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});

let lastPointer=null;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(match.phase!=='play')return;focusGame();initAudio();lastPointer={x:e.clientX,y:e.clientY};
 if(e.pointerType==='touch'){drag=true;canvas.setPointerCapture(e.pointerId)}
});
// Mouse button chords need mousedown/up: pointerdown only fires for the first
// button, which previously prevented firing while the aim button was held.
canvas.addEventListener('mousedown',e=>{
 if(match.phase!=='play')return;e.preventDefault();focusGame();initAudio();lastPointer={x:e.clientX,y:e.clientY};
 if(e.button===1)mark();
 if(e.button===2){aiming=true;drag=document.pointerLockElement!==canvas}
 if(e.button===0){shooting=true;fire();lock();drag=document.pointerLockElement!==canvas}
});
window.addEventListener('mouseup',e=>{if(e.button===0)shooting=false;if(e.button===2)aiming=false;if(!aiming&&!shooting)drag=false});
window.addEventListener('pointerup',e=>{if(e.pointerType==='touch')drag=false});
window.addEventListener('pointermove',e=>{
 if(match.phase!=='play')return;let dx=0,dy=0;
 if(document.pointerLockElement===canvas){dx=e.movementX;dy=e.movementY}else if(drag&&lastPointer){dx=e.clientX-lastPointer.x;dy=e.clientY-lastPointer.y}
 lastPointer={x:e.clientX,y:e.clientY};yaw-=dx*.0023;pitch=clamp(pitch-dy*.0019,-.85,.65);
});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===canvas){hadLock=true;return}hadLock=false;shooting=false;aiming=false;drag=false});
canvas.addEventListener('wheel',e=>{e.preventDefault();if(match.phase!=='play')return;const delta=e.deltaY>0?1:-1;if(match.buildMode){const kinds=['wall','ramp','floor'];match.buildType=kinds[(kinds.indexOf(match.buildType)+delta+3)%3]}else match.selectSlot((match.player.slot+delta+match.player.inventory.length)%match.player.inventory.length);updateUI()},{passive:false});
$('startButton').onclick=start;$('pauseButton').onclick=()=>match.phase==='pause'?resume():pause();$('buildButton').onclick=toggleBuild;$('mapButton').onclick=toggleMap;$('closeMap').onclick=resume;
function bindStick(id,xKey,yKey){
 const pad=$(id),knob=pad.querySelector('.stick-knob');let pointer=null;
 function reset(){
  if(pointer!==null&&pad.hasPointerCapture?.(pointer))pad.releasePointerCapture(pointer);
  pointer=null;touch[xKey]=touch[yKey]=0;knob.style.transform='translate(0px,0px)';pad.classList.remove('active');
 }
 function move(e){
  const r=pad.getBoundingClientRect(),radius=r.width*.34;
  let x=(e.clientX-r.left-r.width/2)/radius,y=(e.clientY-r.top-r.height/2)/radius,n=Math.hypot(x,y);
  if(n>1){x/=n;y/=n}knob.style.transform=`translate(${x*radius}px,${y*radius}px)`;
  const strength=Math.max(0,(Math.min(n,1)-.12)/.88),length=Math.hypot(x,y)||1;
  touch[xKey]=x/length*strength;touch[yKey]=y/length*strength;
 }
 pad.addEventListener('pointerdown',e=>{
  if(match.phase!=='play'||pointer!==null)return;e.preventDefault();pointer=e.pointerId;
  try{pad.setPointerCapture(pointer)}catch{}pad.classList.add('active');move(e);
 });
 pad.addEventListener('pointermove',e=>{if(e.pointerId===pointer){e.preventDefault();move(e)}});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(event,e=>{if(e.pointerId===pointer)reset()});
 touchResetters.push(reset);
}
bindStick('moveStick','moveX','moveY');bindStick('lookStick','lookX','lookY');
function bindTouchAction(id,down,up=()=>{}){
 const button=$(id);let pointer=null;
 const stop=()=>{pointer=null;up()};
 button.addEventListener('pointerdown',e=>{if(match.phase!=='play'||pointer!==null)return;e.preventDefault();pointer=e.pointerId;try{button.setPointerCapture(pointer)}catch{}down()});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>{if(e.pointerId===pointer)stop()});
 touchResetters.push(stop);
}
bindTouchAction('mobileJump',()=>jump=true);bindTouchAction('mobilePickup',()=>match.pickup());bindTouchAction('mobileFire',()=>shooting=true,()=>shooting=false);

setupSkins();
try{renderer=new RoyaleRenderer.Renderer(canvas,match.world);renderer.assetsReady.then(()=>{ready=true;$('startButton').disabled=false;$('startButton').textContent=selectedMode==='training'?'ROZPOCZNIJ TRENING ↗':'ROZPOCZNIJ MECZ ↗'}).catch(error=>{showMenu('BŁĄD TEKSTUR',error.message,'ODŚWIEŻ STRONĘ')});requestAnimationFrame(frame)}catch(error){showMenu('NIE MOŻNA URUCHOMIĆ 3D',error.message,'ODŚWIEŻ STRONĘ');console.error(error)}
window.royale={match,get footsteps(){return footsteps},get renderer(){return renderer},start,pause,resume,camera,fire,updateUI,advance,selectSkin,get selectedSkin(){return selectedSkin}};
})();
