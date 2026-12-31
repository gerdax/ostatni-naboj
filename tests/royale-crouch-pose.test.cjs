'use strict';
const assert=require('node:assert/strict');
global.window={RoyaleCore:require('../royale-core.js')};
require('../royale-human.js');
require('../royale-kim.js');
require('../royale-maul.js');
require('../royale-stormtrooper.js');
require('../royale-vader.js');
require('../royale-renderer.js');
const {RoyaleRenderer,RoyaleHuman,RoyaleKim}=window;
const r=Object.create(RoyaleRenderer.Renderer.prototype);
r.gl={createBuffer(){},bindBuffer(){},bufferData(){}};
r.makeHumanMeshes();
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,`${x} ≠ ${y}`);
for(const skin of ['default','kim']){
 const fit=skin==='kim'?RoyaleKim.fit:null;
 const lengths=fit?.lengths||RoyaleHuman.rig.slice(4,7).map(pair=>dist(...pair));
 for(const [x,z] of [[0,0],[0,1.4],[0,-1.4],[1.4,0],[-.98,.98],[0,1]]){
  const gait={x,z,cadence:.9+.65*Math.hypot(x,z),ready:1,phase:0},a={skin,gait,weapon:1};
  assert.deepEqual(r.humanBones(a),r.humanBones({...a,crouch:0}));
  let prev,previousFeet,contacts=0;
  for(let f=0;f<=180;f++){
   a.crouch=Math.min(1,f/60);
   gait.phase=f/90%1;
   const {legs,offset}=r.legPose(a);
   const bones=r.humanBones({...a,legs});
   assert.ok(bones.every(Number.isFinite));
   for(const {hip,knee,ankle,toe} of legs){
    near(dist(hip,knee),lengths[0]);
    near(dist(knee,ankle),lengths[1]);
    near(dist(ankle,toe),lengths[2]);
    assert.ok(ankle[1]+offset>=(fit?.height??.065)-1e-6);
    assert.ok(knee[1]+offset>.10,JSON.stringify({skin,x,z,f,knee,ankle,offset}));
    if(!x&&!z)near(ankle[1]+offset,fit?.height??.065);
    if(a.crouch===1){
     assert.ok(knee[2]>.18);
     assert.ok(1.8+offset<=1.16);
    }
   }
   if(prev)for(const id of [4,5,10,11]){
    const b=id*16;
    assert.ok([0,1,2].reduce((n,k)=>n+bones[b+k]*prev[b+k],0)>.9,'Leg twist');
   }
   if(f>60)for(const [i,{ankle,pitch}] of legs.entries()){
    const foot=previousFeet[i];
    if(pitch||foot.pitch||(!x&&!z))continue;
    near(ankle[0]-foot.ankle[0],-x/gait.cadence/90);
    near(ankle[2]-foot.ankle[2],-z/gait.cadence/90);
    contacts++;
   }
   previousFeet=legs;
   prev=bones;
  }
  if(x||z)assert.ok(contacts>45);
 }
 for(const weapon of [0,1,2,3,4]){
  const a={skin,weapon,crouch:1,gait:{x:0,z:0,phase:0,ready:1,cadence:1}};
  const {model}=r.armPose(a);
  near(r.legPose(a).offset+model[13]+model[5]*(weapon?.036:.0315)+model[9]*(weapon?.837:.225),.95,.003);
  for(const reload of [.1,.5,.9]){
   const pose=r.armPose({...a,ammo:0,reserve:20,reload:reload*window.RoyaleCore.WEAPONS[weapon].reload});
   assert.ok(pose.model.every(Number.isFinite));
   for(const {shoulder,elbow,wrist} of pose.arms){
    near(dist(shoulder,elbow),dist(...RoyaleHuman.rig[1]));
    near(dist(elbow,wrist),dist(...RoyaleHuman.rig[2]));
   }
  }
 }
}
const {RoyaleVader:vader,RoyaleMaul:maul}=window;
const cape=vader.cape(),robe=maul.skirt(),skirt=RoyaleKim.skirt();
for(const skin of ['maul','vader','kim'])for(const [x,z] of [[0,0],[0,1.4],[0,-1.4],[1.4,0]]){
 const gait={x,z,cadence:1.81},a={skin,gait,crouch:1};
 for(let i=0;i<16;i++){
  gait.phase=i/16;
  Object.assign(a,r.legPose(a));
  const mesh=skin==='vader'?cape:skin==='maul'?robe:skirt;
  if(mesh===cape)vader.drape(cape,a);
  else if(mesh===robe)robe.update(maul.drape(a));
  else RoyaleKim.drape(skirt,a.legs,a.crouch);
  for(let j=1;j<mesh.p.length;j+=3)assert.ok(mesh.p[j]+a.offset>=0,skin+' below ground');
  if(mesh!==cape&&!x&&!z&&!i){
   // The front panel must wrap over each knee and leave both shoes visible.
   for(const {knee:[kx,ky,kz]} of a.legs){
    let top=-Infinity,front=-Infinity;
    for(let n=0;n<mesh.p.length;n+=3){
     if(Math.abs(mesh.p[n]-kx)>.033)continue;
     const y=mesh.p[n+1]-ky,z=mesh.p[n+2]-kz;
     if(Math.abs(z)<.05)top=Math.max(top,y);
     if(Math.abs(y)<.05)front=Math.max(front,z);
    }
    assert.ok(top>.025&&front>.04,skin+' knee protrudes through cloth');
   }
   for(let n=1;n<mesh.p.length;n+=3)assert.ok(mesh.p[n]+a.offset>.11,skin+' garment covers shoes');
  }
 }
}
console.log('OK: crouch transitions, planted feet, heels, muzzle height, reload and cloth clearance');
