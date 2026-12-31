'use strict';
const assert=require('node:assert/strict'),{footstepBuffer,Footsteps}=require('../royale-audio.js'),sheet=require('../royale-footstep-samples.js');
assert.equal(sheet.rate,24000);assert.equal(Object.values(sheet.samples).reduce((sum,a)=>sum+a.length,0),7);
{
 const ctx={sampleRate:24000,createBuffer(c,n){const a=new Float32Array(n);return{getChannelData:()=>a,length:n}}};
 const roughness=a=>Math.sqrt(a.reduce((sum,v,i)=>sum+(i?(v-a[i-1])**2:0),0)/a.reduce((sum,v)=>sum+v*v,0));
 for(const surface of Object.keys(sheet.samples)){
  const bytes=Buffer.from(sheet.samples[surface][0],'base64'),raw=Array.from({length:bytes.length/2},(_,i)=>bytes.readInt16LE(i*2)/32768),soft=Array.from(footstepBuffer(ctx,surface).getChannelData(0));
  assert.ok(roughness(soft)<roughness(raw)*.75,'Sharp transients are reduced on '+surface);
  assert.ok(Math.max(...soft.map(Math.abs))<Math.max(...raw.map(Math.abs))*.9,'Impact is quieter on '+surface);
 }
}
for(const sampleRate of [24000,44100,48000]){
 const ctx={sampleRate,createBuffer:(c,n,s)=>{const a=new Float32Array(n);return{sampleRate:s,length:n,getChannelData:()=>a}}};
 for(const surface of Object.keys(sheet.samples))for(const motion of ['walk','run','land']){
  const buffer=footstepBuffer(ctx,surface,0,motion),a=buffer.getChannelData(0);assert.ok(a.every(Number.isFinite));assert.ok(buffer.length/sampleRate>.2&&buffer.length/sampleRate<.5);assert.ok(Math.max(...a.map(Math.abs))>.08);assert.ok(Math.max(...a.map(Math.abs))<.95);assert.ok(Math.abs(a[0])<.001&&Math.abs(a.at(-1))<.001,'Faded edges avoid clicks');
 }
 const walk=footstepBuffer(ctx,'asphalt',0),land=footstepBuffer(ctx,'asphalt',0,'land');assert.ok(land.length>walk.length);assert.notDeepEqual(land.getChannelData(0),walk.getChannelData(0));
}
{
 const sources=[],gains=[],pans=[],node=()=>({connect(){},disconnect(){}}),ctx={sampleRate:24000,state:'running',destination:{},createBuffer:(c,n,s)=>{const a=new Float32Array(n);return{sampleRate:s,length:n,getChannelData:()=>a}},createBufferSource(){const a={...node(),playbackRate:{value:0},start(){}};sources.push(a);return a},createGain(){const a={...node(),gain:{value:0}};gains.push(a);return a},createStereoPanner(){const a={...node(),pan:{value:0}};pans.push(a);return a}};
 const f=new Footsteps(ctx),p={id:0,x:0,y:0,z:0,yaw:0,alive:true},m={phase:'play',time:0,player:p,footsteps:[]};
 for(const [id,speed,landing]of [[1,4,false],[5,4,false],[9,6,false],[13,0,true]]){m.footsteps.push({id,actorId:0,x:0,y:0,z:0,time:0,surface:'asphalt',speed,landing});f.update(m)}
 assert.equal(sources.length,4);assert.notEqual(sources[0].playbackRate.value,sources[1].playbackRate.value,'Own steps vary even if other actors consume three event IDs');assert.ok(gains[2].gain.value>gains[0].gain.value);assert.ok(gains[3].gain.value>gains[2].gain.value);assert.ok(sources[3].buffer.length>sources[0].buffer.length);
 m.footsteps.push({id:14,actorId:1,x:-5,y:0,z:0,time:0,surface:'concrete',speed:4});f.update(m);assert.ok(pans.at(-1).pan.value>0);assert.ok(gains.at(-1).gain.value<gains[0].gain.value);m.phase='pause';m.footsteps.push({...m.footsteps[0],id:15});f.update(m);assert.equal(sources.length,5);f.reset();assert.equal(f.variants.size,0);
 m.phase='play';m.footsteps=[{id:100,actorId:0,x:0,y:0,z:0,time:0,surface:'asphalt',speed:1.4,crouching:true}];f.update(m);assert.ok(gains.at(-1).gain.value<gains[0].gain.value*.5,'Sneaking is quieter');m.footsteps.push({...m.footsteps[0],id:101,actorId:1,x:12});f.update(m);assert.equal(sources.length,6,'Distant sneaking steps are inaudible');
}
console.log('OK: seven real Foley samples, 24/44.1/48 kHz resampling, finite levels and faded edges, independent variants, run/landing strength, stereo distance and pause');
