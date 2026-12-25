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
  await page.evaluate(()=>{const m=royale.match;m.loot=[];m.builds=[];Object.assign(m.player,{x:507,z:507});m.actors.slice(1).forEach((a,i)=>Object.assign(a,{x:800+i*2,z:800,cooldown:1000}));const a=m.actors[1];Object.assign(a,{x:507,z:513,y:0,hp:30,shield:0,think:0,lootScanAt:0,route:null});m.addLoot('health',{x:507,z:520});for(let i=0;i<200&&!m.loot[0].taken;i++)m.update(.02,{});royale.updateUI();royale.renderer.render(m,royale.camera())});
  assert.equal(await page.evaluate(()=>royale.match.loot[0].taken),true);assert.equal(await page.evaluate(()=>royale.match.actors[1].hp),80);assert.match(await page.locator('#teamRoster').innerText(),/Apteczka/);
  await page.screenshot({path:mobile?'podglad-zbieranie-telefon-v1.5.0.png':'podglad-zbieranie-v1.5.0.png'});
  await page.evaluate(()=>{const m=royale.match,a=m.actors[1],enemy=m.actors[4];Object.assign(enemy,{x:a.x,z:a.z+20});a.wood=30;a.hp=100;a.shield=100;a.nextPlatformAt=0;a.think=0;m.botThink(a,.02);for(let i=0;i<200&&a.platformRoute;i++){m.update(.02,{})};royale.updateUI();royale.renderer.render(m,royale.camera())});
  assert.equal(await page.evaluate(()=>royale.match.builds.filter(b=>b.ownerId===1).length),2);assert.equal(await page.evaluate(()=>royale.match.actors[1].wood),10);assert.match(await page.locator('#teamRoster').innerText(),/Rampa/);
  assert.ok(await page.evaluate(()=>royale.match.actors[1].y)>2.9);
  await page.screenshot({path:mobile?'podglad-budowanie-boty-telefon-v1.5.0.png':'podglad-budowanie-boty-v1.5.0.png'});
  assert.equal(await page.evaluate(()=>royale.renderer.gl.getError()),0);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('OK: desktop and phone bots approach/take health, roster pickup feedback, ramp/floor construction and actual climb/resource use, no JS/WebGL errors');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
