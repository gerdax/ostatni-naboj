'use strict';
(function(root){
// Short, non-musical Foley effects. Cache several deterministic variations;
// audio randomness never consumes the simulation's random stream.
const MATERIALS={
 asphalt:{duration:.17,cutoff:2300,thud:92,grit:.63},
 concrete:{duration:.14,cutoff:3400,thud:125,grit:.46},
 grass:{duration:.23,cutoff:1100,thud:62,grit:.88},
 wood:{duration:.24,cutoff:1750,thud:168,grit:.31}
};
function footstepBuffer(context,surface,variant=0){
 const p=MATERIALS[surface]||MATERIALS.asphalt,buffer=context.createBuffer(1,Math.ceil(context.sampleRate*p.duration),context.sampleRate),data=buffer.getChannelData(0);
 let seed=12345+variant*7919,filtered=0;const blend=1-Math.exp(-2*Math.PI*p.cutoff/context.sampleRate);
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)|0;const noise=(seed>>>0)/2147483648-1,t=i/context.sampleRate;
  filtered+=blend*(noise-filtered);const attack=Math.min(1,t/.004),body=Math.sin(2*Math.PI*(p.thud+variant*3)*t)*Math.exp(-t*48),grit=filtered*Math.exp(-t/(surface==='grass'?.052:.022));
  const heel=surface==='wood'?.18*Math.sin(t*2*Math.PI*390)*Math.exp(-t*30):0;
  data[i]=attack*(body*.4+grit*p.grit+heel)*Math.min(1,(p.duration-t)/.018);
 }return buffer;
}
class Footsteps{
 constructor(context){this.context=context;this.lastId=0;this.buffers=new Map();this.played=0}
 reset(){this.lastId=0}
 update(match){
  const ctx=this.context,p=match.player;
  for(const e of match.footsteps){
   if(e.id<=this.lastId)continue;this.lastId=e.id;
   if(match.phase!=='play'||!p.alive||ctx.state!=='running'||match.time-e.time>.15)continue;
   const own=e.actorId===p.id,d=Math.hypot(e.x-p.x,e.y-p.y,e.z-p.z);if(!own&&d>20)continue;
   const key=e.surface+':'+e.id%4;if(!this.buffers.has(key))this.buffers.set(key,footstepBuffer(ctx,e.surface,e.id%4));
   const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.(),volume=(own?.16:.13*Math.pow(1-d/20,2))*(e.landing?1.35:Math.min(1.2,.7+e.speed*.07));
   src.buffer=this.buffers.get(key);src.playbackRate.value=e.landing?.86:1;gain.gain.value=volume;src.connect(gain);
   if(pan){pan.pan.value=own?0:Math.max(-1,Math.min(1,(-(e.x-p.x)*Math.cos(p.yaw)+(e.z-p.z)*Math.sin(p.yaw))/(d||1)));gain.connect(pan);pan.connect(ctx.destination)}else gain.connect(ctx.destination);
   src.onended=()=>{src.disconnect();gain.disconnect();pan?.disconnect()};src.start();this.played++;
  }
 }
}
const api={MATERIALS,footstepBuffer,Footsteps};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RoyaleAudio=api;
})(typeof window!=='undefined'?window:globalThis);
