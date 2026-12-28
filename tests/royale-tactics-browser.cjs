'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
process.chdir(path.join(__dirname,'../dist-pages'));
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,chromiumSandbox:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,offline:true});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const read=u=>fs.readFileSync(u.split('?')[0],'utf8');const html=read('index.html').replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,u)=>'<style>'+read(u)+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(_,u)=>'<script>'+read(u).replace(/<\/script/gi,'<\\/script')+'</script>').replace('<head>','<head><script>window.requestAnimationFrame=cb=>{window.__frame=cb;return 1}</script>');
  await page.route('https://game.test/**',async route=>{const rel=new URL(route.request().url()).pathname.slice(1);await route.fulfill({body:rel?fs.readFileSync(rel):html,contentType:rel?(rel.endsWith('.png')?'image/png':'image/jpeg'):'text/html'})});
  await page.goto('https://game.test/',{waitUntil:'load',timeout:60000});await page.waitForFunction(()=>window.royale?.renderer&&!document.getElementById('startButton').disabled,null,{polling:100,timeout:60000});
  await page.locator('[data-mode="squads"]').click();assert.equal(await page.locator('[data-mode="squads"]').getAttribute('aria-pressed'),'true');
  await page.locator('#startButton').click();await page.evaluate(()=>window.__frame(1000));assert.equal(await page.locator('#teamRoster .team-member').count(),4);assert.match(await page.locator('#alive').innerText(),/DRUŻYNY: 6/);
  assert.equal(await page.locator('#mobile').isVisible(),mobile);
  assert.ok(await page.locator('#tacticalControls').isVisible());
  for(const order of ['follow','defend','collect','build']){if(mobile)await page.locator('#ordersToggle').click();else await page.keyboard.press('t');await page.locator('[data-order="'+order+'"]').click();assert.equal(await page.evaluate(()=>royale.match.squadOrder.type),order);assert.equal(await page.locator('#orderMenu').isVisible(),false)}
  if(!mobile){for(const [key,order]of [['6','follow'],['7','defend'],['8','collect'],['9','build']]){await page.keyboard.press(key);assert.equal(await page.evaluate(()=>royale.match.squadOrder.type),order)}}
  await page.evaluate(()=>{const m=royale.match;m.actors.slice(1).forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800,cooldown:1000}));const c=royale.camera(),e=m.actors[4];Object.assign(e,{x:c.x+c.dx*15,z:c.z+c.dz*15,y:Math.max(0,c.y+c.dy*15-1.1)});m.builds=[]});
  if(mobile)await page.locator('#markButton').click();else await page.keyboard.press('v');assert.equal(await page.evaluate(()=>royale.match.getPing()?.actorId),4);await page.evaluate(()=>royale.renderer.render(royale.match,royale.camera()));assert.ok(await page.locator('#teamMarker').isVisible());assert.match(await page.locator('#teamMarker').innerText(),/WRÓG/);
  await page.evaluate(()=>{const m=royale.match;m.actors[4].x=800;m.loot=[];m.addLoot('chest',{x:m.player.x+1.5,z:m.player.z+1,y:0});royale.updateUI();royale.renderer.render(m,royale.camera())});
  await page.screenshot({path:mobile?'podglad-skrzynia-telefon-v1.6.0.png':'podglad-skrzynia-v1.6.0.png'});
  if(mobile){assert.equal(await page.locator('#mobilePickup').innerText(),'OTWÓRZ');await page.locator('#mobilePickup').click()}else await page.keyboard.press('g');
  assert.equal(await page.evaluate(()=>royale.match.loot[0].taken),true);assert.equal(await page.evaluate(()=>royale.match.loot.length),5);
  if(mobile)await page.locator('#ordersToggle').click();else await page.keyboard.press('t');assert.ok(await page.locator('#orderMenu').isVisible());await page.screenshot({path:mobile?'podglad-rozkazy-telefon-v1.6.0.png':'podglad-rozkazy-v1.6.0.png'});
  if(mobile){await page.setViewportSize({width:844,height:390});await page.evaluate(()=>royale.renderer.render(royale.match,royale.camera()));for(const id of ['tacticalControls','orderMenu']){const b=await page.locator('#'+id).boundingBox();assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=844&&b.y+b.height<=390,id+' fits landscape')}await page.screenshot({path:'podglad-rozkazy-poziomo-v1.6.0.png'})}
  await page.evaluate(()=>{royale.pause();royale.updateUI()});assert.equal(await page.locator('#tacticalControls').isVisible(),false);assert.equal(await page.locator('#orderMenu').isVisible(),false);await page.evaluate(()=>{royale.resume();royale.updateUI()});assert.ok(await page.locator('#tacticalControls').isVisible());
  assert.equal(await page.evaluate(()=>royale.renderer.gl.getError()),0);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('OK: desktop/mobile 4 command buttons and keyboard, actual enemy ping/3D marker, chest opening and rewards, portrait/landscape fit, pause/resume, no JS/WebGL errors');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
