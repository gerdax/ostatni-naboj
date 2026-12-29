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
  await page.evaluate(()=>{const m=royale.match;m.actors.slice(1).forEach(a=>a.cooldown=1000);Object.assign(m.actors[1],{x:m.player.x,z:m.player.z+6});royale.renderer.render(m,royale.camera());royale.updateUI()});
  assert.ok(await page.locator('.bot-name.ally').count()>0,'Allies have their own visual label');
  await page.screenshot({path:mobile?'podglad-odrodzenie-telefon-v1.3.0.png':'podglad-odrodzenie-v1.3.0.png'});
  if(mobile){await page.setViewportSize({width:844,height:390});await page.evaluate(()=>royale.renderer.render(royale.match,royale.camera()));for(const id of ['teamRoster','moveStick','lookStick','mobileFire']){const b=await page.locator('#'+id).boundingBox();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=844&&b.y+b.height<=400,id+' fits landscape')}await page.screenshot({path:'podglad-odrodzenie-telefon-poziomo-v1.3.0.png'})}
  await page.evaluate(()=>{const m=royale.match;m.damage(m.player,1000,m.actors[4]);window.__frame(2000);royale.updateUI()});
  assert.equal(await page.evaluate(()=>royale.match.phase),'play');assert.equal(await page.evaluate(()=>royale.camera().spectating),1);assert.ok(await page.locator('#spectatorHint').isVisible());assert.equal(await page.locator('#mobile').isVisible(),false);
  assert.match(await page.locator('#spectatorHint').innerText(),/ODRODZENIE ZA 10 S/);
  await page.screenshot({path:mobile?'podglad-odliczanie-telefon-v1.3.0.png':'podglad-odliczanie-v1.3.0.png'});
  await page.evaluate(()=>{royale.match.botThink=()=>{};for(let i=0;i<95;i++)royale.advance(.1);royale.updateUI()});
  assert.equal(await page.evaluate(()=>royale.match.player.alive),false);
  await page.evaluate(()=>{for(let i=0;i<6;i++)royale.advance(.1);royale.updateUI();royale.renderer.render(royale.match,royale.camera())});
  assert.equal(await page.evaluate(()=>royale.match.player.alive),true);assert.match(await page.locator('#spectatorHint').innerText(),/OCHRONA PO ODRODZENIU/);assert.equal(await page.locator('#mobile').isVisible(),mobile);assert.equal(await page.evaluate(()=>royale.camera().spectating==null),true);
  await page.evaluate(()=>{royale.match.damage(royale.match.player,1000,royale.match.actors[4]);royale.match.damage(royale.match.player,1000,null,true);royale.updateUI()});assert.equal(await page.evaluate(()=>royale.match.player.hp),100);
  await page.screenshot({path:mobile?'podglad-ochrona-telefon-v1.3.1.png':'podglad-ochrona-v1.3.1.png'});
  const moved=await page.evaluate(()=>{const a=royale.match.player,x=a.x,z=a.z;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w'}));royale.advance(.2);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w'}));return Math.hypot(a.x-x,a.z-z)});assert.ok(moved>.1,'Movement works after respawn');
  await page.evaluate(()=>{for(let i=0;i<30;i++)royale.advance(.1);royale.match.damage(royale.match.player,1000,royale.match.actors[4]);royale.updateUI()});
  await page.evaluate(()=>{const m=royale.match;m.damage(m.actors[1],1000,m.actors[4]);window.__frame(2200);royale.updateUI()});assert.equal(await page.evaluate(()=>royale.camera().spectating),2,'Switch to next living ally');
  await page.evaluate(()=>{const m=royale.match;for(const e of m.actors.filter(a=>a.team!==0))m.damage(e,1000,m.actors[2]);window.__frame(3000)});
  assert.match(await page.locator('#menuText').innerText(),/Twoja drużyna zwyciężyła/);assert.match(await page.locator('#summarySupport').innerText(),/Drużyna · 20 eliminacji/);
  await page.locator('[data-mode="solo"]').click();await page.locator('#startButton').click();assert.equal(await page.evaluate(()=>royale.match.mode),'solo');assert.equal(await page.locator('#teamRoster').isVisible(),false);
  assert.equal(await page.evaluate(()=>royale.renderer.gl.getError()),0);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('OK: desktop/phone countdown, respawn, camera/movement return, touch controls reappear, results and solo restart; no JS/WebGL errors');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
