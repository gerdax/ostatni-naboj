'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
process.chdir(path.join(__dirname,'../dist-pages'));
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,chromiumSandbox:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,offline:true});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const read=u=>fs.readFileSync(u.split('?')[0],'utf8');const html=read('index.html').replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,u)=>'<style>'+read(u)+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(_,u)=>'<script>'+read(u).replace(/<\/script/gi,'<\\/script')+'</script>').replace('<head>','<head><script>window.requestAnimationFrame=cb=>{window.__frame=cb;return 1}</script>');
  await page.route('https://game.test/**',async route=>{const rel=new URL(route.request().url()).pathname.slice(1);await route.fulfill({body:rel?fs.readFileSync(rel):html,contentType:rel?(rel.endsWith('.png')?'image/png':'image/jpeg'):'text/html'})});
  await page.goto('https://game.test/',{waitUntil:'load',timeout:60000});await page.waitForFunction(()=>window.royale?.renderer&&!document.getElementById('startButton').disabled,null,{polling:100,timeout:60000});
  await page.locator('[data-mode="squads"]').click();
  for(const name of ['easy','normal','hard']){await page.locator('[data-difficulty="'+name+'"]').click();assert.equal(await page.locator('[data-difficulty="'+name+'"]').getAttribute('aria-pressed'),'true')}
  await page.screenshot({path:mobile?'podglad-trudnosc-telefon-v1.7.0.png':'podglad-trudnosc-v1.7.0.png'});
  await page.locator('#startButton').click();await page.evaluate(()=>window.__frame(1000));assert.equal(await page.evaluate(()=>royale.match.difficulty),'hard');
  await page.evaluate(()=>{const m=royale.match;m.loot=[];m.builds=[];m.actors.slice(1).forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800,cooldown:1000}));const a=m.actors[1];Object.assign(a,{x:507,z:509,hp:100,shield:50,medkits:1,reserve:180});Object.assign(m.player,{x:507,z:507,hp:25,reserve:0});m.update(.02,{});royale.updateUI();royale.renderer.render(m,royale.camera())});
  assert.equal(await page.evaluate(()=>royale.match.player.hp),75);assert.equal(await page.evaluate(()=>royale.match.actors[1].medkits),0);assert.match(await page.locator('#notices').innerText(),/Apteczka/);
  await page.screenshot({path:mobile?'podglad-pomoc-telefon-v1.7.0.png':'podglad-pomoc-v1.7.0.png'});
  await page.evaluate(()=>{for(let i=0;i<61;i++)royale.advance(.1);royale.updateUI()});assert.equal(await page.evaluate(()=>royale.match.player.reserve),32);assert.equal(await page.evaluate(()=>royale.match.actors[1].reserve),148);
  if(mobile)await page.locator('#smokeButton').click();else await page.keyboard.press('c');
  assert.equal(await page.evaluate(()=>royale.match.player.smokeCount),1);assert.equal(await page.evaluate(()=>royale.match.smokeGrenades.length),1);
  await page.evaluate(()=>{for(let i=0;i<17;i++)royale.advance(.1);const m=royale.match,s=m.smokes[0];Object.assign(m.actors[4],{x:s.x,z:s.z+13,y:0});m.actors[4].think=0;m.botThink(m.actors[4],.02);royale.updateUI();royale.renderer.render(m,royale.camera())});
  assert.equal(await page.evaluate(()=>royale.match.smokes.length),1);assert.equal(await page.evaluate(()=>royale.match.smokeGrenades.length),0);assert.equal(await page.locator('.bot-name[data-actor-id="4"]').isVisible(),false,'Enemy label hidden by smoke');
  await page.screenshot({path:mobile?'podglad-dym-telefon-v1.7.0.png':'podglad-dym-v1.7.0.png'});
  if(mobile){await page.setViewportSize({width:844,height:390});await page.evaluate(()=>royale.renderer.render(royale.match,royale.camera()));for(const id of ['moveStick','lookStick','smokeButton','mobileFire']){const b=await page.locator('#'+id).boundingBox();assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=844&&b.y+b.height<=400,id+' fits landscape')}await page.screenshot({path:'podglad-dym-poziomo-v1.7.0.png'})}
  if(mobile){
   const point=async(id,n)=>{const b=await page.locator('#'+id).boundingBox();return {id:n,x:b.x+b.width/2,y:b.y+b.height/2}};
   const left=await point('moveStick',1),right=await point('lookStick',2),grenade=await point('smokeButton',3),cdp=await context.newCDPSession(page),touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   await touch('touchStart',[left]);await touch('touchStart',[left,right]);await touch('touchMove',[{...left,y:left.y-30},{...right,x:right.x+20}]);await touch('touchStart',[{...left,y:left.y-30},{...right,x:right.x+20},grenade]);assert.equal(await page.evaluate(()=>royale.match.player.smokeCount),0,'Third finger throws smoke with both sticks held');await touch('touchCancel',[]);
  }
  await page.evaluate(()=>{royale.match.finish(true);window.__frame(3000)});await page.locator('#startButton').click();assert.equal(await page.evaluate(()=>royale.match.difficulty),'hard');assert.equal(await page.evaluate(()=>royale.match.player.smokeCount),2);assert.equal(await page.evaluate(()=>royale.match.smokes.length),0);
  assert.equal(await page.evaluate(()=>royale.renderer.gl.getError()),0);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('OK: desktop/mobile difficulty choice, real ally medkit/ammo sharing, C/touch grenade flight and smoke render/hidden label, controls fit and restart; no JS/WebGL errors');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
