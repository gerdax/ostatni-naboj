'use strict';
(function(root){
// Dry, generated Foley samples, trimmed and faded for individual foot contacts.
// Embedded PCM keeps file:// play and mobile audio independent of extra downloads.
const SAMPLES=typeof module!=='undefined'&&module.exports?require('./royale-footstep-samples.js'):root.RoyaleFootstepSamples;
const MATERIALS={asphalt:{cutoff:1150,level:.76,attack:.009},concrete:{cutoff:1500,level:.70,attack:.011},grass:{cutoff:800,level:.85,attack:.008},wood:{cutoff:1000,level:.68,attack:.012}},decoded=new Map();
function sourceSample(surface,variant){
 const name=SAMPLES.samples[surface]?surface:'asphalt',options=SAMPLES.samples[name],key=name+':'+variant%options.length;
 if(!decoded.has(key)){
  const raw=atob(options[variant%options.length]),pcm=new Float32Array(raw.length/2);
  for(let i=0;i<pcm.length;i++){let value=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);if(value>=32768)value-=65536;pcm[i]=value/32768}
  decoded.set(key,pcm);
 }return decoded.get(key);
}
function footstepBuffer(context,surface,variant=0,motion='walk'){
 const source=sourceSample(surface,variant),profile=MATERIALS[surface]||MATERIALS.asphalt,landing=motion==='land',duration=source.length/SAMPLES.rate+(landing?.075:0),buffer=context.createBuffer(1,Math.ceil(context.sampleRate*duration),context.sampleRate),data=buffer.getChannelData(0);
 const sample=t=>{if(t<0)return 0;const index=t*SAMPLES.rate,i=Math.floor(index);return i>=source.length?0:source[i]+((source[i+1]||0)-source[i])*(index-i)};
 // Remove the hard, click-like top end while retaining a little sole texture.
 // Two gentle low-pass stages keep impacts soft without introducing ringing.
 const cutoff=profile.cutoff*(landing?.85:motion==='run'?1.1:1),blend=1-Math.exp(-2*Math.PI*cutoff/context.sampleRate);let first=0,second=0;
 for(let i=0;i<data.length;i++){
  const t=i/context.sampleRate,input=landing?sample(t)*.80+sample(t-.065)*.22:sample(t);
  first+=(input-first)*blend;second+=(first-second)*blend;
  const fade=Math.min(1,t/profile.attack,(duration-t)/.012);
  data[i]=(second*.94+input*.06)*profile.level*fade;
 }
 return buffer;
}
class Footsteps{
 constructor(context){this.context=context;this.lastId=0;this.buffers=new Map();this.variants=new Map();this.played=0}
 reset(){this.lastId=0;this.variants.clear()}
 update(match){
  if(!SAMPLES)return; // A cached older HTML page may not include the sample sheet yet.
  const ctx=this.context,p=match.player;
  for(const e of match.footsteps){
   if(e.id<=this.lastId)continue;this.lastId=e.id;
   if(match.phase!=='play'||!p.alive||ctx.state!=='running'||match.time-e.time>.15)continue;
   const own=e.actorId===p.id,d=Math.hypot(e.x-p.x,e.y-p.y,e.z-p.z),range=e.crouching?10:20;if(!own&&d>range)continue;
   // Vary each character independently, even when a squad walks in lockstep.
   const variant=(this.variants.get(e.actorId)||0)%6;this.variants.set(e.actorId,variant+1);
   const motion=e.landing?'land':e.speed>4.8?'run':'walk',key=e.surface+':'+motion+':'+variant;
   if(!this.buffers.has(key))this.buffers.set(key,footstepBuffer(ctx,e.surface,variant,motion));
   const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.(),strength=motion==='land'?1.45:motion==='run'?1.25:1,variation=[.94,.98,.96,1,.95,.97][variant],volume=(own?.075:.06*Math.pow(1-d/range,2))*strength*variation*(e.crouching?.45:1);
   src.buffer=this.buffers.get(key);src.playbackRate.value=(motion==='land'?.90:motion==='run'?1.01:.96)+(variant%3-1)*.012;gain.gain.value=volume;src.connect(gain);
   if(pan){pan.pan.value=own?0:Math.max(-1,Math.min(1,(-(e.x-p.x)*Math.cos(p.yaw)+(e.z-p.z)*Math.sin(p.yaw))/(d||1)));gain.connect(pan);pan.connect(ctx.destination)}else gain.connect(ctx.destination);
   src.onended=()=>{src.disconnect();gain.disconnect();pan?.disconnect()};src.start();this.played++;
  }
 }
}
const api={MATERIALS,footstepBuffer,Footsteps};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RoyaleAudio=api;
})(typeof window!=='undefined'?window:globalThis);
