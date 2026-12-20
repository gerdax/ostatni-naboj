'use strict';
const fs=require('fs'),assert=require('assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,chromiumSandbox:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,offline:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://game.test/**',async route=>{const rel=new URL(route.request().url()).pathname.slice(1);if(!rel){await route.fulfill({body:html,contentType:'text/html'});return}if(!fs.existsSync(rel)){await route.abort();return}await route.fulfill({body:fs.readFileSync(rel),contentType:rel.endsWith('.png')?'image/png':'image/jpeg'})});
 const read=u=>fs.readFileSync(u.split('?')[0],'utf8');const html=read('index.html').replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,u)=>'<style>'+read(u)+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(_,u)=>'<script>'+read(u).replace(/<\/script/gi,'<\\/script')+'</script>').replace('<head>','<head><base href="https://game.test/"><script>window.requestAnimationFrame=cb=>{window.__frame=cb;return 1}</script>');
 await page.goto('https://game.test/',{waitUntil:'load',timeout:60000});await page.waitForFunction(()=>window.royale?.renderer&&!document.getElementById('startButton').disabled,null,{polling:100,timeout:60000});
 assert.equal(await page.locator('#mobile').isVisible(),false);
 await page.locator('#startButton').click();await page.evaluate(()=>{const m=royale.match;m.actors=[m.player];const update=m.update.bind(m);m.update=(dt,input)=>{window.lastInput={...input};return update(dt,input)};window.__frame(1000)});
 assert.equal(await page.locator('#mobile').isVisible(),true);
 const box=async id=>{const b=await page.locator('#'+id).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,id:id==='moveStick'?1:id==='lookStick'?2:3}};
 const left=await box('moveStick'),right=await box('lookStick'),fire=await box('mobileFire');const cdp=await context.newCDPSession(page);
 const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await touch('touchStart',[left]);await touch('touchStart',[left,right]);
 await touch('touchMove',[{...left,y:left.y-38},{...right,x:right.x+32,y:right.y+12}]);
 const before=await page.evaluate(()=>({x:royale.match.player.x,z:royale.match.player.z,ammo:royale.match.player.ammo}));
 await touch('touchStart',[{...left,y:left.y-38},{...right,x:right.x+32,y:right.y+12},fire]);
 await page.evaluate(()=>{for(let i=0;i<5;i++)royale.advance(.1);royale.renderer.render(royale.match,royale.camera())});
 const during=await page.evaluate(()=>({input:window.lastInput,x:royale.match.player.x,z:royale.match.player.z,ammo:royale.match.player.ammo}));
 assert.ok(during.input.forward>.8&&during.input.yaw<-.1,'Both sticks affect motion and view');assert.ok(Math.hypot(during.x-before.x,during.z-before.z)>.4);assert.ok(during.ammo<before.ammo,'Third finger fires while both sticks held');
 await touch('touchCancel',[]);await page.evaluate(()=>royale.advance(.1));let input=await page.evaluate(()=>window.lastInput);assert.equal(input.forward,0);assert.equal(input.side,0);const yaw=input.yaw;await page.evaluate(()=>royale.advance(.1));assert.equal(await page.evaluate(()=>window.lastInput.yaw),yaw);
 await touch('touchStart',[left]);await touch('touchMove',[{...left,x:left.x+80}]);await page.evaluate(()=>royale.advance(.1));assert.ok(await page.evaluate(()=>window.lastInput.side)>.95,'Stick movement clamps outside radius');
 await page.evaluate(()=>{royale.pause();window.__frame(2000)});assert.equal(await page.locator('#mobile').isVisible(),false);await touch('touchCancel',[]);await page.evaluate(()=>{royale.resume();royale.advance(.1)});input=await page.evaluate(()=>window.lastInput);assert.equal(input.side,0,'Pause clears held stick');
 await page.evaluate(()=>{window.__frame(2200);royale.renderer.render(royale.match,royale.camera())});await page.screenshot({path:'/private/tmp/joystick-portrait-1.1.0.png'});
 for(const size of [{width:390,height:844},{width:844,height:390}]){await page.setViewportSize(size);for(const id of ['moveStick','lookStick','mobileFire','mobileJump','mobilePickup']){const b=await page.locator('#'+id).boundingBox();if(!b)console.log(await page.evaluate(()=>({phase:royale.match.phase,body:document.body.className,coarse:matchMedia('(pointer:coarse)').matches,display:getComputedStyle(document.getElementById('mobile')).display,html:document.getElementById('mobile').outerHTML})));assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=size.width+1&&b.y+b.height<=size.height+1,id+' fits '+size.width)}}
 await page.evaluate(()=>royale.renderer.render(royale.match,royale.camera()));await page.screenshot({path:'/private/tmp/joystick-landscape-1.1.0.png'});assert.equal(await page.evaluate(()=>royale.renderer.gl.getError()),0);assert.deepEqual(errors,[]);
 console.log('OK: real 3-finger move/look/fire, cancel, edge clamp, pause reset and portrait/landscape fit; no JS/GL errors');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
