'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
process.chdir(path.join(__dirname,'../dist-pages'));
async function capturePoses(page){
   // Inspect complete models from both sides, using the actual game renderer.
   await page.setViewportSize({width:900,height:800});
   for(const skin of ['snoop','kim','maul','vader','stormtrooper'])for(const side of [-1,1]){
    await page.evaluate(({skin,side})=>{const m=royale.match,p=m.player;m.actors.slice(1).forEach(a=>a.x=800);Object.assign(p,{skin,x:507,z:507,y:0,yaw:0,vx:0,vz:0,crouch:1,crouching:true,gait:{x:0,z:0,cadence:1.81,phase:.15,ready:1,air:0,land:0}});const c={x:p.x+side*2.7,y:1.5,z:p.z+2.5},dx=p.x-c.x,dy=.65-c.y,dz=p.z-c.z,l=Math.hypot(dx,dy,dz);royale.renderer.render(m,{...c,dx:dx/l,dy:dy/l,dz:dz/l,aim:true})},{skin,side});
    await page.screenshot({path:'podglad-kucanie-'+skin+'-'+side+'-v1.10.0.png'});
   }
}
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,chromiumSandbox:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,offline:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const read=u=>fs.readFileSync(u.split('?')[0],'utf8'),html=read('index.html').replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,u)=>'<style>'+read(u)+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(_,u)=>'<script>'+read(u).replace(/<\/script/gi,'<\\/script')+'</script>').replace('<head>','<head><script>window.requestAnimationFrame=cb=>{window.__frame=cb;return 1}</script>');
  await page.route('https://game.test/**',async route=>{const rel=new URL(route.request().url()).pathname.slice(1);await route.fulfill({body:rel?fs.readFileSync(rel):html,contentType:rel?(rel.endsWith('.png')?'image/png':'image/jpeg'):'text/html'})});
  const ready=()=>page.waitForFunction(()=>window.royale?.renderer&&!document.getElementById('startButton').disabled,null,{polling:100,timeout:60000});
  await page.goto('https://game.test/',{waitUntil:'load',timeout:60000});await ready();await page.locator('[data-storm="off"]').click();
  if(process.env.POSE_ONLY){await page.locator('[data-mode="training"]').click();await page.locator('#startButton').click();await capturePoses(page);assert.equal(await page.evaluate(()=>royale.renderer.gl.getError()),0);assert.deepEqual(errors,[]);await context.close();break}
  for(const count of [7,15,23,39]){
   await page.locator('[data-mode="squads"]').click();await page.locator('[data-bots="'+count+'"]').click();assert.match(await page.locator('#botCountDescription').innerText(),new RegExp(count+' botów'));await page.locator('#startButton').click();
   assert.equal(await page.evaluate(()=>royale.match.actors.length),count+1);assert.equal(await page.evaluate(()=>royale.match.teammates().length),4);assert.ok(await page.evaluate(()=>royale.match.actors.slice(1).every(a=>a.skin!==royale.match.player.skin)));
   await page.evaluate(()=>{royale.match.botThink=()=>{};royale.advance(.1);royale.renderer.render(royale.match,royale.camera());royale.match.finish(true);window.__frame(1000)});
  }
  await page.reload();await ready();assert.equal(await page.locator('[data-bots="39"]').getAttribute('aria-pressed'),'true','Count persists');await page.locator('[data-mode="training"]').click();assert.equal(await page.locator('#botCountPicker').isVisible(),false);await page.locator('#startButton').click();assert.equal(await page.evaluate(()=>royale.match.actors.length),5);
  const stand=await page.evaluate(()=>royale.camera().y);if(mobile)await page.locator('#crouchButton').click();else await page.keyboard.press('z');await page.evaluate(()=>{for(let i=0;i<8;i++)royale.advance(.1);royale.updateUI();royale.renderer.render(royale.match,royale.camera())});assert.equal(await page.evaluate(()=>royale.match.player.crouch),1);assert.ok(stand-(await page.evaluate(()=>royale.camera().y))>.5);assert.equal(await page.locator('#crouchButton').getAttribute('aria-pressed'),'true');
  await page.keyboard.down('w');await page.keyboard.down('Shift');const moved=await page.evaluate(()=>{const p=royale.match.player,z=p.z;for(let i=0;i<10;i++)royale.advance(.1);return p.z-z});await page.keyboard.up('w');await page.keyboard.up('Shift');assert.ok(moved>1.2&&moved<1.41);await page.evaluate(()=>{royale.updateUI();royale.renderer.render(royale.match,royale.camera())});await page.screenshot({path:mobile?'podglad-kucanie-telefon-v1.10.0.png':'podglad-kucanie-v1.10.0.png'});
  await page.keyboard.press('Escape');assert.equal(await page.locator('#botCountPicker').isVisible(),false);await page.keyboard.press('Escape');await page.evaluate(()=>royale.advance(.1));assert.equal(await page.evaluate(()=>royale.match.player.crouch),1,'Pause preserves crouch');
  if(mobile){
   await page.locator('#crouchButton').click();await page.evaluate(()=>{for(let i=0;i<8;i++)royale.advance(.1);royale.updateUI()});assert.equal(await page.evaluate(()=>royale.match.player.crouch),0);
   for(const size of [{width:390,height:844},{width:844,height:390}]){await page.setViewportSize(size);await page.evaluate(()=>royale.renderer.render(royale.match,royale.camera()));for(const id of ['moveStick','lookStick','crouchButton','mobileFire','smokeButton']){const b=await page.locator('#'+id).boundingBox();assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=size.width&&b.y+b.height<=size.height+1,id+' fits '+size.width)}}
   const point=async(id,n)=>{const b=await page.locator('#'+id).boundingBox();return{id:n,x:b.x+b.width/2,y:b.y+b.height/2}},left=await point('moveStick',1),right=await point('lookStick',2),duck=await point('crouchButton',3),cdp=await context.newCDPSession(page),touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   await touch('touchStart',[left]);await touch('touchStart',[left,right]);await touch('touchStart',[left,right,duck]);await touch('touchCancel',[]);await page.evaluate(()=>{for(let i=0;i<8;i++)royale.advance(.1);royale.updateUI();royale.renderer.render(royale.match,royale.camera())});assert.equal(await page.evaluate(()=>royale.match.player.crouch),1,'Third finger toggles crouch with both sticks held');await page.screenshot({path:'podglad-kucanie-poziomo-v1.10.0.png'});
  }else{
   await capturePoses(page);
  }
  await page.keyboard.press('Escape');await page.locator('#exitSession').click();await page.locator('[data-mode="solo"]').click();await page.locator('#startButton').click();assert.equal(await page.evaluate(()=>royale.match.actors.length),40);assert.equal(await page.evaluate(()=>royale.match.player.crouch),0);assert.equal(await page.locator('#crouchButton').getAttribute('aria-pressed'),'false');assert.equal(await page.evaluate(()=>royale.renderer.gl.getError()),0);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('OK: all four bot counts and full squads, skin exclusion, persistence/training, Z/touch crouch, smooth camera and speed, pause/restart, three-finger input, mobile layouts and special-skin side views; no JS/WebGL errors');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
