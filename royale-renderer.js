'use strict';
(function(root){
// Distances in metres, angles in radians, time to peak muzzle rise in seconds.
const FIRE_MOTION=[
 {back:.059,rise:.243,lift:.042,shoulder:.014,peak:.040,bolt:.064}, // pistol
 {back:.046,rise:.091,lift:.019,shoulder:.024,peak:.035,bolt:.085}, // rifle
 {back:.084,rise:.179,lift:.036,shoulder:.044,peak:.061,bolt:0},    // shotgun
 {back:.067,rise:.130,lift:.026,shoulder:.038,peak:.054,bolt:0},    // sniper
 {back:.032,rise:.061,lift:.014,shoulder:.016,peak:.029,bolt:.069}  // SMG
];
const I=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o}
function pose(x,y,z,sx=1,sy=1,sz=1,yaw=0){const c=Math.cos(yaw),s=Math.sin(yaw);return new Float32Array([c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,z,1])}
function normalize(v){const l=Math.hypot(...v)||1;return v.map(n=>n/l)}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
// A deeply folded leg doubles back on itself. Sweep the front of the cloth
// over the kneecaps and the back under the seat, ending around both calves.
function foldedCloth(legs,s,c,t,fitted){
 const side=Math.tanh(3.2*s),w=.5+.5*side,front=.5+.5*c;
 const mix=(a,b,u)=>a+(b-a)*u;
 const joint=(key,i)=>mix(legs[1][key][i],legs[0][key][i],w);
 const kx=joint('knee',0),ky=joint('knee',1),kz=joint('knee',2);
 const cut=fitted?.42:.49,rad=fitted?.069:.097;
 const hx=mix(kx,joint('ankle',0),cut),hy=mix(ky,joint('ankle',1),cut),hz=mix(kz,joint('ankle',2),cut);
 const waist=fitted?.849:1.015,depth=fitted?.151:.128,base=fitted?-.010:.034;
 const width=fitted?.204:.171;
 const curve=(a,b,d,e,u)=>mix(mix(mix(a,b,u),mix(b,d,u),u),mix(mix(b,d,u),mix(d,e,u),u),u);
 const top=t<.56,u=top?t/.56:(t-.56)/.44;
 // The centre of the fabric sags between the knees. Its outside edges
 // roll over the joint instead of forming a flat bridge across the legs.
 const ridge=ky+rad-.045*(1-side*side)-.043*s*s;
 const fy=top?curve(waist,waist+.115,ridge,ridge,u):curve(ridge,ridge,hy+.083,hy,u);
 const fz=top?curve(base+depth,base+depth+.05,kz-.078,kz,u):curve(kz,kz+rad*1.65,hz+rad*1.4,hz+rad,u);
 const by=curve(waist,.745,.758,hy-.045,t),bz=curve(base-depth,-.19,.027,hz-rad,t);
 const x=top?curve(width*s,(width+.018)*s,kx+rad*s,kx+rad*s,u):mix(kx,hx,u*u)+rad*s;
 return [x,mix(by,fy,front),mix(bz,fz,front)];
}
function lookAt(eye,target){const z=normalize(eye.map((v,i)=>v-target[i])),x=normalize(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-x.reduce((s,v,i)=>s+v*eye[i],0),-y.reduce((s,v,i)=>s+v*eye[i],0),-z.reduce((s,v,i)=>s+v*eye[i],0),1])}
function perspective(fov,aspect,near=.1,far=220){const f=1/Math.tan(fov/2);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0])}
// Skinning uses a continuous anatomical mesh and the source's painted weights.
// Each segment maps its bind pose to its animated pose, including joint blends.
function boneFrame(a,b,leg=false,bend=0){const y=normalize(b.map((v,i)=>v-a[i])),x=normalize(cross(!leg&&Math.abs(y[2])>.94?[0,1,0]:[0,bend,1],y)),z=cross(x,y);return new Float32Array([x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0],z[1],z[2],0,...a,1])}
// Transport the sideways axis from an arm hanging down. Unlike choosing
// a different up-vector near horizontal, this keeps sleeve twist continuous.
function armFrame(a,b){
 const y=normalize(b.map((v,i)=>v-a[i])),k=y[0]/(1-y[1]);
 const x=[1-k*y[0],y[0],-k*y[2]],z=cross(x,y);
 return new Float32Array([...x,0,...y,0,...z,0,...a,1]);
}
function inverseRigid(m){const o=I();for(let c=0;c<3;c++)for(let r=0;r<3;r++)o[c*4+r]=m[r*4+c];for(let r=0;r<3;r++)o[12+r]=-(o[r]*m[12]+o[4+r]*m[13]+o[8+r]*m[14]);return o}
function binaryArray(encoded,Type=Float32Array){const raw=atob(encoded),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Type(bytes.buffer)}
function meshData(){return{p:[],n:[],uv:[]}}
function triangle(out,a,b,c,uv=[[0,0],[1,0],[1,1]]){const normal=normalize(cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i])));for(let i=0;i<3;i++){out.p.push(...[a,b,c][i]);out.n.push(...normal);out.uv.push(...uv[i])}}
function quad(o,a,b,c,d,uw=1,uh=1){triangle(o,a,b,c,[[0,0],[uw,0],[uw,uh]]);triangle(o,a,c,d,[[0,0],[uw,uh],[0,uh]])}
function cubeData(){const o=meshData();quad(o,[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]);quad(o,[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]);quad(o,[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]);quad(o,[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]);quad(o,[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]);quad(o,[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]);return o}
function sphereData(){
 const o=meshData(),segments=20,rings=12,point=(a,b)=>[Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)];
 const vertex=(x,y)=>{const a=x/segments*Math.PI*2,b=y/rings*Math.PI,v=point(a,b);o.p.push(...v);o.n.push(...v);o.uv.push(x/segments,1-y/rings)};
 for(let y=0;y<rings;y++)for(let x=0;x<segments;x++){vertex(x,y);vertex(x+1,y);vertex(x+1,y+1);vertex(x,y);vertex(x+1,y+1);vertex(x,y+1)}return o;
}
function cylinderData(){
 const o=meshData(),n=20;
 for(let i=0;i<n;i++){
  const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2;
  const vert=(angle,y,u)=>{o.p.push(Math.cos(angle),y,Math.sin(angle));o.n.push(Math.cos(angle),0,Math.sin(angle));o.uv.push(u,y+.5)};
  vert(a,-.5,i/n);vert(b,-.5,(i+1)/n);vert(b,.5,(i+1)/n);vert(a,-.5,i/n);vert(b,.5,(i+1)/n);vert(a,.5,i/n);
  triangle(o,[0,.5,0],[Math.cos(b),.5,Math.sin(b)],[Math.cos(a),.5,Math.sin(a)]);
  triangle(o,[0,-.5,0],[Math.cos(a),-.5,Math.sin(a)],[Math.cos(b),-.5,Math.sin(b)]);
 }return o;
}
// A continuous facial surface with separate front/back material regions.
// Landmark placement matches the portrait atlas instead of drawing cartoon eyes.
function headData(width,front=true,jaw=.65,portrait=false){
 const o=meshData(),rows=24,columns=32;
 const shape=t=>{if(t>.72)return Math.sqrt(Math.max(.0001,1-Math.pow((t-.72)/.28,2)))*.97;const points=[[0,.30],[.10,jaw],[.28,.92],[.50,1],[.72,.97],[.88,.75],[1,.025]];for(let i=1;i<points.length;i++)if(t<=points[i][0]){const a=points[i-1],b=points[i],f=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*f}return .025};
 const point=(u,t)=>{
  const angle=(front?-.5:.5)*Math.PI+u*Math.PI,profile=shape(t),x=Math.sin(angle)*width*profile,y=1.50+t*.342;
  const nose=front?.026*Math.exp(-Math.pow((u-.5)/.105,2)-Math.pow((t-.43)/.105,2)):0;
  const z=Math.cos(angle)*.145*Math.max(.35,profile)+nose;
  return{x,y,z,n:normalize([Math.sin(angle), (t-.5)*.8,Math.cos(angle)])};
 };
 const vertex=(u,t)=>{const v=point(u,t);o.p.push(v.x,v.y,v.z);o.n.push(...v.n);o.uv.push(front?(.5+Math.sin(-Math.PI/2+u*Math.PI)*.5):u,portrait?Math.max(.005,Math.min(.995,-.085+t*1.32)):.08+t*.90)};
 for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){const u=x/columns,v=y/rows,uu=(x+1)/columns,vv=(y+1)/rows;vertex(u,v);vertex(uu,v);vertex(uu,vv);vertex(u,v);vertex(uu,vv);vertex(u,vv)}return o;
}

// Fixed geometry is shared across the city. The swatches and decals use a
// single atlas so trim, tyres, wheels, lamps and plates need only one draw.
const citySwatches=['#14191d','#262a2d','#444c50','#727b80','#a4afb2','#d0d5d4','#070c10','#343a3e','#784031','#b36042'];
function cityAtlas(){
 const c=document.createElement('canvas');c.width=c.height=1024;
 const g=c.getContext('2d'),rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const grad=(x,y,w,h,colors)=>{const a=g.createLinearGradient(x,y,x+w,y+h);colors.forEach((v,i)=>a.addColorStop(i/(colors.length-1),v));return a};
 const circle=(r,color)=>{g.fillStyle=color;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill()};
 rect(0,0,1024,1024,'#161b20');
 citySwatches.forEach((v,i)=>rect(512+i%5*96,Math.floor(i/5)*96,96,96,v));
 // Machined rim, recessed brake disc, split spokes and lug nuts.
 g.save();g.translate(256,256);
 circle(251,'#202326');circle(241,grad(-160,-172,290,360,['#697176','#e1e3df','#505960','#b2b9bc']));
 circle(224,'#1c2024');circle(188,'#50575b');circle(165,'#43494b');circle(112,'#33393c');
 for(let i=0;i<30;i++){rect(0,-181,6,9,'#171c1f');g.rotate(Math.PI/15)}
 rect(117,-66,46,124,'#743729');
 for(let i=0;i<5;i++){
  for(const s of [-1,1]){
   g.save();g.scale(s,1);g.beginPath();g.moveTo(-2,-41);g.lineTo(13,-113);g.lineTo(47,-221);g.lineTo(80,-216);g.lineTo(45,-107);g.lineTo(32,-55);g.closePath();
   g.fillStyle=grad(5,0,66,8,['#777f83','#dee3e4','#a1a8ac','#555f66']);g.fill();g.restore();
  }g.rotate(2*Math.PI/5);
 }
 circle(73,'#838e93');circle(64,'#acb5b8');circle(36,'#3b454a');circle(27,'#66757c');
 for(let i=0;i<5;i++){g.save();g.translate(0,-51);circle(11,'#30373c');circle(6,'#838b91');g.restore();g.rotate(2*Math.PI/5)}
 g.restore();
 // Headlamp prisms, tail-light lenses and the registration plate.
 for(let i=0;i<2;i++){
  const y=520+148*i;rect(8,y,480,132,grad(0,y,0,132,i?['#6a1417','#ed5044','#a71f22','#690e13']:['#546474','#b4c3ce','#576877','#abb7bc']));
  for(let x=14;x<486;x+=7)rect(x,y+7,2,114,'#ffffff27');
  if(!i)for(const x of [112,254]){g.save();g.translate(x,y+61);circle(55,'#263643');circle(46,'#9aaab6');circle(38,'#556673');circle(29,'#cbd7d9');circle(14,'#f8f6df');g.restore()}
  rect(12,y+103,468,12,i?'#ff8371':'#fffbe8');rect(381,y+10,87,83,i?'#d7c6a9':'#e2963a');
 }
 rect(10,830,474,126,'#dbdcd2');rect(10,830,43,126,'#345377');g.fillStyle='#252a2d';g.font='bold 92px monospace';g.fillText('WL 8406',64,925);
 // Slatted heat exchanger and circular ventilation fan.
 rect(526,208,484,128,'#11191e');for(let y=214;y<332;y+=12)rect(526,y,484,5,'#515a60');
 rect(524,344,488,488,'#a4afb2');g.save();g.translate(768,588);circle(239,'#8b9396');circle(227,'#1d252a');
 for(let i=0;i<7;i++){g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-150,-95,-45,-204);g.lineTo(44,-189);g.quadraticCurveTo(-38,-100,0,0);g.fillStyle='#424c52';g.fill();g.rotate(Math.PI*2/7)}
 for(let i=0;i<12;i++){rect(-3,0,6,223,'#7c8587');g.rotate(Math.PI/6)}
 for(let r=44;r<224;r+=16){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.lineWidth=4;g.strokeStyle='#7c8587';g.stroke()}
 circle(42,'#495256');circle(32,'#80898b');g.restore();
 // Feathered contact shadows for the car chassis and the rooftop equipment.
 g.clearRect(512,840,512,184);g.save();g.translate(768,932);g.scale(2.85,1);
 const shadow=g.createRadialGradient(0,0,0,0,0,86);
 shadow.addColorStop(0,'#070d12eb');shadow.addColorStop(.58,'#070d12ac');shadow.addColorStop(1,'#070d1200');
 rect(-86,-86,172,172,shadow);g.restore();
 return c;
}
function cityFace(o,points,material,reverse=false){
 const coords=Array.isArray(material)?material:null;
 const uv=coords?null:[(560+material%5*96)/1024,1-(48+Math.floor(material/5)*96)/1024];
 const add=(a,b,c)=>{const order=reverse?[c,b,a]:[a,b,c];triangle(o,...order.map(i=>points[i]),order.map(i=>coords?[coords[i][0]/1024,1-coords[i][1]/1024]:uv))};
 add(0,1,2);if(points.length===4)add(0,2,3);
}
function decal(x,y,w,h){return[[x,y+h],[x+w,y+h],[x+w,y],[x,y]]}
function cityBox(o,x,y,z,w,h,d,m){
 const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,f=z+d/2,r=z-d/2;
 cityFace(o,[[a,l,f],[b,l,f],[b,t,f],[a,t,f]],m);cityFace(o,[[b,l,r],[a,l,r],[a,t,r],[b,t,r]],m);
 cityFace(o,[[b,l,f],[b,l,r],[b,t,r],[b,t,f]],m);cityFace(o,[[a,l,r],[a,l,f],[a,t,f],[a,t,r]],m);
 cityFace(o,[[a,t,f],[b,t,f],[b,t,r],[a,t,r]],m);cityFace(o,[[a,l,r],[b,l,r],[b,l,f],[a,l,f]],m);
}
function roofSurface(){
 const c=document.createElement('canvas');c.width=c.height=1024;
 const g=c.getContext('2d'),pixels=g.createImageData(1024,1024);
 let seed=8731;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 // Bituminous membrane in metre-wide overlapping courses, staggered end laps.
 for(let i=0;i<pixels.data.length;i+=4){
  const tone=86+(random()+random()-1)*36;
  pixels.data[i]=tone;pixels.data[i+1]=tone+3;pixels.data[i+2]=tone+4;pixels.data[i+3]=255;
 }
 g.putImageData(pixels,0,0);
 for(let i=0;i<1300;i++){
  const x=random()*1024,y=random()*1024,r=5+random()*84,shade=g.createRadialGradient(x,y,0,x,y,r);
  shade.addColorStop(0,random()<.45?'#cfbd9d0e':'#101a2113');shade.addColorStop(1,'#34373800');
  g.fillStyle=shade;g.fillRect(x-r,y-r,2*r,2*r);
 }
 const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 for(let i=0;i<14;i++){
  const x=Math.floor(i*1024/14),y=Math.floor(random()*450);
  rect(x,0,73,1024,random()<.5?'#eee7ce0d':'#0a111909');rect(x,0,4,1024,'#171c2045');rect(x+4,0,1,1024,'#bec0b378');
  for(let j=y;j<1024;j+=483){rect(x,j,73,3,'#151c2145');rect(x,j+3,73,1,'#e1ddc352')}
 }
 for(let s=0;s<4;s++){
  const edge=g.createLinearGradient(0,0,0,54);edge.addColorStop(0,'#0b1115dc');edge.addColorStop(1,'#0b111500');rect(0,0,1024,54,edge);
  const x=75,y=73;rect(x-25,y-25,50,50,'#32383b');rect(x-20,y-20,40,40,'#747d7d');
  for(let j=-15;j<=15;j+=5)rect(x+j-1,y-16,3,32,'#20292b');
  g.translate(1024,0);g.rotate(Math.PI/2);
 }
 return c;
}
function contactShade(o,x,z,w,d,y){
 cityFace(o,[[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d]],decal(519,846,498,172));
}
function roofFittings(style){
 const o=meshData();
 // A low folded-metal coping follows the existing walkable slab edge.
 for(const s of [-1,1]){
  const rail=(p,y,t,h,m)=>{cityBox(o,0,y,s*p,14.1,h,t,m);cityBox(o,s*p,y,0,t,h,2*p-t,m)};
  rail(6.93,-.083,.165,.33,style===0?8:2);rail(6.92,.1,.25,.055,style===0?9:4);rail(7.017,-.212,.027,.037,1);
  for(let k=-5;k<=5;k+=2.5){
   cityBox(o,k,.131,s*6.92,.028,.012,.247,2);cityBox(o,s*6.92,.131,k,.247,.012,.028,2);
  }
 }
 // The central playable area remains clear. Low-profile vents are grouped
 // beside the parapet and rotate with the building's detail mesh.
 const vent=(x,z)=>{
  contactShade(o,x+.076,z+.06,1.31,1.08,.007);
  cityBox(o,x,.012,z,1.66,.025,1.36,1);cityBox(o,x,.057,z,1.48,.085,1.23,3);
  cityBox(o,x,.179,z,1.34,.174,1.1,2);cityBox(o,x,.281,z,1.42,.046,1.18,4);
  for(const s of [-1,1])cityFace(o,[[x-.62,.107,z+s*.554],[x+.62,.107,z+s*.554],[x+.62,.251,z+s*.554],[x-.62,.251,z+s*.554]],decal(528,210,478,123),s<0);
  cityFace(o,[[x-.51,.308,z+.51],[x+.51,.308,z+.51],[x+.51,.308,z-.51],[x-.51,.308,z-.51]],decal(528,348,480,480));
 };
 vent(-3.74,-5.24);if(style!==0)vent(-1.92,-5.24);
 cityBox(o,-4.88,.046,-5.24,.93,.088,.22,3);cityBox(o,-5.26,.046,-3.69,.2,.088,3.3,3);
 for(let z=-5;z<-2;z+=.82)cityBox(o,-5.26,.095,z,.248,.021,.063,2);
 const x=style===1?4.65:2.55,z=4.75;
 contactShade(o,x+.04,z+.03,1.15,1.43,.007);
 cityBox(o,x,.018,z,1.54,.037,1.96,1);cityBox(o,x,.069,z,1.34,.088,1.78,4);cityBox(o,x,.118,z,1.22,.026,1.66,3);
 for(const d of [-.54,.54])cityBox(o,x-.62,.141,z+d,.125,.043,.19,2);
 cityBox(o,x+.48,.147,z,.058,.045,.34,1);
 for(let i=-1;i<=1;i++)cityBox(o,x+i*.283,.14,z,.053,.019,1.32,4);
 return o;
}
const carPaints=[[.18,.285,.36,1],[.43,.46,.47,1],[.39,.088,.065,1],[.16,.22,.21,1],[.62,.602,.53,1],[.10,.145,.20,1]];
// Average only neighbouring faces at a shallow crease. Hard edges at the
// bumper, door shuts and A-pillars must retain their own reflections.
function smoothPaint(o){
 const byPosition=new Map(),normals=o.n.slice();
 for(let i=0;i<o.p.length;i+=3){
  const key=o.p.slice(i,i+3).map(v=>Math.round(v*1e5)).join(',');
  if(!byPosition.has(key))byPosition.set(key,[]);
  byPosition.get(key).push(i);
 }
 for(const ids of byPosition.values())for(const i of ids){
  const sum=[0,0,0];
  for(const j of ids){
   const dot=normals[i]*normals[j]+normals[i+1]*normals[j+1]+normals[i+2]*normals[j+2];
   if(dot>.63)for(let k=0;k<3;k++)sum[k]+=normals[j+k];
  }
  const n=normalize(sum);
  for(let k=0;k<3;k++)o.n[i+k]=n[k];
 }
}
function carGeometry(){
 const paint=meshData(),glass=meshData(),trim=meshData(),wheelZ=1.094;
 contactShade(trim,0,0,1.14,2.44,.022);
 // Sections run from the sill over the wheel opening to the bonnet centre.
 // The wheel wells are cut into the body rather than painted onto the doors.
 const stations=[-1.742,-1.69,-1.57,-1.46,-.62,0,.62,1.46,1.57,1.69,1.742];
 for(const c of [-wheelZ,wheelZ])for(let i=0;i<=16;i++)stations.push(c+.333*Math.cos(Math.PI*i/16));
 stations.sort((a,b)=>a-b);
 function section(z,s){
  const u=Math.abs(z),nose=Math.max(0,(u-1.46)/.282),w=.765-.121*nose*nose;
  const dz=Math.abs(u-wheelZ),arch=dz<=.33301?.29+Math.sqrt(Math.max(0,.333**2-dz*dz)):.176;
  const deck=.798-.027*z-.055*nose*nose;
  return[[s*(w-.036),arch,z],[s*w,Math.max(arch+.022,.305),z],[s*(w+.006),.653-.022*nose,z],
    [s*(w-.012),deck-.056,z],[s*(w-.073),deck-.012,z],[s*(w-.21),deck+.008,z],[0,deck+.023,z]];
 }
 for(const s of [-1,1]){
  let prev;
  for(const z of stations){
   const next=section(z,s);
   if(prev){
    for(let i=0;i<6;i++)cityFace(paint,[prev[i],prev[i+1],next[i+1],next[i]],0,s<0);
    const inside=p=>[s*.535,p[1],p[2]];
    cityFace(trim,[prev[0],next[0],inside(next[0]),inside(prev[0])],0,s<0);
   }
   prev=next;
  }
  const cap=section(1.742*s,1),mirror=p=>[-p[0],p[1],p[2]];
  for(let i=0;i<5;i++)cityFace(paint,[mirror(cap[i]),cap[i],cap[i+1],mirror(cap[i+1])],0,s<0);
  cityFace(paint,[mirror(cap[5]),cap[5],cap[6]],0,s<0);
  cityBox(trim,s*.746,.21,0,.035,.077,1.52,1);
  // Door shut lines, recessed handles, mirror stalk and housing.
  for(const z of [-.718,-.07,.711]){
   for(const [x,y,xx,yy]of [[.744,.228,.769,.306],[.769,.306,.775,.654],[.775,.654,.757,.742-.027*z]])
    cityFace(trim,[[s*x,y,z-.005],[s*xx,yy,z-.005],[s*xx,yy,z+.005],[s*x,y,z+.005]],1,s<0);
  }
  for(const z of [-.59,.065]){
   cityBox(trim,s*.775,.676,z,.018,.036,.172,1);cityBox(trim,s*.786,.683,z,.014,.019,.147,4);
  }
  cityBox(trim,s*.734,.876,.614,.142,.043,.063,1);
  const mirrorPoint=(angle,r,z)=>[s*(.827+.096*r*Math.cos(angle)),.919+.053*r*Math.sin(angle),z];
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
   cityFace(paint,[mirrorPoint(a,.92,.562),mirrorPoint(b,.92,.562),mirrorPoint(b,1,.616),mirrorPoint(a,1,.616)],0,s<0);
   cityFace(paint,[mirrorPoint(a,1,.616),mirrorPoint(b,1,.616),mirrorPoint(0,0,.681)],0,s<0);
   cityFace(trim,[mirrorPoint(a,.92,.562),mirrorPoint(b,.92,.562),mirrorPoint(0,0,.562)],3,s>0);
  }
  for(const z of [-wheelZ,wheelZ]){
   contactShade(trim,s*.664,z,.308,.461,.024);
   const point=(x,r,t)=>[s*x,.29+r*Math.cos(t),z+r*Math.sin(t)];
   const profile=[[.54,.25],[.565,.285],[.595,.29],[.736,.29],[.767,.27],[.779,.242],[.78,.198]];
   for(let i=0;i<32;i++){
    const a=2*Math.PI*i/32,b=2*Math.PI*(i+1)/32;
    for(let j=1;j<profile.length;j++){
     const [x,r]=profile[j-1],[xx,rr]=profile[j];
     cityFace(trim,[point(x,r,a),point(x,r,b),point(xx,rr,b),point(xx,rr,a)],j===5?1:0,s<0);
    }
    const uv=t=>[256+250*Math.sin(t),256-250*Math.cos(t)];
    cityFace(trim,[[s*.781,.29,z],point(.781,.2,a),point(.781,.2,b)],[[256,256],uv(a),uv(b)],s<0);
   }
  }
 }
 cityBox(trim,0,.23,0,1.294,.158,3.21,0);
 // Rounded belt, raked windscreens, opaque corner pillars and a crowned roof.
 const ring=(y,w,front,rear,r)=>[[-w+r,front],[w-r,front],[w,front-r],[w,rear+r],[w-r,rear],[-w+r,rear],[-w,rear+r],[-w,front-r]].map(([x,z])=>[x,y-.027*z,z]);
 const rings=[ring(.775,.718,.972,-1.244,.095),ring(.837,.701,.916,-1.196,.091),
  ring(1.238,.557,.435,-.755,.075),ring(1.272,.544,.397,-.722,.088),ring(1.306,.463,.278,-.602,.106)];
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){
  const k=(i+1)%8,a=rings[j-1][i],b=rings[j-1][k],c=rings[j][k],d=rings[j][i];
  if(j===2&&i%2===0){
   const side=i===2||i===6,steps=side?[0,.036,.47,.53,.964,1]:[0,.026,.974,1];
   const band=(l,r,m)=>cityFace(trim,[mix(a,d,l),mix(b,c,l),mix(b,c,r),mix(a,d,r)],m);
   band(0,.021,side?4:0);band(.021,.039,0);band(.969,1,0);
   for(let n=1;n<steps.length;n++){
    const l=steps[n-1],r=steps[n];
    const lower=mix(a,d,.039),lowerEnd=mix(b,c,.039),upper=mix(d,a,.031),upperEnd=mix(c,b,.031);
    cityFace(n%2?trim:glass,[mix(lower,lowerEnd,l),mix(lower,lowerEnd,r),mix(upper,upperEnd,r),mix(upper,upperEnd,l)],0);
   }
  }else cityFace(paint,[a,b,c,d],0);
  if(j===4)cityFace(paint,[d,c,[0,1.333,-.16]],0);
 }
 // Front and rear bumper details sit on the same end planes as the shell.
 for(const s of [-1,1]){
  const panel=(x1,y1,x2,y2,z,m)=>cityFace(trim,[[x1,y1,s*z],[x2,y1,s*z],[x2,y2,s*z],[x1,y2,s*z]],m,s<0);
  panel(-.55,.208,.55,.293,1.746,1);
  cityBox(trim,0,.222,s*1.748,1.193,.055,.043,0);
  cityBox(paint,0,.462,s*1.742,1.26,.031,.042,0);
  panel(-.218,.327,.218,.459,1.748,0);panel(-.202,.339,.202,.447,1.752,decal(s>0?12:482,832,s>0?470:-470,121));
  if(s>0){panel(-.306,.478,.306,.625,1.746,4);panel(-.295,.49,.295,.614,1.749,decal(528,210,478,123))}
  else panel(-.535,.614,.535,.637,1.747,4);
  for(const t of [-1,1]){
   const x=t*(s>0?.319:.284),y=s>0?.515:.528;
   panel(x-t*.009,y-.009,t*.635,y+.113,1.746,0);
   panel(x,y,t*.624,y+.104,1.75,decal(10,s>0?522:670,476,126));
   const edge=(x,h,z)=>[x*t,h,z*s];
   // Follow each bend of the fender to keep the lens clear of the paint.
   const lens=[[.624,1.751,0],[.655,1.746,0],[.696,1.69,0],[.758,1.57,.026]];
   for(let i=1;i<lens.length;i++){
    const [xa,za,ya]=lens[i-1],[xb,zb,yb]=lens[i];
    cityFace(trim,[edge(xa,y+ya,za),edge(xb,y+yb,zb),edge(xb,y+.104-yb*.5,zb),edge(xa,y+.104-ya*.5,za)],decal(s>0?389:288,s>0?522:670,70,126),s*t<0);
   }
   panel(t*.312,.322,t*.574,.404,1.746,0);panel(t*.382,.344,t*.522,.382,1.749,s>0?4:8);
  }
 }
 smoothPaint(paint);
 return{paint,glass,trim};
}

const VS=`attribute vec3 aPos;attribute vec3 aNormal;attribute vec2 aUV;attribute vec4 aJoints;attribute vec4 aWeights;uniform mat4 uBones[13];uniform float uSkinned;uniform float uBodyWidth;uniform vec2 uGrip;uniform mat4 uVP;uniform mat4 uModel;uniform float uShadow;varying vec3 vWorld;varying vec3 vNormal;varying vec2 vUV;varying vec3 vRest;varying vec3 vRestNormal;varying float vHuman;
void main(){vRest=aPos;vRestNormal=aNormal;vHuman=uSkinned;vec4 p=vec4(aPos,1.0);vec3 n=aNormal;if(uSkinned>.5){mat4 skin=uBones[int(aJoints.x)]*aWeights.x+uBones[int(aJoints.y)]*aWeights.y+uBones[int(aJoints.z)]*aWeights.z+uBones[int(aJoints.w)]*aWeights.w;float hand=0.0;for(int i=0;i<4;i++){if(aJoints[i]==3.0||aJoints[i]==9.0)hand+=aWeights[i];}
 // Curve the fingers around the grip in bind space. Preserve the thumb
 // and the unmodified rest coordinates used by the clothing textures.
 float grip=aPos.x>0.0?uGrip.x:uGrip.y;
 if(hand>.5&&grip>0.0){
  float side=sign(aPos.x);
  vec3 lateral=vec3(.76874*side,.63952,.00713),along=vec3(.35239*side,-.43284,.82974);
  vec3 local=aPos-vec3(.4882475*side,1.08174875,.20683);
  vec3 across=cross(along,lateral)*side;
  float distance=max(0.0,dot(local,along)-.078);
  float curl=grip*(1.0-smoothstep(.040,.059,dot(local,across)));
  p.xyz-=across*dot(local,across)*smoothstep(.0,.076,distance)*.44;
  float theta=distance*max(.001,25.0*curl),cs=cos(theta),sn=sin(theta);
  float depth=dot(local,lateral)+distance*.24;
  float radius=1.0/max(.001,25.0*curl);
  p.xyz+=along*(sn*radius-distance+depth*sn)+lateral*((cs-1.0)*(radius+depth));
  float nx=dot(n,lateral),nz=dot(n,along);
  n+=lateral*((cs-1.0)*nx-sn*nz)+along*(sn*nx+(cs-1.0)*nz);
 }
 p=skin*p;n=mat3(skin)*n;
 float breadth=mix(uBodyWidth,1.0,hand);p.x*=breadth;n.x/=breadth;}vec4 w=uModel*p;vec3 scale2=vec3(dot(uModel[0].xyz,uModel[0].xyz),dot(uModel[1].xyz,uModel[1].xyz),dot(uModel[2].xyz,uModel[2].xyz));vNormal=normalize(mat3(uModel)*(n/max(scale2,vec3(.0001))));if(uShadow>.5){w.xz+=w.y*vec2(.55,.32);w.y=uShadow>1.5?.0004:.018;}vWorld=w.xyz;vUV=aUV;gl_Position=uVP*w;}`;
const FS=`precision highp float;varying vec3 vRest;varying vec3 vRestNormal;varying float vHuman;uniform float uGarment;uniform float uOutfit;varying vec3 vWorld;varying vec3 vNormal;varying vec2 vUV;uniform sampler2D uTex;uniform sampler2D uWardrobe;uniform sampler2D uHeadViews;
uniform bool uPortugalHair;uniform float uHasHeadViews;uniform float uLegacyPortrait;uniform vec4 uColor;uniform float uMode;uniform vec3 uEye;uniform float uOutside;uniform float uShadow;uniform float uGloss;uniform float uFill;uniform float uFigure;
${root.RoyaleDrake?.fragment||''}
${root.RoyaleKendrick?.fragment||''}
${root.RoyaleKim?.fragment||''}
${root.RoyaleHan?.fragment||''}
vec4 headView(vec2 cell,vec2 uv){vec4 c=texture2D(uHeadViews,(clamp(uv,vec2(.004),vec2(.996))+cell)*.5);float gray=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));if(gray<.018&&c.r>.30&&c.r<.66)c.rgb=uPortugalHair&&vRest.y>1.706?vec3(.105,.095,.09):uColor.rgb;return c;}
void main(){
 if(uMode< -2.5){
  // Fade each puff at grazing angles, including when viewed from within.
  vec3 n=normalize(vNormal);
  float facing=abs(dot(n,normalize(uEye-vWorld)));
  float light=.055*n.y+.018*sin(vWorld.x*2.7+vWorld.z)*sin(vWorld.y*3.1-vWorld.z);
  gl_FragColor=vec4(uColor.rgb+light,uColor.a*smoothstep(.02,.63,facing));return;
 }
 if(uShadow>.5){float fade=1.0-smoothstep(45.0,110.0,distance(vWorld,uEye));gl_FragColor=vec4(.055,.065,.08,.09*fade);return;}
 if(uMode>2.5&&uMode<3.5){
  vec3 ray=normalize(vWorld-uEye);float up=clamp(ray.y*1.6,0.0,1.0);
  gl_FragColor=vec4(mix(vec3(.56,.64,.69),vec3(.29,.40,.50),sqrt(up)),1.0);return;
 }
 vec4 base=uColor;
 if(uMode>.5&&uMode<1.5)base*=texture2D(uTex,vUV);
 if(uMode>1.5&&uMode<2.5){
  vec2 cell=mod(vWorld.xz,24.0);bool road=cell.x<5.5||cell.y<5.5;bool pavement=!road&&(cell.x<8.0||cell.y<8.0||cell.x>22.0||cell.y>22.0);
  float grain=fract(sin(dot(floor(mod(vWorld.xz,3.0)*80.0),vec2(.123,.731)))*43758.54);
  base=road?texture2D(uTex,vWorld.xz/3.0):pavement?vec4(vec3(.48,.475,.45)*(.97+grain*.06),1.0):vec4(.23,.28,.18,1.0);
  bool lane=(abs(cell.x-2.75)<.065&&cell.y>6.0&&mod(cell.y,7.0)<3.6)||(abs(cell.y-2.75)<.065&&cell.x>6.0&&mod(cell.x,7.0)<3.6);
  bool crossing=(cell.x<5.4&&cell.y>6.0&&cell.y<8.0&&mod(cell.x,1.3)<.7)||(cell.y<5.4&&cell.x>6.0&&cell.x<8.0&&mod(cell.y,1.3)<.7);
  if(lane||crossing)base=vec4(vec3(.72,.70,.63)*(.85+grain*.15),1.0);
  if(pavement&&(mod(cell.x,1.2)<.018||mod(cell.y,1.2)<.018))base.rgb*=.72;
 }
 if(uMode>3.5&&uMode<4.5){
  float v=clamp((vRest.y+.10)/2.0266667,.003,.997);
  vec4 front=texture2D(uTex,vec2(clamp(.25+vRest.x/2.56,.004,.496),v));
  vec4 back=texture2D(uTex,vec2(clamp(.75-vRest.x/2.56,.504,.996),v));
  base=mix(back,front,smoothstep(-.30,.30,vRestNormal.z));
  if(uOutfit>4.5){
   float px=vUV.x,py=vUV.y;
   float lower=1.-smoothstep(.72,.93,py);
   float vv=(py+.10)/2.0266667+.016*lower;
   float foot=1.-smoothstep(.23,.44,py);
   px-=sign(px)*.012*foot;
   vec3 frontCloth=texture2D(uTex,vec2(.249+px/2.56,vv)).rgb;
   vec3 backCloth=texture2D(uTex,vec2(.750-px/2.56,vv)).rgb;
   base.rgb=mix(backCloth,frontCloth,smoothstep(-.40,.40,vRestNormal.z));
   // The tops of the shoulders face up. Project a grained leather panel
   // along depth here to avoid stretching a single row of the front atlas.
   float shoulder=smoothstep(1.34,1.411,py)*smoothstep(.082,.132,abs(px));
   float top=shoulder*smoothstep(.35,.76,vRestNormal.y);
   vec2 panel=vec2(.75-(abs(px)-.157)*.42,.651+(vRest.z-.020)*.38);
   base.rgb=mix(base.rgb,texture2D(uTex,panel).rgb,top*.89);
   float lion=smoothstep(.05,.20,frontCloth.r-frontCloth.b)*smoothstep(.0,.12,vRestNormal.z)
              *(1.-smoothstep(.07,.10,abs(py-1.01)))*(1.-smoothstep(.075,.10,abs(px)));
   base.rgb*=1.14+.43*lion;
  }else if(uOutfit>3.5){
   // Han's sleeves have separate UV islands. This keeps vest seams off the
   // upper arms and the hands clear of the projected shirt during animation.
   float shoulder=abs(vRest.x)+.29*(vRest.y-1.4)+.04*abs(vRest.z);
   float seam=mix((vUV.x-.49)*.085,shoulder-.182,smoothstep(1.295,1.35,vRest.y));
   float arm=smoothstep(-.0015,.0015,seam);
   float across=vRest.z-.021-.186*clamp(1.-vUV.y/.262,0.,1.);
   vec2 sleeve=vec2(.25+sign(vRest.x)*(.42+across)/2.56,(1.04+vUV.y)/2.0266667);
   vec3 cotton=texture2D(uTex,sleeve).rgb;
   base.rgb=mix(base.rgb,mix(vec3(.725,.532,.39),cotton,smoothstep(.004,.008,vUV.y)),arm);
   base.rgb*=1.-.42*(1.-smoothstep(.0008,.005,abs(seam)));
   // The broken red piping follows the outside of each thigh, never the front.
   if(vRest.y>.46&&vRest.y<.93&&abs(vRest.x)>.145){
    float stripe=1.-smoothstep(.006,.010,abs(vRest.z-.022));
    float dash=smoothstep(.08,.14,fract(vRest.y*42.));
    base.rgb=mix(base.rgb,vec3(.70,.205,.135),stripe*dash);
   }
  }
 }
 if(uMode>4.5&&uMode<5.5){
  ${root.RoyaleHan?'if(uLegacyPortrait>3.5&&uLegacyPortrait<4.5&&uHasHeadViews>.5){base=vec4(hanPortrait(vRest,uMode>5.1),1.);}else':''}
  if(uLegacyPortrait>4.5){
   // The four source portraits have independent optical centres. The front
   // landmarks stay fixed on the mesh, including on the eyelids and nostrils.
   float x=vRest.x,y=vRest.y,z=vRest.z;
   float row=.870-(y-1.520)*4.30;
   if(y>1.571)row=.651-(y-1.571)*4.52;
   if(y>1.594)row=.547-(y-1.594)*3.49;
   if(y>1.638)row=.393-(y-1.638)*4.13;
   if(y>1.656)row=.319-(y-1.656)*3.90;
   if(y>1.710)row=.108-(y-1.710)*2.22;
   float fx=.503+x*mix(3.21,3.54,smoothstep(1.59,1.63,y));
   float sy=.394-(y-1.638)*3.87;
   if(y>1.690)sy=.193-(y-1.690)*2.90;
   float ear=(1.-smoothstep(.027,.055,abs(z-.051)))*(1.-smoothstep(.028,.053,abs(y-1.618)));
   float sx=mix(.389+(z-.048)*3.49,.390+(z-.051)*5.02,ear);
   sy=mix(sy,.495-(y-1.619)*3.91,ear);
   sy+=.048*smoothstep(.058,.096,z)*(1.-smoothstep(1.570,1.606,y));
   float by=.402-(y-1.638)*3.63;
   float bx=.501-x*3.13;
   vec4 front=texture2D(uHeadViews,.5*vec2(clamp(fx,.258,.744),2.-clamp(row,.028,.97)));
   vec4 left=texture2D(uHeadViews,.5*vec2(1.+clamp(sx,.125,.86),2.-clamp(sy,.027,.985)));
   vec4 right=texture2D(uHeadViews,.5*vec2(2.-clamp(sx,.125,.86),1.-clamp(sy,.027,.985)));
   vec4 back=texture2D(uHeadViews,.5*vec2(clamp(bx,.245,.755),1.-clamp(by,.029,.97)));
   // Use head-space position, not the camera or the folds of the ear, to
   // transition between projections. This keeps both profiles stable in motion.
   vec4 side=mix(left,right,smoothstep(-.012,.012,x));
   float frontMask=smoothstep(.094,.130,z-.28*max(0.,abs(x)-.038));
   float backMask=1.-smoothstep(-.016,.031,z);
   base=mix(mix(side,back,backMask),front,frontMask);
   // The convex back of the pinna is smoother than the front.
   float outer=smoothstep(.075,.082,abs(x))*ear;
   vec3 shell=mix(vec3(.48,.269,.171),vec3(.62,.384,.26),smoothstep(1.594,1.642,y));
   base.rgb=mix(base.rgb,shell,outer*(1.-smoothstep(-.64,-.10,vRestNormal.z))*.77);
   base.rgb*=vec3(1.145,1.105,1.065);
  }else{
  // Each side has its own calibrated image. Profiles use head depth (Z),
  // so the temple, ear and nape are never stretched from a frontal body photo.
  float v=(vRest.y-1.46)/.34;
  vec4 front=headView(vec2(0.0,1.0),vec2(.5+vRest.x/.34,v));
  vec4 left=headView(vec2(1.0,1.0),vec2(.5+(vRest.z-.055)/.34,v));
  vec4 back=headView(vec2(0.0,0.0),vec2(.5-vRest.x/.34,v));
  vec4 right=headView(vec2(1.0,0.0),vec2(.5-(vRest.z-.055)/.34,v));
  // The right photograph has a higher hairline. Borrow the matching left
  // strands only where its opposite projection exposes skin above the temple.
  if(uPortugalHair){
   float temple=smoothstep(1.702,1.713,vRest.y)*smoothstep(.068,.095,vRest.z);
   right=mix(right,left,temple*smoothstep(.04,.16,right.r-left.r));
  }
  vec3 direction=normalize(vRestNormal);vec4 weights=pow(max(vec4(direction.z,-direction.x,-direction.z,direction.x),vec4(0.0)),vec4(5.0))+vec4(.00001);weights/=dot(weights,vec4(1.0));
  base=front*weights.x+left*weights.y+back*weights.z+right*weights.w;
  if(uHasHeadViews<.5){float grain=fract(sin(dot(floor(vRest.xy*3500.0),vec2(12.9898,78.233)))*43758.5453);base=vec4(uColor.rgb*(.97+grain*.06),1.0);}
  // Preserve the established frontal portrait landmarks and use the new atlas
  // for the forehead, sides, ears and rear surface.
  vec4 face=texture2D(uTex,clamp(vUV,vec2(.004),vec2(.996)));
  float faceRegion=smoothstep(.080,.115,vRest.z)*(1.0-smoothstep(.045,.065,abs(vRest.x)))*smoothstep(1.535,1.552,vRest.y)*(1.0-smoothstep(1.670,1.700,vRest.y));
  if(uLegacyPortrait>1.5){
   // A registered forehead must cover the brows in the lower-resolution head view.
   float fur=step(2.5,uLegacyPortrait)*(1.0-step(3.5,uLegacyPortrait));
   if(fur>.5){
    float angle=atan(vRest.x,vRest.z-.055);
    base=texture2D(uHeadViews,vec2(angle*.31831,vRest.y*3.0))*vec4(.84,.80,.76,1.);
   }
   faceRegion=smoothstep(.072,.115,vRest.z)*(1.0-smoothstep(.052+.014*fur,.076+.014*fur,abs(vRest.x)))
     *smoothstep(1.515,1.539,vRest.y)*(1.0-smoothstep(1.696+.052*fur,1.72+.05*fur,vRest.y));
  }
  if(uLegacyPortrait>3.5){
   // Fade the studio backdrop out before the jaw turns toward the ear.
   faceRegion*=1.0-smoothstep(.047,.065,abs(vRest.x));
   face.rgb=mix(face.rgb,uColor.rgb,.08);
  }
  base=mix(base,face,faceRegion*min(1.0,uLegacyPortrait));
  float stableFront=smoothstep(.045,.09,vRest.z)*(1.0-smoothstep(.06,.09,abs(vRest.x)))*smoothstep(1.53,1.55,vRest.y);
  if(uLegacyPortrait<.5)base=mix(base,front,stableFront);
  }
  if(vRest.y<1.530){float bodyV=(vRest.y+.10)/2.0266667;vec4 neckFront=texture2D(uWardrobe,vec2(.25+vRest.x/2.56,bodyV));vec4 neckBack=texture2D(uWardrobe,vec2(.75-vRest.x/2.56,bodyV));vec3 neck=mix(neckBack,neckFront,smoothstep(-.30,.30,vRestNormal.z)).rgb;base.rgb=mix(neck,base.rgb,smoothstep(1.515,1.530,vRest.y));}base.a=1.0;
 }
 if(uMode>5.5&&uMode<6.5){
  vec3 n=normalize(vNormal),v=normalize(uEye-vWorld),r=reflect(-v,n);float fresnel=.045+.34*pow(1.0-max(0.0,dot(n,v)),3.0);
  vec3 reflection=mix(vec3(.12,.16,.18),vec3(.54,.65,.72),smoothstep(-.25,.75,r.y));
  base.rgb=mix(uColor.rgb*mix(1.05,.65,vUV.y),reflection,fresnel);base.a=min(.96,uColor.a+.06*vUV.y+fresnel*.14);
  if(uMode>6.1){
   float tint=smoothstep(.03,.93,vUV.y);
   float glint=exp(-85.*(r.y-.11)*(r.y-.11))*smoothstep(.26,.86,r.z);
   base.rgb=mix(uColor.rgb*mix(1.38,.35,tint),reflection,fresnel+.09*glint);
   base.a=min(.96,uColor.a+.29*tint+.18*fresnel);
  }
 }
 if(uMode>7.5&&uMode<8.5){
  // Black lacquer and smoked glass. Reflect the sky and two soft-edged
  // window strips in world space so the highlights travel as the head turns.
  vec3 hn=normalize(vNormal),hv=normalize(uEye-vWorld),hr=reflect(-hv,hn);
  float grazing=pow(max(0.,1.-abs(dot(hn,hv))),3.);
  float sky=smoothstep(-.16,.83,hr.y);
  float key=(1.-smoothstep(.045,.21,abs(hr.x+.56)))*smoothstep(-.05,.14,hr.y)*(1.-smoothstep(.62,.81,hr.y))*smoothstep(.25,.55,hr.z);
  float fill=(1.-smoothstep(.02,.13,abs(hr.x-.73)))*smoothstep(-.14,.11,hr.y)*(1.-smoothstep(.49,.67,hr.y))*smoothstep(.12,.37,hr.z);
  float env=(.018+.12*sky+.20*grazing+.77*key+.44*fill)*uGloss*uGloss;
  base=vec4(uColor.rgb+vec3(.87,.94,1.)*env,1.);
 }
 if(uMode>8.5&&uMode<9.5){
  float front=smoothstep(.04,.152,vRest.z);
  float boundary=1.582+.059*smoothstep(-.032,.065,vRest.z)+.058*front-.011*smoothstep(.0,.058,abs(vRest.x))+.0015*sin(448.*vRest.x);
  if(vRest.y<boundary||abs(vRest.x)>.082&&vRest.y<1.649)discard;
  base*=texture2D(uTex,vUV);
 }
 if(uMode>9.5&&uMode<10.5){
  // Use rest-space projection, independent of the camera and local normals.
  float x=vRest.x,y=vRest.y,z=vRest.z;
  float angle=atan(abs(x),z-.050);
  float unwrapped=mix(abs(x),angle*.08135,1.-smoothstep(.062,.123,z));
  vec2 uv=vec2(.5+unwrapped/.512,(y-1.498)/.256);
  // The cut of the cylindrical map falls on the rear meridian. Use the
  // same half there so implicit mip gradients cannot cross the entire atlas.
  vec4 mirrored=texture2D(uTex,vec2(1.-uv.x,uv.y));
  base=mix(texture2D(uTex,uv),mirrored,step(0.,-x)*smoothstep(.0,.045,z));
  float eyes=(1.-smoothstep(.005,.007,abs(y-1.638)))*(1.-smoothstep(.011,.018,abs(abs(x)-.032)))*smoothstep(.123,.139,z);
  base.rgb*=vec3(1.37,1.25,1.19)+eyes*vec3(.30,.39,.29);
 }
 if(uMode>10.5&&uMode<11.5){
  float t=1.-vUV.y;
  base*=texture2D(uTex,vUV);
  base.rgb*=mix(vec3(.24,.16,.12),vec3(1.14,1.18,1.20),smoothstep(.14,.72,t));
 }
 if(uMode>11.5&&uMode<13.5)base*=texture2D(uTex,vUV*(uMode>12.5?3.5:1.75));
 ${root.RoyaleDrake?.material||''}
${root.RoyaleKendrick?.material||''}
${root.RoyaleKim?.material||''}
 if(uMode>6.5&&uMode<7.5){gl_FragColor=uColor;return;}
 if(base.a<.05)discard;
 vec3 n=normalize(vNormal),sun=normalize(vec3(-.55,1.0,-.32)),view=normalize(uEye-vWorld),halfway=normalize(sun+view);
 float diffuse=max(0.0,dot(n,sun));
 vec3 light=vec3(.65+.35*diffuse);if(uFigure>.5){light=vec3(.36,.40,.45)+vec3(.61,.58,.53)*diffuse;light+=vec3(.12,.15,.19)*pow(1.0-max(0.0,dot(n,view)),2.0);}light=mix(light,vec3(.75,.77,.78),uFill*.45);
 float materialGloss=uGloss;
 if(uMode>3.5&&uMode<4.5){float skin=step(1.48,vRest.y)+step(.445,abs(vRest.x));materialGloss=mix(uGloss,.06,clamp(skin,0.0,1.0));if(uOutfit>1.5&&uOutfit<2.5)materialGloss=mix(.05,materialGloss,smoothstep(.90,.97,vRest.y));}
 float spec=pow(max(0.0,dot(n,halfway)),mix(12.0,90.0,materialGloss))*materialGloss*.32;
 vec3 color=base.rgb*light+vec3(1.0,.95,.86)*spec;
 if(uMode>9.5){
  vec3 key=normalize(vec3(.50,.83,.62)),rim=normalize(vec3(-.72,.47,-.50));
  float soft=pow(max(0.,dot(n,key)),2.),edge=pow(max(0.,dot(n,rim)),3.);
  vec3 sheen=vec3(.86,.91,1.)*pow(max(0.,dot(n,normalize(key+view))),19.);
  if(uMode<10.5){
   color+=base.rgb*(.06+.18*soft)+sheen*.11+vec3(.10,.12,.15)*edge;
  }else if(uMode<11.5){
   color+=base.rgb*(.09+.25*soft)+sheen*.11;
  }else{
   color+=base.rgb*(.16+.26*soft)+sheen*(.019+materialGloss*.23)+vec3(.076,.085,.097)*edge;
  }
 }
 ${root.RoyaleDrake?.lighting||''}
${root.RoyaleKendrick?.lighting||''}
${root.RoyaleKim?.lighting||''}
${root.RoyaleHan?.lighting||''}
${root.RoyaleStormtrooper?.lighting||''}
${root.RoyaleVader?.lighting||''}
 // Clearcoat and tinted automotive glass reflect a muted, distant skyline.
 if(uMode<-.5){
  vec3 r=reflect(-view,n);
  float grazing=pow(1.-clamp(dot(n,view),0.,1.),3.);
  vec2 street=normalize(r.xz+vec2(.0001));
  float angle=atan(street.x,street.y),cell=floor(angle*5.);
  float skyline=.13+.072*sin(angle*5.)+.047*cos(angle*8.)+.032*fract(sin(cell*23.49)*138.56);
  float sky=smoothstep(skyline-.13,skyline+.13,r.y);
  vec3 buildings=mix(vec3(.10,.125,.14),vec3(.27,.31,.34),smoothstep(-.4,.4,r.y));
  buildings*=.85+.15*smoothstep(.04,.09,abs(fract(angle*28.)-.5));
  vec3 env=mix(buildings,mix(vec3(.66,.75,.81),vec3(.32,.44,.55),max(0.,r.y)),sky);
  if(uMode< -1.5){
   float belt=smoothstep(.20,.77,vRest.y);
   color=mix(color*(.78+.29*belt),env,.117+.23*grazing);
   color+=vec3(.049,.057,.063)*exp(-32.*(r.y-.32)*(r.y-.32))*belt;
  }
  else color=mix(vec3(.029,.059,.079),env,.45+.37*grazing)*(.71+.29*smoothstep(.83,1.22,vRest.y));
 }
 float fog=smoothstep(45.0,155.0,distance(vWorld,uEye));color=mix(color,vec3(.47,.57,.64),fog);
 color=mix(color,vec3(.43,.2,.62),uOutside*.24);
 gl_FragColor=vec4(color,base.a);
}`;

class Renderer{
 constructor(canvas,world){this.canvas=canvas;this.world=world;const gl=this.gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});if(!gl)throw Error('WebGL nie jest dostępny. Włącz przyspieszenie graficzne przeglądarki.');const shader=(type,text)=>{const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};const program=this.program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,VS));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);this.loc={};for(const name of ['uVP','uModel','uTex','uColor','uMode','uEye','uOutside','uShadow','uGloss','uFill','uBones','uSkinned','uBodyWidth','uGrip','uFigure','uGarment','uOutfit','uWardrobe','uHeadViews','uLegacyPortrait','uHasHeadViews','uPortugalHair'])this.loc[name]=gl.getUniformLocation(program,name);this.attrs=['aPos','aNormal','aUV','aJoints','aWeights'].map(n=>gl.getAttribLocation(program,n));gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);this.cube=this.mesh(cubeData());this.sphere=this.mesh(sphereData());this.cylinder=this.mesh(cylinderData());const ramp=meshData();quad(ramp,[-2,0,-2],[2,0,-2],[2,3,2],[-2,3,2]);this.ramp=this.mesh(ramp);this.white=this.texture(this.makeCanvas('#fff'));this.wood=this.texture(this.woodCanvas());this.fabric=this.white;this.denim=this.white;this.metal=this.white;this.shadowPass=false;this.groupMatrix=null;this.materials=[this.white,this.white,this.white];this.asphalt=this.white;this.makeCity();this.identity=I();this.assetsReady=Promise.all([this.loadAssets(),root.RoyaleDrake?.load(this),root.RoyaleKendrick?.load(this),root.RoyaleKim?.load(this),this.loadAtlas(root.RoyaleMaulMaterials).then(tiles=>this.maulMaterials=tiles),this.loadFaces(),this.loadClothTextures(),this.loadWardrobe(),this.loadHeadViews(),this.loadReferenceFaces()]).then(()=>this.loadNewPortraitAtlases());this.lastBuildSignature='';this.buildMeshes=[];this.makeHumanMeshes();this.makePortraitMeshes()}
 makeCanvas(color){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,64,64);return c}
 woodCanvas(){const c=this.makeCanvas('#8b6a43'),g=c.getContext('2d');for(let y=0;y<64;y+=16){g.fillStyle='#3d3021';g.fillRect(0,y,64,2);g.fillStyle='#b5946455';g.fillRect(0,y+3,64,1);for(let x=0;x<64;x+=2){g.fillStyle='rgba(40,24,12,'+(.03+Math.random()*.15)+')';g.fillRect(x,y+5,1,10)}}return c}
 texture(image,size=1024){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);let source=image;if(image.width!==size||image.height!==size){const c=document.createElement('canvas');c.width=c.height=size;c.getContext('2d').drawImage(image,0,0,size,size);source=c}gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);const ext=gl.getExtension('EXT_texture_filter_anisotropic');if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));return t}
 loadAtlas(source){return new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>{try{const tiles=[];for(let i=0;i<4;i++){const c=document.createElement('canvas');c.width=c.height=image.width/2;c.getContext('2d').drawImage(image,i%2*image.width/2,Math.floor(i/2)*image.height/2,image.width/2,image.height/2,0,0,c.width,c.height);tiles.push(this.texture(c))}resolve(tiles)}catch(e){reject(e)}};image.onerror=()=>reject(Error('Nie udało się odczytać tekstur gry'));image.src=source;
 })}
 loadAssets(){const tasks=[this.loadAtlas(root.RoyaleAssets.materials).then(tiles=>{this.materials=[tiles[0],tiles[1],tiles[3]];this.asphalt=tiles[2]})];if(root.RoyaleAssets.gear)tasks.push(this.loadAtlas(root.RoyaleAssets.gear).then(tiles=>{[this.fabric,this.denim,this.wood,this.metal]=tiles}));return Promise.all(tasks)}

 loadImage(source){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Nie udało się odczytać tekstur postaci'));image.src=source})}
 faceTexture(image,sx,sy,sw,sh){
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#ae8465';g.fillRect(0,0,512,512);g.drawImage(image,sx,sy,sw,sh,0,0,512,512);
  return this.texture(c);
 }
 loadFaces(){
  this.faceMaps={};const tasks=[];
  if(root.RoyaleAssets.faces)tasks.push(this.loadImage(root.RoyaleAssets.faces).then(image=>{for(const [i,id]of ['snoop','dre','eminem','weeknd'].entries()){const w=image.width/2,h=image.height/2;this.faceMaps[id]=this.faceTexture(image,i%2*w,Math.floor(i/2)*h,w,h)}}));
  if(root.RoyaleAssets.gangsters)tasks.push(this.loadImage(root.RoyaleAssets.gangsters).then(image=>{const w=image.width/4;for(let n=0;n<4;n++)this.faceMaps['gangster-'+n]=this.faceTexture(image,n*w+w*.42,image.height*.04,w*.18,image.height*.12)}));
  return Promise.all(tasks);
 }
 loadReferenceFaces(){this.referenceSources={};return Promise.all(Object.entries(root.RoyaleNewSkins.references).map(([id,src])=>this.loadImage(src).then(image=>{
  this.referenceSources[id]=image;
  const rects={kanye:[445/1024,72/1468,140/1024,217/1468],spain:[.355,.075,.29,.30],portugal:[.394,.074,.215,.36],barcelona:[.432,.031,.173,.40],vader:[.408,.083,.237,.108],luke:[.451,.124,.110,.080],chewbacca:[1550/3840,575/4800,520/3840,670/4800],han:[106/319,9/626,65/319,95/626]},r=rects[id];
  this.faceMaps[id]=this.faceTexture(image,r[0]*image.width,r[1]*image.height,r[2]*image.width,r[3]*image.height);
  if(id==='han')this.hanPortraitSource={width:image.width*r[2],height:image.height*r[3]};
 })))}
 loadNewPortraitAtlases(){
  this.portraitSources={};
  return Promise.all((root.RoyaleNewSkins.portraitAtlases||[]).map(atlas=>this.loadImage(atlas.source).then(image=>{
   const cells=atlas.ids.length===1?1:2,w=image.width/cells,h=image.height/cells;
   atlas.ids.forEach((id,i)=>{
    const old=this.faceMaps[id];this.faceMaps[id]=this.faceTexture(image,i%cells*w,Math.floor(i/cells)*h,w,h);
    if(old)this.gl.deleteTexture(old);
    this.portraitSources[id]={width:w,height:h};
   });
  })))
 }
 loadClothTextures(){return this.loadImage(root.RoyaleAssets.gear).then(image=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,image.width/2,image.height/2,0,0,512,512);const data=g.getImageData(0,0,512,512);
  for(let i=0;i<data.data.length;i+=4){const gray=data.data[i]*.2126+data.data[i+1]*.7152+data.data[i+2]*.0722,v=Math.min(235,90+gray*.72);data.data[i]=data.data[i+1]=data.data[i+2]=v}g.putImageData(data,0,0);this.cottonSource=canvas;this.cotton=this.texture(canvas);
 })}

 loadWardrobe(){this.wardrobeMaps={};return Promise.all(Object.entries(root.RoyaleWardrobe).filter(([id])=>id!=='hairMaterials').map(([id,source])=>this.loadImage(source).then(image=>{
  if(!this.wardrobeImages)this.wardrobeImages={};this.wardrobeImages[id]=image;this.wardrobeMaps[id]=this.texture(this.wardrobeGutters(image),2048);

 }))).then(()=>this.loadAtlas(root.RoyaleWardrobe.hairMaterials).then(tiles=>{[this.afroTexture,this.buzzTexture,this.braidTexture,this.capCloth]=tiles}))}
 wardrobeGutters(image){
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);const data=g.getImageData(0,0,canvas.width,canvas.height),p=data.data,w=canvas.width,h=canvas.height,count=w*h,mask=new Uint8Array(count),queue=new Uint32Array(count),owner=new Uint32Array(count),original=new Uint8ClampedArray(p),background=[p[0],p[1],p[2]];
  const isBackdrop=i=>Math.abs(p[i*4]-background[0])<27&&Math.abs(p[i*4+1]-background[1])<27&&Math.abs(p[i*4+2]-background[2])<27;
  let read=0,write=0;const seed=i=>{if(!mask[i]&&isBackdrop(i)){mask[i]=1;queue[write++]=i}};
  for(let x=0;x<w;x++){seed(x);seed((h-1)*w+x)}for(let y=1;y<h-1;y++){seed(y*w);seed(y*w+w-1)}
  while(read<write){const i=queue[read++],x=i%w;if(x>0)seed(i-1);if(x<w-1)seed(i+1);if(i>=w)seed(i-w);if(i<count-w)seed(i+w)}
  read=write=0;
  for(let i=0;i<count;i++)if(!mask[i]){const x=i%w;if((x>0&&mask[i-1])||(x<w-1&&mask[i+1])||(i>=w&&mask[i-w])||(i<count-w&&mask[i+w])){owner[i]=i;queue[write++]=i}}
  const pad=(i,source)=>{if(mask[i]!==1)return;mask[i]=2;const edge=owner[source];owner[i]=edge;const ex=edge%w,ey=Math.floor(edge/w),ix=i%w,iy=Math.floor(i/w),mx=Math.max(0,Math.min(w-1,ex*2-ix)),my=Math.max(0,Math.min(h-1,ey*2-iy)),reflected=my*w+mx,sample=mask[reflected]===0?reflected:edge;for(let k=0;k<4;k++)p[i*4+k]=original[sample*4+k];queue[write++]=i};
  while(read<write){const i=queue[read++],x=i%w;if(x>0)pad(i-1,i);if(x<w-1)pad(i+1,i);if(i>=w)pad(i-w,i);if(i<count-w)pad(i+w,i)}
  g.putImageData(data,0,0);this.wardrobeGutterPixels=(this.wardrobeGutterPixels||0)+mask.reduce((n,v)=>n+(v===2),0);return canvas;
 }

 loadHeadViews(){this.headViewMaps={};this.headViewSources={};this.headViewImages={};return Promise.all(Object.entries(root.RoyaleHeadViews).map(([id,source])=>this.loadImage(source).then(image=>{this.headViewImages[id]=image;this.headViewMaps[id]=this.texture(id==='kanye'?this.wardrobeGutters(image):image,2048);this.headViewSources[id]={width:image.width,height:image.height,views:4}})))}

 // Source coordinates are measured from the top of each portrait. Map anatomical
 // landmarks separately so a high fringe never moves the eyes or mouth.
 portraitUV(id,p,uv){
  // centre X, full source width in model space, chin, lips, nostrils, pupils, brow, hairline
  const frames={
   spain:     [.509,.205,.986,.747,.611,.400,.303,.023],
   portugal:  [.499,.190,.973,.756,.614,.399,.314,.065],
   barcelona: [.515,.195,.985,.758,.610,.396,.306,.045],
   luke:      [.499,.177,.990,.794,.641,.414,.340,.065],
   han:       [.499,.187,.989,.815,.715,.548,.485,.248],
   chewbacca: [.503,.276,.946,.762,.650,.552,.457,.164]
  },frame=frames[id];if(!frame)return uv;
  const [cx,width,...levels]=frame,fur=id==='chewbacca',ys=fur?[1.519,1.578,1.612,1.653,1.674,1.754]:[1.519,1.571,1.594,1.638,1.656,1.710];
  for(let i=0;i<p.length/3;i++){
   const x=p[3*i],y=p[3*i+1];let row=1;while(row<ys.length-1&&y>ys[row])row++;
   const f=(y-ys[row-1])/(ys[row]-ys[row-1]),v=levels[row-1]+f*(levels[row]-levels[row-1]);
   const u=x/width,tilt=fur?-.14:id==='han'?-.046:0;
   uv[2*i]=cx+u+(fur?(1.65-y)*.16:0);uv[2*i+1]=1-(v+tilt*u);
  }
  return uv;
 }
 makePortraitMeshes(){this.portraitMeshes={};const indices=binaryArray(root.RoyalePortraits.indices,Uint16Array);
  for(const [id,data]of Object.entries(root.RoyalePortraits.heads)){const p=binaryArray(data.p),mesh=this.mesh({p,n:binaryArray(data.n),uv:this.portraitUV(id,p,binaryArray(data.uv))}),buffer=this.gl.createBuffer();this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER,buffer);this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER,indices,this.gl.STATIC_DRAW);this.portraitMeshes[id]={...mesh,indexBuffer:buffer,count:indices.length}}
 }
 portraitHead(a,at,yaw,look){
  const gl=this.gl;gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.wardrobeMaps[look.id]||this.referenceWardrobe(look));gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.headViewMaps[look.id]||(look.id==='chewbacca'&&this.referenceFurMap)||this.white);gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(this.loc.uPortugalHair,look.id==='portugal'?1:0);
  gl.uniform1f(this.loc.uHasHeadViews,this.headViewMaps[look.id]?1:0);gl.uniform1f(this.loc.uLegacyPortrait,look.id==='kanye'?5:look.id==='chewbacca'?3:look.id==='han'?4:this.portraitSources?.[look.id]?2:look.multiViewFace&&this.headViewMaps[look.id]?0:1);
  this.draw(this.portraitMeshes[look.id],pose(...at(0,0,0),1,1,1,yaw),look.skin,this.faceMaps[look.id]||this.white,5,look.id==='vader'?.65:.10);
  if(look.id==='dre')this.portraitCap(at,yaw);if(look.id==='eminem')this.portraitBuzz(at,yaw);
  if(look.id==='weeknd')this.weekndCurls(at,yaw);
  if(look.glasses)this.portraitGlasses(at,yaw,look);
  if(look.multiViewFace)this.referenceHair(at,yaw,look);
 }
 portraitCap(at,yaw){
  if(!this.portraitCapMesh){
   // Radial measurements in mm, every 15° from forehead to nape about z=54 mm.
   // The lower edge follows the tilt of the head, just above the ears.
   const radii=[102,102,100,92,85,82,84,89,92,96,99,101,103];
   const crown=(a,t,lift=0)=>{
    const f=Math.acos(Math.max(-1,Math.min(1,Math.cos(a))))*12/Math.PI,i=Math.min(11,Math.floor(f)),s=f-i;
    const p=radii[i],q=radii[i+1],m=(q-radii[Math.max(0,i-1)])*.5,n=(radii[Math.min(12,i+2)]-p)*.5;
    const radius=p+s*(m+s*(3*(q-p)-2*m-n+s*(2*(p-q)+m+n)));
    const edge=1686+10*Math.cos(a),r=(radius*Math.pow(Math.max(0,Math.cos(t)),.94)+lift)*.001;
    return [r*Math.sin(a),.001*(edge+(1759-edge)*Math.sin(t)+lift*Math.sin(t)),.054+r*Math.cos(a)];
   };
   // Sample each fabric surface once, with smooth normals shared across its cells.
   const patch=(mesh,cols,rows,point,repeat=[1,1],sign=1)=>{
    const grid=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     const u=i/cols,v=j/rows,h=.0001,diff=(a,b)=>a.map((x,k)=>x-b[k]);
     const du=diff(point(u+h,Math.min(.9999,v)),point(u-h,Math.min(.9999,v)));
     const dv=diff(point(u,Math.min(1,v+h)),point(u,Math.max(0,v-h)));
     grid.push([point(u,v),normalize(cross(du,dv)).map(x=>x*sign),[u*repeat[0],v*repeat[1]]]);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const k=j*(cols+1)+i,l=k+cols+1;
     for(const index of [k,k+1,l+1,k,l+1,l]){
      const [p,n,uv]=grid[index];mesh.p.push(...p);mesh.n.push(...n);mesh.uv.push(...uv);
     }
    }
   };
   const cloth=meshData(),peak=meshData(),trim=meshData(),logo=meshData(),tau=2*Math.PI;
   patch(cloth,96,24,(u,v)=>crown(u*tau,v*Math.PI/2),[5,1.3]);
   patch(cloth,96,1,(u,v)=>crown(u*tau,0,-8*v),[5,.08]);
   for(let i=0;i<6;i++)patch(trim,2,24,(u,v)=>crown((i+.5)*tau/6+(u-.5)*.014,v*1.55,.38));
   patch(trim,96,1,(u,v)=>crown(u*tau,.048+v*.013,.3));
   // Cambered bill with a closed 2.4 mm edge and a curved seat under the crown.
   const bill=(u,v,depth=0)=>{
    const a=(u-.5)*Math.PI,x=Math.sin(a),c=Math.max(0,Math.cos(a));
    return [x*(.075+.005*v),1.701-.006*x*x-.012*v*c-.002*v*x*x-depth,.088+(.063+.066*v)*c];
   };
   patch(peak,64,8,(u,v)=>bill(u,v),[1.6,.8],-1);
   patch(peak,64,8,(u,v)=>bill(u,v,.0024),[1.6,.8]);
   patch(peak,64,1,(u,v)=>bill(u,1,.0024*v),[1.6,.03],-1);
   for(const side of [0,1])patch(peak,2,1,(u,v)=>bill(side,u,.0024*v));
   for(const row of [.84,.91])patch(trim,64,1,(u,v)=>bill(u,row+.012*v,-.00022),[1,1],-1);
   patch(logo,24,12,(u,v)=>crown((u-.5)*.47,.205+.435*v,.48));
   const badge=document.createElement('canvas');badge.width=badge.height=256;
   const ink=badge.getContext('2d');ink.fillStyle='#eeeae2';ink.font='bold 147px Georgia';ink.textAlign='center';ink.fillText('NY',128,180,227);
   this.dreBadge=this.texture(badge,256);
   this.portraitCapMesh=this.mesh(cloth);this.portraitBrim=this.mesh(peak);
   this.dreSeams=this.mesh(trim);this.dreLogo=this.mesh(logo);
  }
  const model=pose(...at(0,0,0),1,1,1,yaw);
  this.draw(this.portraitCapMesh,model,[1.13,1.13,1.13,1],this.capCloth,1,.045);
  this.draw(this.portraitBrim,model,[.98,.98,.98,1],this.capCloth,1,.035);
  this.draw(this.dreSeams,model,[.155,.16,.17,1],this.white,1,.025);
  this.draw(this.dreLogo,model,[1,1,1,1],this.dreBadge,1,.055);
 }
 weekndCurls(at,yaw){
  if(!this.kendrickPhoto)return;
  if(!this.weekndHair){
   const {cap,batches,tips}=root.RoyaleKendrick.haircut('weeknd');
   // Portraits already follow the head transform, so omit skeleton attributes.
   const meshes=[cap,...batches].map(surface=>{surface.upload(this,true);return surface.mesh});
   this.weekndHair={meshes,texture:this.kendrick?.face||this.texture(this.kendrickPhoto,2048)};
   this.portraitHairStats={strands:tips.length,triangles:meshes.reduce((sum,m)=>sum+m.count/3,0)};
  }
  const model=pose(...at(0,0,0),1,1,1,yaw);
  for(const [i,mesh] of this.weekndHair.meshes.entries())this.draw(mesh,model,[1,1,1,1],this.weekndHair.texture,i===0?22.25:22,.07);
 }

 portraitBuzz(at,yaw){
  if(!this.portraitBuzzMesh){const asset=root.RoyalePortraits,data=asset.heads.eminem,p=binaryArray(data.p),n=binaryArray(data.n),indices=binaryArray(asset.indices,Uint16Array),o=meshData();
   const hairline=(x,z)=>{const back=Math.max(0,Math.min(1,(.105-z)/.105));return 1.704-back*.095-Math.min(.022,Math.abs(x)*.20)};
   for(let i=0;i<indices.length;i+=3){const ids=[indices[i],indices[i+1],indices[i+2]];if(ids.every(j=>p[j*3+1]>hairline(p[j*3],p[j*3+2]))){for(const j of ids){const k=j*3;o.p.push(p[k]+n[k]*.0009,p[k+1]+n[k+1]*.0009,p[k+2]+n[k+2]*.0009);o.n.push(n[k],n[k+1],n[k+2]);o.uv.push(p[k]*15,p[k+2]*15)}}}
   this.portraitBuzzMesh=this.mesh(o);
  }
  this.draw(this.portraitBuzzMesh,pose(...at(0,0,0),1,1,1,yaw),[1.16,1.16,1.14,1],this.buzzTexture,1,.04);
 }

 weekndGlasses(at,yaw){
  if(!this.weekndFrames){
   // Measurements in portrait-local mm, relative to the eye line. The brow
   // projects to z=157 at the bridge, the cheeks to z=135 near x=50.
   const rim=meshData(),lens=meshData(),pins=meshData();
   const point=(x,y,z)=>[x*.001,1.637+y*.001,z*.001];
   const depth=(x,y)=>165-.0049*x*x+.12*y-.004*y*y-.003*(x-34)**2;
   const outline=[[5,9],[7,15],[16,19],[32,21],[49,21],[60,19],[65,14],[65,3],
    [63,-10],[58,-17],[47,-20],[32,-21],[21,-19],[14,-14],[9,-4]];
   const edge=[];
   for(let i=0;i<outline.length;i++){
    const knot=j=>outline[(i+j+outline.length)%outline.length];
    for(let k=0;k<5;k++){
     const t=k/5;
     edge.push(knot(0).map((b,j)=>{
      const a=knot(-1)[j],c=knot(1)[j],d=knot(2)[j];
      return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
     }));
    }
   }
   // Join successive bevelled cross sections, with reversed winding on the left.
   function strip(out,A,B,side){
    for(let i=0;i<A.length;i++){
     const j=(i+1)%A.length;
     if(side>0)quad(out,A[i],B[i],B[j],A[j]);
     else quad(out,A[j],B[j],B[i],A[i]);
    }
   }
   const bevel=[[-.65,1],[.65,1],[1,.65],[1,-.65],[.65,-1],[-.65,-1],[-1,-.65],[-1,.65]];
   for(const s of [-1,1]){
    const rings=edge.map(([x,y],i)=>{
     const prev=edge[(i+edge.length-1)%edge.length],next=edge[(i+1)%edge.length];
     const [nx,ny]=normalize([prev[1]-next[1],next[0]-prev[0]]);
     const width=1.25+.58*Math.max(0,y/21);
     return bevel.map(([u,v])=>{
      const X=x+nx*u*width,Y=y+ny*u*width;
      return point(s*X,Y,depth(X,Y)+v*1.95);
     });
    });
    rings.forEach((r,i)=>strip(rim,r,rings[(i+1)%rings.length],s));
    const vertex=(i,t)=>{
     const [a,b]=edge[i%edge.length],x=35+(a-35)*t,y=b*t;
     lens.p.push(...point(s*x,y,depth(x,y)));
     lens.n.push(...normalize([s*(.0098*x+.006*(x-34)),.008*y-.12,1]));
     lens.uv.push((x-35)/62+.5,y/44+.5);
    };
    for(let i=0;i<edge.length;i++)for(let j=0;j<7;j++){
     const a=j/7,b=(j+1)/7;
     vertex(i,a);vertex(i,b);vertex(i+1,b);
     if(j){vertex(i,a);vertex(i+1,b);vertex(i+1,a)}
    }
    // Taper the acetate behind the hinge and curl it over the ear.
    const arm=[[64,10,146,4.2],[67,10,143,4],[68,10,137,3.8],[69,10,124,3.4],
     [70,10,107,3],[72,10,87,2.7],[76,10,69,2.5],[79,10,56,2.4],
     [80,9,47,2.5],[80,6,40,2.6],[79,0,33,2.6],[78,-10,27,2],[77,-12,26,.4]];
    let last;
    for(const [x,y,z,h] of arm){
     const ring=bevel.map(([u,v])=>point(s*(x+1.6*u),y+h*v,z));
     if(last)strip(rim,last,ring,-s);
     last=ring;
    }
    for(const y of [8.6,11.4]){
     const pin=(z,r)=>bevel.map(([u,v])=>point(s*(63.4+u*r),y+v*r,z));
     strip(pins,pin(146,1),pin(149,.7),s);
     const cap=pin(149,.7);
     for(let i=1;i<7;i++)triangle(pins,cap[0],cap[i],cap[i+1]);
    }
   }
   let previous;
   for(let i=-10;i<=10;i++){
    const x=i*.75,t=(i/10)**2;
    const ring=bevel.map(([u,v])=>point(x,12-2*t+u*(2.5+1.2*t),161+v*4.5));
    if(previous)strip(rim,previous,ring,1);
    previous=ring;
   }
   this.weekndFrames={rim:this.mesh(rim),lens:this.mesh(lens),pins:this.mesh(pins)};
  }
  const model=pose(...at(0,0,0),1,1,1,yaw),{rim,lens,pins}=this.weekndFrames;
  this.draw(rim,model,[.044,.034,.031,1],this.white,8,.49);
  this.draw(pins,model,[.72,.60,.42,1],this.white,0,.68);
  this.draw(lens,model,[.15,.058,.027,.58],this.white,6.25,.78);
 }

 portraitGlasses(at,yaw,look){
  if(look.id==='weeknd')return this.weekndGlasses(at,yaw);
  const square=look.glasses==='square',key=square?'acetate':'metal';if(!this.realGlasses)this.realGlasses={};
  if(!this.realGlasses[key]){
   const rim=meshData(),lens=meshData(),N=64,R=8,w=square?.031:.0275,h=square?.0235:.0215,thickness=square?.0030:.0015;
   const boundary=t=>{t-=Math.floor(t);if(!square)return[Math.cos(t*Math.PI*2)*w,Math.sin(t*Math.PI*2)*h];const q=Math.min(3,Math.floor(t*4)),angle=(q+(t*4-q))*Math.PI/2,signs=[[1,1],[-1,1],[-1,-1],[1,-1]][q],r=.0075;return[signs[0]*(w-r)+Math.cos(angle)*r,signs[1]*(h-r)+Math.sin(angle)*r]};
   const surface=(cx,x,y,depth=0)=>[cx+x,1.641+y,.187-Math.pow((cx+x)/.078,2)*.010-(x*x/(w*w)+y*y/(h*h))*.0018+depth];
   for(const side of [-1,1]){const cx=side*.033;
    for(let i=0;i<N;i++){const a=boundary(i/N),b=boundary((i+1)/N),inside=p=>[p[0]*(1-thickness/w),p[1]*(1-thickness/h)],aa=inside(a),bb=inside(b);
     quad(rim,surface(cx,...a,.002),surface(cx,...b,.002),surface(cx,...bb,.002),surface(cx,...aa,.002));
     quad(rim,surface(cx,...b,-.002),surface(cx,...a,-.002),surface(cx,...aa,-.002),surface(cx,...bb,-.002));
     quad(rim,surface(cx,...a,-.002),surface(cx,...b,-.002),surface(cx,...b,.002),surface(cx,...a,.002));
     quad(rim,surface(cx,...bb,-.002),surface(cx,...aa,-.002),surface(cx,...aa,.002),surface(cx,...bb,.002));
    }
    const vertex=(t,r)=>{const a=boundary(t),x=a[0]*r*(1-thickness/w),y=a[1]*r*(1-thickness/h),p=surface(cx,x,y,.0005+(1-r*r)*.002);lens.p.push(...p);lens.n.push(...normalize([3.287*(cx+x)+.0076*x/(w*w),.0076*y/(h*h),1]));lens.uv.push(x/w*.5+.5,y/h*.5+.5)};
    for(let r=0;r<R;r++)for(let n=0;n<N;n++){vertex(n/N,r/R);vertex((n+1)/N,r/R);vertex((n+1)/N,(r+1)/R);vertex(n/N,r/R);vertex((n+1)/N,(r+1)/R);vertex(n/N,(r+1)/R)}
   }
   this.realGlasses[key]={rim:this.mesh(rim),lens:this.mesh(lens)};
  }
  const meshes=this.realGlasses[key],model=pose(...at(0,0,0),1,1,1,yaw),metal=square?[.035,.029,.025,1]:[.64,.52,.30,1];
  this.draw(meshes.rim,model,metal,this.white,0,square?.38:.70);
  // Curved bridge and temples meet the ears; lenses sit ahead of the eyes.
  for(const side of [-1,1]){const points=[[side*.063,1.644,.179],[side*.071,1.647,.142],[side*.079,1.646,.066],[side*.082,1.633,.042]];for(let i=1;i<points.length;i++)this.limb(at(...points[i-1]),at(...points[i]),square?.0017:.0012,metal)}
  const bridge=[[-.008,1.644,.188],[-.003,1.648,.191],[.003,1.648,.191],[.008,1.644,.188]];for(let i=1;i<bridge.length;i++)this.limb(at(...bridge[i-1]),at(...bridge[i]),square?.0019:.0012,metal);
  this.draw(meshes.lens,model,square?[.085,.040,.016,.79]:[.018,.027,.027,.87],this.white,6,.86);
 }

 // Cached geometry for the seven additional reference skins.
 referenceFurTile(){
  if(this.referenceFurCanvas)return this.referenceFurCanvas;
  const image=this.referenceSources?.chewbacca;if(!image)return null;
  // Interior patches of long golden and charcoal fur from the supplied image.
  const tile=(x,y,w,h)=>{
   const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
   for(const sx of [-1,1])for(const sy of [-1,1]){
    g.setTransform(sx,0,0,sy,256,256);
    g.drawImage(image,image.width*x/3840,image.height*y/4800,image.width*w/3840,image.height*h/4800,0,0,256,256);
   }
   return c;
  };
  this.referenceFurCanvas=tile(1780,2250,340,465);this.darkFurCanvas=tile(1730,3350,455,485);
  this.referenceFurMap=this.texture(this.referenceFurCanvas,512);return this.referenceFurCanvas;
 }
 hanWardrobe(){
  if(!this.cottonSource||!this.wardrobeImages?.eminem)return this.white;
  const canvas=document.createElement('canvas'),source=this.wardrobeImages.eminem;
  canvas.width=2048;canvas.height=1621;
  const g=canvas.getContext('2d'),scale=800;
  // All drafting distances below are in metres in the body's bind pose.
  const cloth=(color,opacity)=>{
   const c=document.createElement('canvas');c.width=c.height=160;
   const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,160,160);
   ctx.globalCompositeOperation='multiply';ctx.globalAlpha=opacity;ctx.drawImage(this.cottonSource,0,0,160,160);
   const p=g.createPattern(c,'repeat');p.setTransform(new DOMMatrix().scale(1/scale));return p;
  };
  const linen=cloth('#fff1cf',.35),navy=cloth('#384867',.66),boot=cloth('#2d2b2a',.6),vest=cloth('#252527',.5);
  const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const shape=(points,color,width=0)=>{
   g.beginPath();for(const [i,p]of points.entries())i?g.lineTo(...p):g.moveTo(...p);
   if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}else{g.closePath();g.fillStyle=color;g.fill()}
  };
  const seam=(pts,light,dark)=>{
   shape(pts,dark,.005);shape(pts.map(([x,y])=>[x,y+.0017]),light,.0016);
   g.setLineDash([.0025,.002]);shape(pts.map(([x,y])=>[x,y-.0038]),light,.00085);g.setLineDash([]);
  };
  const gradient=(x,y,dx,dy,colors)=>{
   const p=g.createLinearGradient(x,y,x+dx,y+dy);
   colors.forEach((c,i)=>p.addColorStop(i/(colors.length-1),c));return p;
  };
  const fold=(x,y,w,h,angle,light,dark)=>{
   g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h);
   const shade=g.createRadialGradient(0,0,0,0,0,1);shade.addColorStop(0,dark);shade.addColorStop(1,'#00000000');
   rect(-1,-1,2,2,shade);g.translate(0,.64);g.scale(.86,.64);
   const highlight=g.createRadialGradient(0,0,0,0,0,1);highlight.addColorStop(0,light);highlight.addColorStop(1,'#ffffff00');
   rect(-1,-1,2,2,highlight);g.restore();
  };
  const edge=(pts)=>seam(pts,'#84807a','#0b0a0a');
  const pocket=(x,y,w,h,flap)=>{
   g.save();g.translate(x,y);
   rect(-.003,-.006,w+.008,h+.006,'#0706089c');
   rect(0,0,w,h,gradient(0,0,w,0,['#171718','#48474a','#363638','#292829','#181719']));
   fold(w*.54,h*.43,w*.46,.014,.47,'#ffffff24','#0b080677');
   edge([[.002,h],[.002,.008],[.009,.003],[w-.009,.003],[w-.002,.008],[w-.002,h]]);
   if(flap){
    rect(-.002,h-.031,w+.004,.031,'#09080b');
    rect(-.002,h-.025,w+.004,.028,gradient(0,h-.025,0,.028,['#252526','#565454','#333234']));
    edge([[0,h-.019],[w*.48,h-.023],[w,h-.019]]);
    for(const [dy,r,c] of [[0,.005,'#131111'],[.001,.0035,'#86827a'],[.002,.0016,'#cfbda3']]){
     g.fillStyle=c;g.beginPath();g.arc(w*.50,h-.012+dy,r,0,Math.PI*2);g.fill();
    }
   }else edge([[0,h-.001],[w,h-.001]]);
   g.restore();
  };
  g.lineJoin='round';g.lineCap='round';
  for(const rear of [false,true]){
   g.setTransform(scale,0,0,-scale,rear?1536:512,canvas.height-.1*scale);
   rect(-.64,-.10,1.28,2.027,navy);
   // The vest panels are cut from uninterrupted leather, away from the
   // source jacket's sleeves, lapels, zip and chest pockets.
   rect(-.235,1.012,.47,.512,vest);
   g.save();g.scale(1,-1);g.globalAlpha=.79;
   g.drawImage(source,.687*source.width,.255*source.height,.126*source.width,.216*source.height,-.218,-1.50,.436,.49);
   g.restore();
   if(rear){
    edge([[-.21,1.383],[-.137,1.411],[-.08,1.418],[0,1.42],[.08,1.418],[.137,1.411],[.21,1.383]]);
    edge([[0,1.413],[0,1.027]]);
    pocket(-.107,1.054,.214,.123,true);
   }else{
    shape([[-.082,1.514],[-.057,1.392],[-.054,1.245],[-.076,1.025],[-.09,1.002],[.09,1.002],[.067,1.031],[.043,1.266],[.054,1.422],[.082,1.514]],linen);
    for(let i=0;i<6;i++)fold(.03*Math.sin(i*3),1.042+.031*i,.059,.009+.003*(i%3),.45*Math.cos(i*1.32),'#fffdf344','#653f2838');
    shape([[-.065,1.52],[-.040,1.397],[-.009,1.318],[.027,1.389],[.063,1.52]],'#b98663');
    const opening=[[-.064,1.502],[-.05,1.408],[-.009,1.311],[.04,1.401],[.06,1.50]];
    seam(opening,'#fff5da','#997957');
    seam([[-.009,1.314],[.001,1.245],[.004,1.197]],'#fff9e6','#ad926f');
    for(const y of [1.272,1.225]){rect(-.001,y,.006,.007,'#ad9577');rect(-.001,y+.002,.005,.005,'#fff6dc')}
   }
   for(const side of [-1,1]){
    g.save();g.scale(side,1);
    // Sleeve islands use the distance from the wrist along each arm. The
    // cuffs stay square to the forearm in both the menu and the aiming pose.
    rect(.265,.74,.36,.91,linen);
    for(let i=0;i<14;i++){
     const y=.97+i*.033;
     fold(.42+Math.sin(i*2.7)*.038,y+.011*Math.sin(i),.058+.019*Math.sin(i),.009+.004*(i%3),Math.sin(i*1.7)*.56,'#fff7dd74','#77533545');
    }
    seam([[.28,.985],[.425,.987],[.58,.985]],'#fffae7','#a28d6b');
    seam([[.28,.951],[.56,.951]],'#f8eaca','#987251');
    if(!rear){
     const x=side<0?.057:.046;
     edge([[.080,1.502],[x,1.391],[x-.001,1.255],[x+.017,1.04],[x+.031,1.016],[.175,1.021]]);
     pocket(.071,1.073,.093,.109,true);
     if(side>0)pocket(.065,1.267,.085,.081,true);
     else{pocket(.075,1.278,.070,.062,false);edge([[.106,1.28],[.106,1.339]])}
    }else{
     edge([[.123,1.41],[.140,1.255],[.128,1.15],[.139,1.03]]);
     edge([[.082,1.482],[.13,1.451],[.178,1.44]]);
    }
    // Denim folds concentrate around the hips and knee. The boot shafts
    // cover the complete leg cross-section, including the heel and toe.
    for(const [y,a] of [[.865,.48],[.826,.22],[.79,-.56],[.655,-.94],[.531,.33],[.498,-.26],[.478,.12]])
     fold(.127+.03*Math.sin(y*82),y+.009*Math.cos(y*192+side),.093,.015,a*side,'#8997b946','#080c1d83');
    if(rear){edge([[.022,.855],[.041,.802],[.119,.793],[.151,.853]]);edge([[.026,.86],[.151,.862]])}
    rect(0,-.08,.295,.539,boot);
    rect(.068,.045,.21,.401,gradient(.098,0,.17,0,['#06070785','#d9ebf223','#00000030','#e9cea311','#080604a3']));
    for(const y of [.104,.122,.151,.177,.307])fold(.18,y,.08,.012,Math.cos(y*61)*.26,'#dcd0b342','#000000ab');
    rect(0,.431,.295,.028,'#302e2c');edge([[.066,.457],[.288,.457]]);edge([[.066,.434],[.283,.434]]);
    rect(0,0,.29,.037,'#141413');edge([[.08,.039],[.268,.039]]);
    if(rear)edge([[.197,.057],[.187,.214],[.162,.43]]);
    g.restore();
   }
   rect(-.225,.967,.45,.048,linen);
   edge([[-.19,1.024],[-.105,1.019],[0,rear?1.019:1.003],[.10,1.02],[.19,1.024]]);
   rect(-.225,.936,.45,.038,gradient(0,.936,0,.038,['#110d0b','#483529','#241914','#5f4939']));
   for(let i=-2;i<=2;i++)if(i!==0){rect(i*.074-.008,.933,.016,.047,navy);rect(i*.074-.007,.937,.002,.037,'#7c8294')}
   if(!rear){rect(-.031,.936,.062,.037,'#98897a');rect(-.026,.941,.052,.027,'#3e2f26');rect(-.005,.952,.036,.005,'#b3a896')}
   rect(-.18,1.50,.36,.105,'#b88662');
  }
  const texture=this.texture(canvas,2048);this.referenceWardrobeMaps.han=texture;return texture;
 }

 // Reuse the body's geometry, index buffer and joint weights. Only the two
 // texture attributes change: arm influence and length measured from the cuff.
 hanBody(){
  if(this.hanBodyMesh)return this.hanBodyMesh;
  const asset=root.RoyaleHuman,base=this.humanWholeMeshes.leather;
  const p=binaryArray(asset.variants.leather.p),j=binaryArray(asset.joints),w=binaryArray(asset.weights);
  const uv=new Float32Array(p.length/3*2);
  for(let i=0;i<p.length/3;i++){
   for(let k=i*4;k<i*4+4;k++)if([1,2,3,7,8,9].includes(j[k]))uv[2*i]+=w[k];
   const x=Math.abs(p[3*i]),y=p[3*i+1],z=p[3*i+2];
   const forearm=(.488-x)*.506+(y-1.082)*.482+(.207-z)*.715;
   const upper=.262+(.355-x)*.657+(y-1.208)*.754;
   const blend=Math.max(0,Math.min(1,(forearm-.19)/.14));
   uv[2*i+1]=forearm+(upper-forearm)*blend;
  }
  const gl=this.gl,buffers=base.buffers.slice();buffers[2]=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[2]);gl.bufferData(gl.ARRAY_BUFFER,uv,gl.STATIC_DRAW);
  return this.hanBodyMesh={...base,buffers};
 }

 referenceWardrobe(look){
  if(!this.referenceWardrobeMaps)this.referenceWardrobeMaps={};if(this.referenceWardrobeMaps[look.id])return this.referenceWardrobeMaps[look.id];
  const image=this.referenceSources?.[look.id];if(!image)return this.white;if(look.id==='han')return this.hanWardrobe();
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1216;const g=canvas.getContext('2d'),fur=look.id==='chewbacca',han=look.id==='han',base=fur?'#58402a':han?'#162131':'#171a1e',skin='rgb('+look.skin.slice(0,3).map(v=>Math.round(v*255)).join(',')+')';g.fillStyle=base;g.fillRect(0,0,1536,1216);
  const rects={vader:[.343,.206,.36,.25],luke:[.401,.231,.244,.24],chewbacca:[.407,.28,.218,.32],han:[.357,.194,.25,.225]};
  for(let panel=0;panel<2;panel++){
   const cx=panel?1152:384,xy=(x,y)=>[cx+x*600,(1.9266667-y)*600],rect=(x,y,w,h,color)=>{g.fillStyle=color;const p=xy(x,y+h);g.fillRect(p[0],p[1],w*600,h*600)},path=(pts,width,color)=>{g.beginPath();pts.forEach((p,i)=>{const [x,y]=xy(...p);i?g.lineTo(x,y):g.moveTo(x,y)});g.lineWidth=width*600;g.strokeStyle=color;g.lineCap='round';g.lineJoin='round';g.stroke()};
   if(fur){
    g.save();g.beginPath();g.rect(panel*768,0,768,1216);g.clip();const tile=this.referenceFurTile();
    if(tile){
     g.fillStyle=g.createPattern(this.darkFurCanvas,'repeat');g.fillRect(panel*768,0,768,1216);
     const layer=document.createElement('canvas');layer.width=768;layer.height=1216;
     const coat=layer.getContext('2d');coat.fillStyle=coat.createPattern(tile,'repeat');coat.fillRect(0,0,768,1216);
     coat.globalCompositeOperation='destination-in';const tone=coat.createLinearGradient(0,0,0,1216);
     for(const [offset,alpha] of [[0,1],[.21,.9],[.285,.12],[.36,.1],[.49,.95],[.56,.84],[.65,.12],[.80,.05],[.91,.91],[1,.86]])tone.addColorStop(offset,'rgba(0,0,0,'+alpha+')');
     coat.fillStyle=tone;coat.fillRect(0,0,768,1216);g.drawImage(layer,panel*768,0);
    }
    g.restore();
   }else{
    rect(-.10,1.43,.20,.14,skin);
    for(const side of [-1,1]){
     path([[side*.18,1.40],[side*.355,1.21],[side*.488,1.08]],.15,han?'#c9bca1':'#202329');
     path([[side*.49,1.08],[side*.56,.985]],.11,(look.id==='vader'||(look.id==='luke'&&side===-1))?'#14171b':skin);
     path([[side*.13,.94],[side*.152,.51],[side*.196,.15]],.16,han?'#1e2b3f':'#161a20');
     path([[side*.196,.46],[side*.196,.07]],.145,'#16191b');
    }
    rect(-.205,.95,.41,.50,han?'#c3b699':'#1a1e23');
    if(han){rect(-.22,1.00,.15,.43,'#151c1e');rect(.07,1.00,.15,.43,'#151c1e');rect(-.23,.955,.46,.040,'#65503a');for(const side of [-1,1])path([[side*.20,.90],[side*.19,.48]],.009,'#8b342c')}
    else{rect(-.21,.95,.42,.035,'#28292b')}
    rect(-.035,.945,.07,.045,'#777a79');
   }
   if(panel===0&&image&&rects[look.id]&&!fur){const r=rects[look.id],p=xy(-.20,1.46);g.drawImage(image,image.width*r[0],image.height*r[1],image.width*r[2],image.height*r[3],p[0],p[1],.40*600,.51*600);if(look.id==='vader'){rect(-.19,1.04,.38,.28,'#15191d');rect(-.21,.95,.42,.065,'#1b1e22')}}
   // Fine weave and seams remain consistent on the unseen side of the costume.
   if(!fur){g.save();g.beginPath();g.rect(panel*768,0,768,1216);g.clip();for(let i=0;i<10000;i++){const x=panel*768+(i*19.37)%768,y=(i*41.11)%1216;g.fillStyle=i%2?'#ffffff05':'#00000006';g.fillRect(x,y,1,2)}g.restore()}
  }
  const texture=this.texture(canvas,2048);this.referenceWardrobeMaps[look.id]=texture;return texture;
 }

 referenceHair(at,yaw,look){
  if(look.id==='kanye')return;
  if(look.id==='vader'){this.vaderHelmet(at,yaw);return}
  if(look.id==='chewbacca'){this.referenceFurTile();this.referenceHeadFur(at,yaw,look);return}
  if(look.hairStyle==='slick'&&this.headViewMaps[look.id])return;
  if(look.hairStyle==='swept'||look.hairStyle==='parted'){this.referenceSweptHair(at,yaw,look);return}
  if(!this.referenceHairMeshes)this.referenceHairMeshes={};
  if(!this.referenceHairMeshes[look.id]){
   const locks=meshData(),style=look.hairStyle;
   const tube=(points,radius,phase)=>{for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],axis=normalize(b.map((v,k)=>v-a[k])),u=normalize(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u),taper=Math.max(.12,1-Math.pow(i/points.length,4));
    const vertex=(p,t,end)=>{const normal=u.map((x,k)=>x*Math.cos(t)+v[k]*Math.sin(t));locks.p.push(...p.map((x,k)=>x+normal[k]*radius*taper));locks.n.push(...normal);locks.uv.push(t/(Math.PI*2)+phase,(i-1+end)/points.length*2)};
    for(let n=0;n<5;n++){const q=n/5*Math.PI*2,r=(n+1)/5*Math.PI*2;vertex(a,q,0);vertex(a,r,0);vertex(b,r,1);vertex(a,q,0);vertex(b,r,1);vertex(b,q,1)}
   }};
   // Offset the actual skull along its normals. A fitted hairline is cut in
   // the fragment shader, so it remains continuous over sparse crown triangles.
   const scalp=meshData(),head=root.RoyalePortraits.heads[look.id],pos=binaryArray(head.p),norm=binaryArray(head.n),indices=binaryArray(root.RoyalePortraits.indices,Uint16Array);
   for(let i=0;i<indices.length;i+=3){
    const triangle=[indices[i],indices[i+1],indices[i+2]];
    if(triangle.every(j=>pos[j*3+1]<1.571))continue;
    for(const j of triangle){
     const k=3*j;
     for(let d=0;d<3;d++){scalp.p.push(pos[k+d]+.0035*norm[k+d]);scalp.n.push(norm[k+d])}
     scalp.uv.push(pos[k]*8+pos[k+2]*3,pos[k+1]*5+pos[k+2]*6);
    }
   }
   let seed=15373;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};
   let strands=0;
   if(style==='long-curls'){
    strands=620;
    for(let i=0;i<strands;i++){
     const side=random()<.5?-1:1,angle=side*(.76+random()*2.38),ax=Math.sin(angle),az=Math.cos(angle);
     const phase=random()*Math.PI*2,spread=.84+random()*.27,reach=.245+random()*.145,turns=23+random()*12,curl=.0035+random()*.005,points=[];
     const start=.015+random()**1.5*.88;
     for(let j=0;j<=32;j++){
      const t=j/32,arc=Math.min(1,t/.35),theta=start+(1.75-start)*arc,drop=Math.max(0,(t-.35)/.65),wave=phase+t*turns;
      const r=Math.sin(theta)*(.87+.16*arc)*spread,ring=curl*(.15+.85*arc);
      const x=ax*.091*r*(1+drop*.28)+Math.sin(wave)*ring+side*.007*Math.sin(drop*5+phase)*drop;
      const z=.052+az*.108*r+Math.cos(wave)*ring+.014*drop;
      points.push([x,1.644+.116*Math.cos(theta)-drop*(reach-.115)+.0035*Math.sin(wave*.84),z]);
     }
     tube(points,.0013+random()*.0012,random());
    }
   }else if(style==='ponytail'){
    strands=340;
    for(let i=0;i<strands;i++){
     const a=random()*Math.PI*2,rr=Math.sqrt(random()),points=[],phase=random()*Math.PI*2,reach=.175+random()*.087;
     for(let j=0;j<=24;j++){
      const t=j/24,r=(.012+.036*Math.sin(t*2.35))*rr,wave=.001+.005*t;
      points.push([Math.cos(a)*r+Math.sin(t*24+phase)*wave,1.704-t**1.6*reach+Math.sin(a)*r*.60,-.018-.088*(1-Math.exp(-4*t))+Math.sin(a)*r*.83+Math.cos(t*22+phase)*wave]);
     }
     tube(points,.0012+random()*.0012,random());
    }
   }
   this.referenceHairMeshes[look.id]={scalp:this.mesh(scalp),locks:this.mesh(locks),strands};
  }
  const meshes=this.referenceHairMeshes[look.id],model=pose(...at(0,0,0),1,1,1,yaw);
  if(!this.referenceHairTextures)this.referenceHairTextures={};
  if(!this.referenceHairTextures[look.id]&&this.headViewImages?.[look.id]){
   const image=this.headViewImages[look.id],c=document.createElement('canvas');c.width=c.height=256;
   const g=c.getContext('2d'),curly=look.id==='spain';
   // Sample only the interior of a lock. The old crop included the neutral background.
   const tile=curly?[.128,.281,.038,.087]:[.185,.052,.11,.015];
   g.drawImage(image,image.width*tile[0],image.height*tile[1],image.width*tile[2],image.height*tile[3],0,0,256,256);
   if(!curly){g.fillStyle='rgba(20,15,12,.73)';g.fillRect(0,0,256,256)}
   this.referenceHairTextures[look.id]=this.texture(c,256);
  }
  const texture=this.referenceHairTextures[look.id],color=texture?[1,1,1,1]:look.hair;
  this.draw(meshes.scalp,model,color,texture||this.white,9,.085);
  if(meshes.locks.count)this.draw(meshes.locks,model,color,texture||this.white,texture?1:0,.09);
 }
 hanHair(){
  const gl=this.gl,data=root.RoyaleHan.hair(),mesh=this.mesh(data);
  mesh.indexBuffer=gl.createBuffer();mesh.count=data.ix.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(data.ix),gl.STATIC_DRAW);
  return {mesh,texture:this.headViewMaps.han};
 }
 referenceSweptHair(at,yaw,look){
  if(!this.sweptHairMeshes)this.sweptHairMeshes={};
  if(look.id==='han'){
   if(!this.headViewMaps.han)return;
   const hair=this.sweptHairMeshes.han||(this.sweptHairMeshes.han=this.hanHair());
   this.draw(hair.mesh,pose(...at(0,0,0),1,1,1,yaw),[1,1,1,1],hair.texture,5.25,.075);
   return;
  }
  if(!this.sweptHairMeshes[look.id]){
   const o=meshData(),han=look.id==='han',N=100,R=32;
   // Rings follow the forehead, temples and occiput. The final ring turns
   // inward through the skin, including at the short sideburns in front of the ears.
   const point=(u,v)=>{
    const a=2*Math.PI*u,ax=Math.sin(a),az=Math.cos(a),front=Math.max(0,az),back=Math.max(0,-az);
    const part=han?-.16:.43,fringe=Math.exp(-((ax-part)**2)/.052),forehead=(han?1.681:1.662)+.015*fringe;
    const edge=1.632+front**2*(forehead-1.632)-back*.072+.012*Math.exp(-((az-.04)**2)/.022)+.004*Math.sin(7*a+.7)+.002*Math.sin(17*a);
    const theta=v*Math.acos((edge-1.640)/.123),wave=1+.016*Math.sin(11*a+theta*4)*Math.sin(theta)+.008*Math.sin(23*a+theta*5)*Math.sin(theta);
    const bend=(han?-.22:.45)*Math.sin(v*Math.PI),q=a+bend;
    const lift=.006*Math.sin(Math.PI*v)*Math.exp(-((ax-part)**2)/.38);
    const rim=Math.max(0,(v-.93)/.07),r=Math.sin(theta)*wave*(1-.14*rim*rim);
    return[Math.sin(q)*r*(han?.090:.086),1.640+Math.cos(theta)*.123+lift+.003*Math.sin(4*a+theta)*Math.sin(theta),.054+Math.cos(q)*r*(az>0?.118:.115)];
   };
   const normal=(u,v)=>{v=Math.max(.001,Math.min(.999,v));const p=point(u,v),a=point(u-.0001,v),b=point(u+.0001,v),c=point(u,v-.0001),d=point(u,v+.0001),n=normalize(cross(b.map((x,k)=>x-a[k]),d.map((x,k)=>x-c[k])));return n.reduce((s,x,k)=>s+x*(p[k]-[0,1.64,.054][k]),0)<0?n.map(x=>-x):n};
   const vertex=(u,v)=>{o.p.push(...point(u,v));o.n.push(...normal(u,v));o.uv.push(u*4,1-v)};
   for(let r=0;r<R;r++)for(let n=0;n<N;n++){vertex(n/N,r/R);vertex((n+1)/N,r/R);vertex((n+1)/N,(r+1)/R);vertex(n/N,r/R);vertex((n+1)/N,(r+1)/R);vertex(n/N,(r+1)/R)}
   let seed=81441;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};
   for(let i=0;i<850;i++){
    const rootU=random(),start=random()*.48,end=.92+random()*.067,width=.00018+random()*.00042,drift=(han?-.016:.029)+random()*.013,h=.0006+random()*.0023;
    const vert=(t,side)=>{const v=start+(end-start)*t,u=rootU+Math.sin(v*Math.PI)*drift,p=point(u,v),n=normal(u,v),a=point(u-.001,v),b=point(u+.001,v),across=normalize(b.map((x,k)=>x-a[k])),taper=1-t*.90;o.p.push(...p.map((x,k)=>x+n[k]*h+across[k]*side*width*taper));o.n.push(...n);o.uv.push(rootU*4+.125,1-v)};
    for(let j=0;j<12;j++){const a=j/12,b=(j+1)/12;vert(a,-1);vert(a,1);vert(b,1);vert(a,-1);vert(b,1);vert(b,-1)}
   }
   const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
   g.fillStyle=han?'#462d21':'#654b35';g.fillRect(0,0,512,512);
   const sheen=g.createLinearGradient(0,0,0,512);
   for(const [t,color] of [[0,'#00000018'],[.26,'#ffdea128'],[.52,'#d99c6708'],[.70,'#28120640'],[1,'#140c0466']])sheen.addColorStop(t,color);
   g.fillStyle=sheen;g.fillRect(0,0,512,512);
   for(let i=0;i<2300;i++){
    const x=random()*512,flow=14+random()*11,shade=random(),phase=random()*2;
    g.strokeStyle=shade<.54?'#241814':han?'#946c4b':'#d7ad74';g.lineWidth=.25+random()*1.1;g.globalAlpha=.07+random()*.22;
    for(const offset of [-512,0,512]){g.beginPath();g.moveTo(x+offset,0);g.bezierCurveTo(x+offset+flow,160,x+offset-12*phase,340,x+offset,512);g.stroke()}
   }
   this.sweptHairMeshes[look.id]={mesh:this.mesh(o),texture:this.texture(c,512)};
  }
  const hair=this.sweptHairMeshes[look.id];this.draw(hair.mesh,pose(...at(0,0,0),1,1,1,yaw),[1,1,1,1],hair.texture,1,.09);
 }

 vaderHelmet(at,yaw){
  if(!this.vaderDome){
   const dome=meshData(),N=72,R=24,crownRadius=.112;
   const point=(u,v)=>{const a=u*Math.PI*2,t=v*Math.PI*.53;return[Math.sin(t)*Math.cos(a)*crownRadius,1.699+Math.cos(t)*.087,.032+Math.sin(t)*Math.sin(a)*.135]};
   for(let r=0;r<R;r++)for(let n=0;n<N;n++)quad(dome,point(n/N,r/R),point((n+1)/N,r/R),point((n+1)/N,(r+1)/R),point(n/N,(r+1)/R));
   // Flared helmet skirt wraps the ears and rear, leaving the face exposed.
   const skirt=meshData(),rows=[[1.701,crownRadius,.135],[1.610,.125,.154],[1.514,.147,.175]];
   for(let r=0;r<2;r++)for(let n=0;n<54;n++){const a=Math.PI*.235+n/54*Math.PI*1.53,b=Math.PI*.235+(n+1)/54*Math.PI*1.53,pt=(q,row)=>[Math.sin(q)*row[1],row[0],.032+Math.cos(q)*row[2]];quad(skirt,pt(a,rows[r+1]),pt(b,rows[r+1]),pt(b,rows[r]),pt(a,rows[r]))}
   for(let i=0;i<dome.p.length;i+=3){const n=normalize([dome.p[i]/(crownRadius*crownRadius),(dome.p[i+1]-1.699)/(.087*.087),(dome.p[i+2]-.032)/(.135*.135)]);dome.n.splice(i,3,...n)}
   // Blend the three elliptical rows at the flare to keep reflections
   // continuous across the helmet, including the rear and side views.
   for(let i=0;i<skirt.p.length;i+=3){
    const t=(1.701-skirt.p[i+1])/.187;
    const n=normalize([skirt.p[i]/(.112+.035*t),.11+.19*t,(skirt.p[i+2]-.032)/(.135+.040*t)*.83]);
    skirt.n.splice(i,3,...n);
   }
   this.vaderDome=this.mesh(dome);this.vaderSkirt=this.mesh(skirt);
   // Mask landmarks in millimetres. Paired contours share vertices so the
   // bevels, recessed lenses and vents meet even in a grazing side view.
   const plates=meshData(),trim=meshData(),glass=meshData(),rubber=meshData(),fins=meshData(),metal=meshData();
   const upload=o=>{o.p=o.p.map(v=>v*.001);return this.mesh(o)};
   const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
   const patch=(o,a,b,c,d)=>{
    const reverse=(b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0]);
    if(d)quad(o,...(reverse?[d,c,b,a]:[a,b,c,d]));
    else triangle(o,...(reverse?[c,b,a]:[a,b,c]));
   };
   const bridge=(o,a,b,closed=false)=>{
    for(let i=closed?0:1;i<a.length;i++){const j=i?i-1:a.length-1;patch(o,a[j],a[i],b[i],b[j])}
   };
   const inset=(loop,center,k,dz)=>loop.map(v=>{const p=mix(center,v,k);p[2]=v[2]+dz;return p});
   const fan=(o,loop,center)=>loop.forEach((v,i)=>patch(o,v,loop[(i+1)%loop.length],center));
   const spline=points=>points.flatMap((b,i)=>{
    const n=points.length,a=points[(i+n-1)%n],c=points[(i+1)%n],d=points[(i+2)%n];
    return [0,.25,.5,.75].map(t=>b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k])))));
   });
   for(const side of [-1,1]){
    const p=(x,y,z)=>[x*side,y,z],row=points=>points.map(q=>p(...q));
    // A continuous dark shell closes the temples and returns under the jaw.
    const shell=[
     [[0,1701,163],[38,1698,154],[73,1694,135],[84,1686,106]],
     [[0,1661,166],[38,1660,152],[75,1656,128],[88,1653,107]],
     [[0,1625,176],[33,1627,159],[74,1624,136],[90,1620,112]],
     [[0,1593,179],[39,1590,159],[70,1593,136],[92,1590,110]],
     [[0,1554,171],[46,1557,166],[68,1560,135],[87,1553,104]],
     [[0,1528,151],[32,1534,142],[54,1543,117],[76,1545,90]]
    ].map(row);
    for(let i=1;i<shell.length;i++)bridge(rubber,shell[i-1],shell[i]);
    // The brow rolls down over the sockets, then returns into the skirt.
    const arch=row([[0,1680,181],[10,1682,180],[23,1686,177],[38,1687,172],[51,1685,165],[62,1681,156],[71,1675,145],[78,1666,134],[85,1653,121],[89,1640,114]]);
    const crown=arch.map(([x,y,z])=>[x,1697-9*(x/90)**4,32+135*Math.sqrt(1-(x/112)**2)]);
    const lip=arch.map(([x,y,z])=>[x,y-2.1,z-1.6]);
    bridge(plates,crown,arch);bridge(trim,arch,lip);bridge(rubber,lip,lip.map(([x,y,z])=>[x,y+1,z-14]));
    // Glass follows the swept-back socket. Its shallow continuous curvature
    // produces a moving highlight without projecting past the brow.
    const center=p(37,1652,0),lensZ=(x,y)=>173.8-.34*(Math.abs(x)-37)-.0065*(Math.abs(x)-37)**2-.011*(y-1652)**2;
    const outline=spline([[9,1657],[13,1666],[24,1673],[38,1674],[51,1670],[61,1662],[67,1652],[68,1644],[62,1638],[49,1634],[32,1633],[19,1636],[11,1644]]);
    const lens=outline.map(([x,y])=>p(x,y,lensZ(x,y)));
    const rim=inset(lens,center,1.10,3.8),edge=inset(lens,center,1.17,2.4);
    bridge(rubber,lens,inset(lens,center,1.035,2.8),true);
    bridge(trim,inset(lens,center,1.035,2.8),rim,true);bridge(plates,rim,edge,true);
    bridge(rubber,edge,inset(lens,center,1.29,-26),true);
    for(let i=0;i<lens.length;i++){
     const a=lens[i],b=lens[(i+1)%lens.length];
     for(let k=0;k<6;k++){
      const point=(v,t)=>{const [x,y]=mix(center,v,t/6);return [x,y,lensZ(x,y)]};
      const verts=k?[point(a,k),point(a,k+1),point(b,k+1),point(a,k),point(b,k+1),point(b,k)]:[point(a,0),point(a,1),point(b,1)];
      for(const [x,y,z] of verts){
       glass.p.push(x,y,z);glass.n.push(...normalize([side*(.34+.013*(Math.abs(x)-37)),.022*(y-1652),1]));glass.uv.push(0,0);
      }
     }
    }
    // Hollow temples, a sharp cheekbone and a triangular inset on each cheek.
    const cheek=row([[9,1624,192],[29,1622,179],[56,1619,164],[64,1616,158],[49,1573,181],[43,1576,187],[17,1607,194]]);
    const inner=inset(cheek,p(39,1602,181),.91,1.6);
    bridge(trim,cheek,inner,true);fan(plates,inner,p(39,1602,176));
    bridge(plates,row([[9,1624,192],[29,1622,179],[56,1619,164],[64,1616,158]]),row([[8,1641,185],[29,1628,175],[56,1629,159],[72,1647,141]]));
    const cheekSide=row([[72,1647,141],[64,1616,158],[49,1573,181],[45,1562,180],[29,1541,163],[0,1527,158]]);
    bridge(plates,cheekSide,row([[86,1645,113],[83,1610,123],[68,1573,142],[65,1563,139],[48,1541,127],[0,1525,128]]));
    bridge(rubber,row([[8,1641,185],[9,1624,192],[17,1607,194],[43,1576,187],[49,1573,181],[45,1562,180]]),
      row([[0,1648,185],[0,1625,194],[9,1604,202],[34,1575,197],[39,1568,193],[39,1561,189]]));
    // Ribbed central bridge and its sloping connection to the breath screen.
    const ridge=row([[0,1681,183],[0,1641,192],[0,1621,206],[0,1600,209]]);
    bridge(plates,ridge,row([[7,1682,182],[7,1641,188],[11,1621,198],[12,1600,203]]));
    bridge(trim,row([[7,1682,182],[7,1641,188],[11,1621,198],[12,1600,203]]),row([[12,1673,178],[10,1639,181],[16,1620,190],[18,1597,193]]));
    for(let i=0;i<5;i++){
     const y=1676-i*7.4,z=184.5+i*1.72;
     const line=[p(0,y-2.4,z+1.5),p(5,y,z),p(7,y-.9,z-2)];
     bridge(trim,line,line.map(([x,h,d])=>[x,h-2.8,d-1.1]));
    }
    // Turned metal fasteners have a dark mounting ring and a small domed cap.
    const ring=(r,z)=>Array.from({length:28},(_,i)=>{const a=i*Math.PI/14;return p(44+r*Math.cos(a),1563+r*Math.sin(a),z)});
    bridge(rubber,ring(7.5,179),ring(7.5,192),true);bridge(trim,ring(7.5,192),ring(5.3,194),true);
    bridge(metal,ring(5.3,194),ring(4.6,197),true);bridge(metal,ring(4.6,197),ring(3.2,198.5),true);
    fan(metal,ring(3.2,198.5),p(44,1563,199));
   }
   const ventZ=y=>191+(y-1565)*.37;
   const frame=[[-42,1563],[-10,1609],[10,1609],[42,1563]].map(([x,y])=>[x,y,ventZ(y)]);
   const screen=inset(frame,[0,1578,196],.82,1);
   bridge(plates,frame,inset(frame,[0,1578,196],.90,3),true);
   bridge(trim,inset(frame,[0,1578,196],.90,3),screen,true);
   bridge(rubber,frame,frame.map(([x,y,z])=>[x,y,z-15]),true);
   fan(rubber,screen,[0,1578,196]);
   // Recessed slats and fine horizontal wire mesh behind them.
   for(let i=-4;i<=4;i++){
    const x=i*7.2,top=Math.min(1601,1566+(33-Math.abs(x))*1.55);
    const rail=(dx,dz)=>[1566,top].map(y=>[x+dx,y,ventZ(y)+dz]);
    bridge(fins,rail(-1.65,1.1),rail(-.85,3.8));bridge(plates,rail(-.85,3.8),rail(1,3.8));bridge(fins,rail(1,3.8),rail(1.65,1.1));
   }
   for(let i=0;i<12;i++){
    const y=1567.5+2.9*i,w=33-i*2.08,z=ventZ(y)+1.55;
    quad(fins,[-w,y,z],[w,y,z],[w,y+.55,z+.2],[-w,y+.55,z+.2]);
   }
   const chin=[[-42,1561,191],[42,1561,191],[6,1529,164],[0,1526,162],[-6,1529,164]];
   const lower=inset(chin,[0,1549,181],.81,0);
   bridge(plates,chin,lower,true);fan(rubber,lower,[0,1549,181]);
   bridge(rubber,chin,chin.map(([x,y,z])=>[x,y,z-14]),true);
   for(let i=0;i<9;i++){
    const y=1532+i*2.8,w=4+i*3.48,z=163+(y-1526)*.83;
    quad(fins,[-w,y,z],[w,y,z],[w,y+.9,z+.75],[-w,y+.9,z+.75]);
   }
   const snout=[[-10,1602,210],[-9,1611,211],[-6,1617,210],[0,1619,209],[6,1617,210],[9,1611,211],[10,1602,210]];
   bridge(trim,snout,snout.map(([x,y,z])=>[x*1.15,y,z-6]));
   fan(fins,snout,[0,1608,214]);
   this.vaderPlates=upload(plates);this.vaderTrim=upload(trim);this.vaderLenses=upload(glass);
   this.vaderRespirator=upload(rubber);this.vaderGrille=upload(fins);this.vaderCaps=upload(metal);
  }
  const model=pose(...at(0,0,0),1,1,1,yaw),black=[.033,.037,.044,1];
  this.draw(this.vaderDome,model,black,this.white,8,.92);
  this.draw(this.vaderSkirt,model,black,this.white,8,.46);
  this.draw(this.vaderPlates,model,[.066,.071,.080,1],this.white,8,.78);
  this.draw(this.vaderTrim,model,[.084,.089,.096,1],this.white,8,.91);
  this.draw(this.vaderLenses,model,[.012,.010,.014,1],this.white,8,.99);
  this.draw(this.vaderRespirator,model,[.019,.021,.025,1],this.white,0,.12);
  this.draw(this.vaderGrille,model,[.19,.195,.20,1],this.white,8,.44);
  this.draw(this.vaderCaps,model,[.57,.60,.63,1],this.white,8,.98);
 }
 referenceHeadFur(at,yaw,look){
  if(!this.wookieHeadFur){
   const src=root.RoyalePortraits.heads.chewbacca,p=binaryArray(src.p),n=binaryArray(src.n),ix=binaryArray(root.RoyalePortraits.indices,Uint16Array),o=meshData();
   // Sample by triangle area. The eye and ear helpers are densely tessellated
   // and would otherwise collect most of the strands.
   const areas=[],faces=[];let total=0,seed=182;
   const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};
   for(let i=0;i<ix.length;i+=3){
    const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3,ab=[0,1,2].map(d=>p[b+d]-p[a+d]),ac=[0,1,2].map(d=>p[c+d]-p[a+d]);
    total+=Math.hypot(...cross(ab,ac));areas.push(total);faces.push([a,b,c]);
   }
   for(let j=0;j<12500;j++){
    const pick=random()*total;let lo=0,hi=areas.length-1;
    while(lo<hi){const mid=(lo+hi)>>1;if(areas[mid]<pick)lo=mid+1;else hi=mid}
    const [a,b,c]=faces[lo],u=Math.sqrt(random()),v=random(),sample=arr=>[0,1,2].map(d=>(1-u)*arr[a+d]+u*((1-v)*arr[b+d]+v*arr[c+d]));
    const base=sample(p),nn=normalize(sample(n)),[x,y,z]=base,side=x<0?-1:1;
    const edge=(x/.071)**2+((y-1.628)/.090)**2;
    if(z>.100&&edge<.86+random()*.36)continue;
    const brow=y>1.675&&z>.07,beard=y<1.582&&z>.1,ear=Math.abs(x)>.081&&y<1.68;
    const length=(beard?.064:brow?.03:ear?.070:.046)*(.6+random()*.94),width=.00036+random()*.00082;
    const across=normalize(cross(nn,[0,1,.14])),wave=random()*Math.PI*2,tu=random(),tv=random();
    const vertex=(t,sign)=>{
     const bend=Math.sin(t*5+wave)*.003*t,fall=brow?-.28:.96;
     const drift=[side*length*t*(brow?.15:beard?.14:.05),-fall*length*t,-(brow?.84:.08)*length*t];
     for(let k=0;k<3;k++)o.p.push(base[k]+nn[k]*(.002+length*.28*Math.sin(t*1.9))+drift[k]+across[k]*(bend+sign*width*(1-.98*t)));
     o.n.push(...nn);o.uv.push(tu+.002*sign,tv-.13*t);
    };
    for(let k=0;k<3;k++){const a=k/3,b=(k+1)/3;vertex(a,-1);vertex(a,1);vertex(b,1);vertex(a,-1);vertex(b,1);vertex(b,-1)}
   }
   this.wookieHeadFur=this.mesh(o);
  }
  this.draw(this.wookieHeadFur,pose(...at(0,0,0),1,1,1,yaw),[.9,.86,.81,1],this.referenceFurMap||this.white,1,.035);
 }

 referenceFur(a,look){
  if(!this.wookieFur){
   const data=root.RoyaleHuman.variants.sweatshirt,p=binaryArray(data.p),n=binaryArray(data.n),j=binaryArray(root.RoyaleHuman.joints),w=binaryArray(root.RoyaleHuman.weights),ix=Object.values(root.RoyaleHuman.indices).flatMap(v=>Array.from(binaryArray(v,Uint16Array))),o={p:[],n:[],uv:[],j:[],w:[]};let seed=7319;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};
   for(let q=0;q<12000;q++){const t=Math.floor(random()*ix.length/3)*3,ids=ix.slice(t,t+3),b1=random(),b2=random()*(1-b1),weights=[b1,b2,1-b1-b2],pos=[0,0,0],normal=[0,0,0];for(let k=0;k<3;k++)for(let d=0;d<3;d++){pos[d]+=p[ids[k]*3+d]*weights[k];normal[d]+=n[ids[k]*3+d]*weights[k]};const nn=normalize(normal),across=normalize(cross(nn,[0,1,.1])),length=.026+random()*.048,width=.0006+random()*.0012,base=pos.map((v,k)=>v+nn[k]*.003),tip=base.map((v,k)=>v+nn[k]*length*.36-(k===1?length:0)),nearest=ids[weights.indexOf(Math.max(...weights))];
    const vertices=[base.map((v,k)=>v-across[k]*width),base.map((v,k)=>v+across[k]*width),tip];for(const vertex of vertices){o.p.push(...vertex);o.n.push(...nn);o.uv.push(vertex[0]*4,vertex[1]*4);o.j.push(...j.slice(nearest*4,nearest*4+4));o.w.push(...w.slice(nearest*4,nearest*4+4));}
   }
   this.wookieFur=this.mesh(o);this.referenceFurStats={strands:12000,triangles:o.p.length/9};
  }
  this.gl.uniformMatrix4fv(this.loc.uBones,false,this.humanBones(a));this.gl.uniform1f(this.loc.uBodyWidth,look.coatWidth/.24);this.draw(this.wookieFur,pose(a.x,a.y,a.z,1,1,1,a.yaw),[1,1,1,1],this.wardrobeMaps[look.id]||this.referenceWardrobe(look),4,.04);
 }
 // The holster follows the right thigh (bone 10). Its hanger blends from
 // pelvis to thigh so the top remains on the gun belt across the full stride.
 hanEquipment(a){
  if(!this.hanGear){
   const palette=[
    ['#fffbd9',.05],['#cdb28d',.05],['#774827',.21],['#3c2418',.18],
    ['#ad7850',.18],['#a39c8f',.50],['#504d49',.38],['#d8c6a9',.43]
   ];
   const pieces=palette.map(()=>({...meshData(),j:[],w:[]}));
   const panel=(m,p,q,r,s,weight=0,end=weight)=>{
    const o=pieces[m];quad(o,p,q,r,s);
    // The belt rests on the same pelvis/thigh blend as the trousers.
    const corners=[p,q,r,p,r,s];
    for(const [i,f] of [weight,weight,end,weight,end,end].entries()){
     const [x,y]=corners[i];
     const hip=Math.min(1,Math.abs(x)/.10)*Math.max(0,Math.min(.79,.64+(.91-y)*5));
     const influence=f+(1-f)*hip;
     o.j.push(0,x<0?10:4,0,0);o.w.push(1-influence,influence,0,0);
    }
   };
   const strip=(m,n,fn,weight=0,end=weight)=>{
    let [p,q]=fn(0);
    for(let i=1;i<=n;i++){
     const [s,r]=fn(i/n);
     panel(m,p,s,r,q,weight,end);p=s;q=r;
    }
   };
   // Turned-up collar. Its inner return hides the join between neck and
   // shirt even at grazing angles. The two open points follow the chest.
   const collar=(u,v)=>{
    const t=.55+(Math.PI*2-1.10)*u,front=Math.max(0,Math.cos(t));
    const side=Math.sin(t),back=Math.max(0,-Math.cos(t));
    const hem=1.451+.034*side*side-.033*front**3;
    const top=1.521-.024*front**3+.0015*Math.sin(5*t);
    const depth=.111-.017*v-back*(.040-.024*v);
    return [side*(.097-.021*v),hem+(top-hem)*v,.026+Math.cos(t)*depth];
   };
   strip(0,64,u=>[collar(u,0),collar(u,1)]);
   strip(1,64,u=>[collar(u,.83),collar(u,.86)].map(p=>[p[0]*1.008,p[1],(p[2]-.026)*1.008+.026]));
   strip(1,48,u=>[collar(u,1),collar(u,1).map((x,i)=>i===1?x-.015:x*.83)]);
   strip(0,48,u=>[collar(u,1),collar(u,1).map((x,i)=>i===1?x-.002:x*.94)]);
   for(const side of [-1,1]){
    const p=(x,y,z)=>[x*side,y,z],u=side>0?0:1;
    const top=collar(u,1),base=collar(u,0),outer=p(.087,1.454,.106),tip=p(.043,1.394,.137);
    panel(0,top,outer,tip,base);
    panel(0,top,collar(side>0?.048:.952,.03),outer,outer);
    panel(1,outer,p(.09,1.45,.105),p(.045,1.39,.137),tip);
    panel(0,base,tip,p(.009,1.314,.162),p(.033,1.39,.134));
   }
   const power=x=>Math.sign(x)*Math.abs(x)**.81;
   const belt=(u,h=0,pad=0)=>{
    const t=u*Math.PI*2,x=power(Math.sin(t)),z=power(Math.cos(t));
    return [x*(.197+pad),.905+.020*x+.014*(1-z)+h,.018+z*(.148+pad)];
   };
   const loop=(m,fn,pad,lo,hi,weight=0)=>strip(m,64,t=>[fn(t,lo,pad),fn(t,hi,pad)],weight);
   loop(2,belt,0,-.024,.024);
   loop(3,belt,.001,-.024,-.020);loop(4,belt,.001,.018,.021);
   strip(3,64,t=>[belt(t,.024),belt(t,.024,-.016)]);
   strip(3,64,t=>[belt(t,-.024,-.016),belt(t,-.024)]);
   // Raised, chamfered metal plates and narrow leather keepers on the belt.
   for(const u of [0,.072,.118,.185,.326,.39,.5,.61,.674,.815,.882,.928]){
    const plate=u===0,keeper=u===.185||u===.5||u===.815;
    const half=plate?.029:keeper?.006:.012,h=plate?.032:.026;
    const ring=(du,dy,d)=>belt(u+du*half,dy*h,d);
    for(const [lo,hi,pad,m] of [[1,.87,.008,plate?6:3],[.87,.76,.012,plate?7:keeper?4:5]]){
     const pts=[[-.78,-1],[.78,-1],[1,-.68],[1,.68],[.78,1],[-.78,1],[-1,.68],[-1,-.68]];
     const at=(i,t,z)=>ring(pts[i%8][0]*t,pts[i%8][1]*t,z);
     for(let i=0;i<8;i++){
      panel(m,at(i,lo,pad-.006),at(i+1,lo,pad-.006),at(i+1,hi,pad),at(i,hi,pad));
      if(hi===.76)panel(plate?5:keeper?2:6,at(i,hi,pad),at(i+1,hi,pad),ring(0,0,pad+.002),ring(0,0,pad+.002));
     }
    }
   }
   const strap=(u,h,pad)=>[-.135+(.086+pad)*Math.sin(u*2*Math.PI),.627+h,.027+(.088+pad)*Math.cos(u*2*Math.PI)];
   loop(2,strap,0,-.011,.011,1);loop(4,strap,.0008,.006,.009,1);
   const sheath=(u,v,pad=0)=>{
    const t=2*Math.PI*u;
    return [-.203-.014*v+power(Math.sin(t))*(.044-.017*v+pad),
      .826-.213*v+.015*Math.cos(t)*(1-v),.089-.055*v+power(Math.cos(t))*(.060-.027*v+pad)];
   };
   strip(2,32,u=>[sheath(u,0),sheath(u,1)],1);
   strip(3,32,u=>[sheath(u,.006,.002),sheath(u,.135,.002)],1);
   strip(4,32,u=>[sheath(u,.115,.003),sheath(u,.132,.003)],1);
   strip(3,32,u=>[sheath(u,.947,.001),sheath(u,1,.001)],1);
   strip(3,32,u=>[sheath(u,1),[-.217,.613,.034]],1);
   strip(3,32,u=>[sheath(u,0),[-.203,.821,.089]],1);
   strip(4,10,u=>[sheath(.83+u*.012,.12,.001),sheath(.83+u*.012,.95,.001)],1);
   strip(2,10,u=>[belt(-.038-u*.055,-.008,.005),sheath(.995-u*.185,.10,.005)],0,1);
   strip(4,3,u=>[belt(-.04-u*.003,-.008,.007),sheath(.985-u*.009,.10,.007)],0,1);
   strip(5,6,u=>[sheath(.859+.063*u,.17,.003),sheath(.859+.063*u,.238,.003)],1);
   for(const o of pieces.slice(0,2))for(let i=0;i<o.p.length/3;i++){
    o.uv[i*2]=(o.p[i*3]+o.p[i*3+2])*5;o.uv[i*2+1]=o.p[i*3+1]*5;
   }
   this.hanGear=pieces.map((o,i)=>({mesh:this.mesh(o),color:palette[i][0].slice(1).match(/../g).map(c=>parseInt(c,16)/255*(i<2?1.32:1)).concat(1),gloss:palette[i][1]}));
  }
  const model=pose(a.x,a.y,a.z,1,1,1,a.yaw);
  for(const [i,p]of this.hanGear.entries()){
   const fabric=i<2&&this.cotton;
   this.draw(p.mesh,model,p.color,fabric||this.white,fabric?1:0,p.gloss);
  }
 }
 referenceDetails(a,at,yaw,look){
  const black=[.035,.039,.043,1],silver=[.48,.51,.53,1];
  if(look.id==='chewbacca'){
   this.referenceFur(a,look);
   // Raised diagonal bandolier, with individual metal cartridges front and back.
   if(!this.wardrobeMaps.chewbacca)for(const rear of [false,true]){const sign=rear?-1:1,points=[];for(let i=0;i<=18;i++){const t=i/18;points.push(at(.20-t*.37,1.43-t*.48,sign*(.155+Math.sin(t*Math.PI)*.035)))}for(let i=1;i<points.length;i++)this.limb(points[i-1],points[i],.023,[.17,.085,.037,1]);for(let i=0;i<8;i++){const t=(i+.5)/8;this.box(...at(.20-t*.37,1.43-t*.48,sign*(.180+Math.sin(t*Math.PI)*.035)),.070,.036,.018,silver,yaw,null,.68)}}
  }
  if(look.id==='han'&&!this.wardrobeMaps.han)this.hanEquipment(a);
  // Lightsabers are cosmetic in the selection preview; match weapons keep their mechanics.
  if(a.preview&&look.previewSaber){const red=look.previewSaber==='red',x=-.31,z=.09,start=at(x,.86,z),end=at(x-.14,.13,z+.16);this.limb(at(x,.96,z-.02),start,.018,silver);for(let i=0;i<5;i++)this.box(...at(x,.87+i*.015,z),.039,.006,.035,black,yaw);this.limb(start,end,.013,red?[1,.025,.02,1]:[.055,1,.23,1],null,false,true);this.limb(start,end,.006,[1,1,.93,1],null,false,true);}
 }

 headGroup(a,enabled){
  if(!enabled){this.groupMatrix=null;return}
  const base=[a.x,a.y+1.50,a.z];this.groupMatrix=multiply(pose(...base,.72,.82,.72),pose(-base[0],-base[1],-base[2]));
 }
 humanHead(a,at,yaw,look,player){
  if(player&&look.id!=='survivor'){this.portraitHead(a,at,yaw,look);return}
  const key=player&&look.id!=='survivor'?look.id:'gangster-'+(a.id%4),map=this.faceMaps?.[key],jaw=look.id==='snoop'?.54:look.id==='dre'?.80:.67;
  if(!this.headMeshes)this.headMeshes=new Map();const meshKey=look.id;
  if(!this.headMeshes.has(meshKey))this.headMeshes.set(meshKey,{front:this.mesh(headData(look.headWidth,true,jaw,player&&look.id!=='survivor')),back:this.mesh(headData(look.headWidth,false,jaw))});
  const meshes=this.headMeshes.get(meshKey),model=pose(...at(0,0,0),1,1,1,yaw);
  this.headGroup(a,true);try{
  this.draw(meshes.back,model,look.skin);
  this.draw(meshes.front,model,map?[1,1,1,1]:look.skin,map||this.white,map?1:0);
  for(const side of [-1,1])this.ellipsoid(...at(side*(look.headWidth+.002),1.65,-.005),.023,.04,.025,look.skin,yaw);
  this.skinHair(at,yaw,look);
  this.faceAccessories(at,yaw,look,!!map);
  }finally{this.headGroup(a,false)}
 }
 mesh(data){const gl=this.gl,o={count:data.p.length/3,buffers:[]};for(const values of [data.p,data.n,data.uv,...(data.j?[data.j,data.w]:[])]){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);o.buffers.push(b)}return o}
 makeHumanMeshes(){
  const asset=root.RoyaleHuman;if(!asset)throw Error('Brak siatki postaci');this.humanMeshes={};this.humanWholeMeshes={};
  const j=binaryArray(asset.joints),w=binaryArray(asset.weights);this.bindInverse=asset.rig.map(([a,b])=>inverseRigid(boneFrame(a,b)));
  this.armBindInverse=asset.rig.map(([a,b],i)=>{
   if(i%6<1||i%6>3)return null;
   const frame=armFrame(a,b);
   if(i%6===3){
    // Align the palm with the grip, using the index/pinky knuckle line.
    const side=i===3?1:-1,y=Array.from(frame.slice(4,7));
    const x=normalize(cross([-.028*side,.033,.059],y));
    frame.set(x);frame.set(cross(x,y),8);
   }
   return inverseRigid(frame);
  });
  for(const [style,data] of Object.entries(asset.variants)){
   const shared=this.mesh({p:binaryArray(data.p),n:binaryArray(data.n),uv:binaryArray(data.uv),j,w});this.humanMeshes[style]={};
   for(const [part,encoded]of Object.entries(asset.indices)){const indices=binaryArray(encoded,Uint16Array),buffer=this.gl.createBuffer();this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER,buffer);this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER,indices,this.gl.STATIC_DRAW);this.humanMeshes[style][part]={...shared,indexBuffer:buffer,count:indices.length}}
   const whole=Uint16Array.from(Object.values(asset.indices).flatMap(encoded=>Array.from(binaryArray(encoded,Uint16Array)))),buffer=this.gl.createBuffer();this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER,buffer);this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER,whole,this.gl.STATIC_DRAW);this.humanWholeMeshes[style]={...shared,indexBuffer:buffer,count:whole.length};
  }
  this.humanMeshStats={vertices:asset.vertexCount,triangles:Object.values(this.humanMeshes.tailored).reduce((n,m)=>n+m.count/3,0),bones:asset.rig.length};
 }
 // Feet are specified relative to the ground. Lower the whole figure as
 // needed, then solve the two fixed-length links of each leg toward its shoe.
 legPose(a,width=1){
  const rig=root.RoyaleHuman.rig;
  const length=([p,q])=>Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
  const fit=a.skin==='kim'?root.RoyaleKim?.fit:null;
  const [thigh,shin,foot]=fit?fit.lengths:(this.legLengths??=rig.slice(4,7).map(length));
  const smooth=t=>t*t*(3-2*t);
  // A walk-only actor can also be posed directly by the offline skin viewers.
  const g=a.gait||{x:0,z:a.walk?3:0,cadence:1.48,phase:(a.walk||0)/(2*Math.PI),air:0,land:0};
  const speed=Math.hypot(g.x,g.z),moving=smooth(Math.min(1,speed/1.5));
  const run=smooth(Math.max(0,Math.min(1,(speed-1.6)/4.4)));
  const lateral=Math.abs(g.x)/(speed||1),forward=g.z/(speed||1);
  const stride=Math.min(2.85,speed/g.cadence);
  const crouch=a.crouch||0;
  const span=.70-.455*lateral*lateral;
  const contact=Math.min(.59-.135*crouch,(span+(.35-.105*lateral*lateral-span)*crouch)/(stride||1));
  const air=smooth(g.air||0),tuck=g.tuck||0,push=g.push||0;
  const bounce=Math.cos(4*Math.PI*(g.phase-contact*.5));
  let offset=-.017-moving*(.060+.025*run+(.031*run-.016)*bounce)*(1-.32*lateral*lateral);
  offset=offset*(1-air)-.026*air-.110*(g.land||0);
  // Keep the head below cover through both halves of a sneaking step.
  offset+=crouch*(-.645-.012*moving*(1-bounce)-offset);
  const legs=[];
  for(const side of [1,-1]){
   const hip=[side*(fit?.hip??.11),.934,0];
   if(a.preview){
    if(fit){legs.push(fit.previewLeg(side,hip));continue}
    const boots=a.skin==='stormtrooper'||a.skin==='vader';
    legs.push({hip,knee:[side*.14,.51,0],ankle:[side*.145,boots?.065:.085,0],toe:[side*.145,boots?.001:.021,.128]});
    continue;
   }
   const phase=(g.phase+(side<0?.5:0))%1;
   const t=Math.max(0,(phase-contact)/(1-contact));
   // Contact has constant ground speed. Ease out of toe-off and back
   // into heel strike without a velocity discontinuity at the cycle seam.
   const ease=(.25-.195*lateral)*(1-.60*crouch);
   const advance=t<ease?t*t/(2*ease*(1-ease)):t>1-ease?1-(1-t)**2/(2*ease*(1-ease)):(t-ease*.5)/(1-ease);
   const travel=stride*(contact*.5-phase+advance);
   const arc=Math.sin(Math.PI*t)**2*moving*(1-.55*lateral*lateral);
   // The driving knee rises first, the trailing heel folds under the
   // body later. A standing jump keeps both feet closer together.
   const lead=side===g.lead,split=lead?1:-1;
   const flightPitch=lead?.08+.12*push:.21+.26*tuck+.08*push;
   const flightLift=lead?.089+.222*tuck+.085*push:.072+.159*tuck-.023*push;
   const pitch=((.22+.25*run)*arc*(.55+forward*(.65-t))*(1-air)+air*flightPitch)*(1-.72*crouch);
   const lift=(arc*(.105+.185*run)*(1+.33*forward*Math.cos(Math.PI*t))*(1-air)+air*flightLift)*(1-.76*crouch);
   const spread=(fit?.stance??.145)+moving*(.066*lateral-.026*Math.abs(forward))+.038*crouch;
   const x=side*spread+(travel*g.x/(speed||1)*(1-air)+air*split*.016*g.x)/width;
   const z=travel*forward*(1-air)+air*(-.071-.048*tuck+split*(.084+g.z*.027+.032*push))*(1-crouch)+crouch*((fit?.205:.185)+side*.012);
   const ankle=[x,(fit?.height??.065)+lift,z];
   // The mesh's sole sits 58 mm below the ankle. Keep the toe clear
   // while the shoe rolls and both leg segments within their bind reach.
   ankle[1]=Math.max(ankle[1],fit?fit.clearance(pitch):.065+.207*Math.sin(pitch));
   const reach=Math.sqrt(Math.max(0,(thigh+shin-.003)**2-(x-hip[0])**2-z*z));
   offset=Math.min(offset,ankle[1]+reach-hip[1]);
   legs.push({hip,ankle,pitch});
  }
  if(a.preview)return {offset:0,legs};
  for(const leg of legs){
   const {hip,ankle,pitch}=leg;
   ankle[1]-=offset;
   const axis=ankle.map((v,i)=>v-hip[i]),d=Math.hypot(...axis),u=axis.map(v=>v/d);
   const along=(thigh*thigh-shin*shin+d*d)/(2*d);
   const bend=Math.sqrt(Math.max(0,thigh*thigh-along*along));
   // Project forward onto the plane normal to hip–ankle. The knee
   // always bends forward, even when backing up or changing direction.
   const outward=Math.sign(hip[0])*(fit?.075:.34)*crouch,dot=u[2]+outward*u[0];
   const pole=normalize([outward-u[0]*dot,-u[1]*dot,1-u[2]*dot]);
   leg.knee=hip.map((v,i)=>v+u[i]*along+pole[i]*bend);
   const angle=Math.atan2(.064,.128)+pitch;
   leg.toe=[ankle[0],ankle[1]-foot*Math.sin(angle),ankle[2]+foot*Math.cos(angle)];
  }
  return {offset,legs};
 }
 // Sample the gameplay clock directly. All offsets are in the same unscaled
 // weapon coordinates as weapon(), including the point held by the support hand.
 reloadPose(a){
  const gun=root.RoyaleCore.WEAPONS[a.weapon],t=1-a.reload/gun.reload;
  const phase=(start,end)=>{const u=Math.max(0,Math.min(1,(t-start)/(end-start)));return u*u*(3-2*u)};
  const pulse=(a,b,c,d)=>phase(a,b)-phase(c,d);
  const pistol=a.weapon===0,shotgun=a.weapon===2,sniper=a.weapon===3;
  const weight=pulse(0,.21,.82,1),empty=a.ammo===0;
  const action=empty||sniper;
  const latch=action?pulse(.625,.738,.838,.95):0;
  const pull=action?pulse(.738,.797,.802,.858):0;
  const bolt=pull*(pistol?.070:sniper?.155:.103);
  const tap=pulse(.56,.607,.61,.674);
  const pose={weight,bolt,tap,mag:[0,0,0],pump:0,feed:0,
   yaw:pistol?.34:shotgun?.60:.575,tilt:pistol?.29:shotgun?.065:.225,
   roll:(shotgun?.415:pistol?.38:.325)*pulse(.035,.234,.602,.783),
   contact:pulse(0,.198,action?.852:.718,1),latch};
  if(shotgun){
   // Two short feeds for a top-up, one when only one shell is missing.
   const count=Math.min(2,gun.mag-a.ammo,a.reserve);
   const cycle=(t-.128)/.51*count,u=cycle-Math.floor(cycle);
   const scoop=cycle>0&&cycle<count?Math.sin(Math.PI*u)**2:0;
   pose.feed=scoop;
   pose.shell=scoop>.085&&u>.5;
   pose.pump=pull*.13;
   pose.target=[.067+.207*scoop,-.10-.247*scoop,.113-.018*scoop];
   pose.handle=[.075,-.023,.337-pose.pump];
  }else{
   // Pull straight out of the well before taking the magazine to the belt.
   // Return along the reverse path and seat it with a short upward tap.
   const out=pulse(.198,.322,.52,.603),belt=pulse(.273,.421,.438,.545);
   pose.mag=[(pistol?.135:.192)*belt,-(pistol?.177:.135)*out-(pistol?.098:.128)*belt,-(pistol?.135:.045)*belt];
   pose.loaded=t>.428&&out>.52;
   pose.target=pose.mag.map((v,i)=>v+(pistol?[.053,-.193,-.048]:[.062,sniper?-.137:-.178,.107])[i]);
   pose.handle=pistol?[.058,.056,-.045-bolt]:[.109,.037,.087-bolt];
  }
  return pose;
 }
 firePose(a){
  if(!a.shots?.length)return null;
  const gun=FIRE_MOTION[a.weapon],age=a.shots[0].age;
  // Critically damped impulse. Sample the first few milliseconds on the
  // firing tick, then let the wrists and finally the shoulder catch up.
  const pulse=u=>u*Math.exp(1-u);
  let back=0,rise=0,body=0,drift=0;
  for(const shot of a.shots){
   const t=(shot.age+.006)/gun.peak,strength=shot.aimed?.76:1;
   const up=strength*pulse(t);
   back+=strength*pulse(t/.55);
   rise+=up;
   body+=strength*pulse(t/1.35);
   drift+=up*shot.drift;
  }
  // Preserve the tail of each round without letting a burst wind up forever.
  const limit=v=>1.85*Math.tanh(v/1.7);
  return {age,back:gun.back*limit(back),rise:gun.rise*limit(rise),
   lift:gun.lift*limit(rise),shoulder:gun.shoulder*limit(body),
   drift:gun.rise*.13*limit(drift),bolt:gun.bolt*pulse((age+.006)/.014)};
 }
 // Poses live in character space. The grip, both wrists and muzzle share
 // the same basis, so leaning the weapon never pulls it out of a hand.
 armPose(a){
  const rig=root.RoyaleHuman.rig;
  const fit=a.skin==='kim'?root.RoyaleKim?.fit:null;
  if(a.preview&&fit)return {arms:fit.previewArms()};
  if(a.preview)return {arms:[1,-1].map(side=>({
   shoulder:[side*.188,1.40,.021],elbow:[side*.265,1.155,.015],
   wrist:[side*.28,.915,.035],hand:[side*.28,.88,.04]
  }))};
  const length=([p,q])=>Math.hypot(...q.map((v,i)=>v-p[i]));
  const [upper,lower,palm]=this.armLengths??=rig.slice(1,4).map(length);
  const smooth=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
  const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const g=a.gait||{x:0,z:a.walk?3:0,phase:(a.walk||0)/(2*Math.PI),cadence:1.48};
  const speed=Math.hypot(g.x,g.z),moving=smooth(speed/3.2),run=smooth((speed-1.6)/4.4);
  const forward=g.z/(speed||1),sideways=g.x/(speed||1),air=smooth(g.air||0);
  const stride=Math.min(2.85,speed/g.cadence),contact=Math.min(.59,(.70-.455*sideways*sideways)/(stride||1));
  // Mid-stance is the swing's zero crossing. The hand trails the shoulder.
  const phase=2*Math.PI*(g.phase-contact*.5),drive=moving*(1-air);
  const push=air*(g.push||0),tuck=air*(g.tuck||0),land=g.land||0;
  const swing=drive*Math.sin(phase-.16),crossStep=sideways*swing-air*g.x*.085*(g.lead||1);
  const balance=-(g.lead||1)*(.21*air+.31*tuck+.18*push)*(.48+.105*g.z);
  const pump=forward*swing+balance;
  const lift=drive*Math.sin(2*phase-.6);
  const pistol=!a.weapon,ready=smooth(g.ready||0);
  const cycle=a.reload>0?this.reloadPose(a):null,reload=cycle?.weight||0;
  // Tuck the free arm in and keep the weapon above the bent knees.
  const crouch=a.crouch||0,aim=ready+(1-ready)*.76*crouch,carry=1-aim;
  const shot=this.firePose(a),weight=1-reload;
  const brace=(shot?.shoulder||0)*weight;
  // Point the barrel into the shot immediately, even while the arms are
  // still coming up from low carry. Hand placement keeps its own blend.
  const aligned=shot?1-smooth((shot.age-.12)/.16):0;
  const loose=carry*(1-aligned);
  const pitch=(g.pitch||0)*aim,shoulderTurn=(.021+.019*run)*(drive*Math.sin(phase+.12)*forward+balance)*(1-.83*aim);
  const shoulders=[1,-1].map(side=>[side*(fit?.shoulder??.188)+.009*crossStep*carry,
   1.40+side*.009*swing*carry+.006*lift+.014*aim+(.025*push+.014*tuck-.023*land)*(1-.8*aim)+brace*(side<0?.29:.12),
   .021+side*shoulderTurn+.027*aim-brace*(side<0?1:.45)]);
  const freeWrist=(index,armed)=>{
   const side=index? -1:1;
   const arc=armed?.50+.22*run-(.34+.23*run)*pump+.36*push+.15*tuck-.18*land:
    .14+.32*run+(.58+.42*run)*pump+.67*push+.28*tuck-.22*land;
   const reach=armed?.421-.065*run-.054*air:.484-.118*run-.075*air-.029*land;
   const flare=armed?.031*air:.116*air+.063*land;
   return add(shoulders[index],[side*(.068+.029*run+flare)+crossStep*(armed?-.053:.083),-reach*Math.cos(arc),reach*Math.sin(arc)]);
  };
  const raised=pistol?[-.078,1.373+.39*Math.sin(pitch),.450*Math.cos(pitch)]:[-.145,1.34+.21*Math.sin(pitch),.208*Math.cos(pitch)];
  const low=pistol?freeWrist(1,true):[-.166+.037*swing+.024*crossStep,1.242+.019*lift-.035*run+.083*push+.048*tuck-.052*land,.203-.039*pump-.028*tuck];
  const right=mix(low,raised,aim);
  right[1]+=crouch*(pistol?.115:.125);
  if(cycle){
   const work=[pistol?-.115:-.135,1.279+.019*cycle.tap+.009*lift,(pistol?.315:.295)-.11*cycle.bolt];
   for(let i=0;i<3;i++)right[i]+=(work[i]-right[i])*reload;
  }
  const barrelPitch=(g.pitch||0)*(1-loose),drift=(shot?.drift||0)*weight;
  if(shot){
   right[0]+=drift*.22;
   right[1]+=(shot.lift-shot.back*Math.sin(barrelPitch))*weight;
   right[2]-=shot.back*Math.cos(barrelPitch)*weight;
  }
  const yaw=(pistol?-.08+.095*pump:.42+.15*run+.135*swing+.07*crossStep)*loose*weight+(cycle?.yaw||0)*reload+drift;
  const tilt=(barrelPitch+((pistol?-.58-.15*run-.21*pump:-.20-.16*run+.065*lift)+.17*push+.085*tuck-.095*land)*loose+(shot?.rise||0))*weight+(cycle?.tilt||0)*reload;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
  const roll=(cycle?.roll||0)-drift*1.6,cr=Math.cos(roll),sr=Math.sin(roll);
  const x=[cy*cr-sy*st*sr,ct*sr,-sy*cr-cy*st*sr],z=[sy*ct,st,cy*ct],y=cross(z,x);
  const fromGrip=(dx,dy,dz)=>add(add(add(right,x,dx),y,dy),z,dz);
  // The firing hand wraps the rear grip. The other cups the pistol
  // or supports the front of the magazine well on longer weapons.
  const support=pistol?fromGrip(.103,-.020,-.006):fromGrip(.101,.008,.171);
  const hold=pistol?aim:1;
  const grasp=hold+(1-hold)*(cycle?.contact||0);
  let left=mix(freeWrist(0,false),support,hold);
  if(cycle){
   const local=mix(cycle.target,cycle.handle,cycle.latch);
   // Clear the side of the receiver when reaching up for the slide.
   local[0]+=.046*Math.sin(Math.PI*cycle.latch);
   const target=fromGrip((pistol?.044:.047)+.9*local[0],(pistol?.077:.094)+.9*local[1],(pistol?.058:.050)+.9*local[2]);
   left=mix(left,target,cycle.contact);
   left[0]+=.070*Math.sin(Math.PI*cycle.contact)*(1-hold);
  }
  const wrists=[left,right];
  // Pull the rigid assembly in if a high or low aim approaches full extension.
  const delta=add(wrists[0],shoulders[0],-1),d=Math.hypot(...delta);
  if(d>upper+lower-.005){
   const shift=delta.map(v=>v*((upper+lower-.005)/d-1));
   for(const wrist of wrists)for(let i=0;i<3;i++)wrist[i]+=shift[i];
  }
  const arms=shoulders.map((shoulder,index)=>{
   const side=index?-1:1,wrist=wrists[index],axis=add(wrist,shoulder,-1);
   const d=Math.hypot(...axis),u=axis.map(v=>v/d);
   const along=(upper*upper-lower*lower+d*d)/(2*d),bend=Math.sqrt(Math.max(0,upper*upper-along*along));
   // The elbow pole follows the swing plane, even behind the hip.
   const spread=side*(.29+.22*aim+.12*run*carry+.09*side*pump*carry+brace*(index?3:1.6));
   const pole=normalize([spread*(1-u[0]*u[0]),-u[2]-spread*u[0]*u[1],u[1]-spread*u[0]*u[2]]);
   const elbow=add(add(shoulder,u,along),pole,bend);
   const free=normalize(add(wrist,elbow,-1));
   const direction=index?z:normalize(mix(free,z,grasp));
   const hand=add(wrist,direction,palm);
   return {shoulder,elbow,wrist,hand,gripAxis:x,gripWeight:index?1:grasp};
  });
  const origin=fromGrip(pistol?.044:.047,pistol?.077:.094,pistol?.058:.050);
  const model=new Float32Array([...x,0,...y,0,...z,0,...origin,1]);
  return {arms,model,grasp,cycle,shot};
 }
 humanBones(a){
  const target=[[[0,0,0],[0,1,0]]],legs=a.legs||this.legPose(a).legs;
  const arms=a.arms||this.armPose(a).arms;
  for(const [index,{shoulder,elbow,wrist,hand}] of arms.entries()){
   const {hip,knee,ankle,toe}=legs[index];
   target.push([shoulder,elbow],[elbow,wrist],[wrist,hand],[hip,knee],[knee,ankle],[ankle,toe]);
  }
  const bones=new Float32Array(13*16);
  target.forEach(([p,q],i)=>{
   const part=i%6,arm=!a.preview&&part>=1&&part<=3;
   // The thigh and shin turn in opposite directions toward horizontal.
   // Rotate their reference axes with them to prevent a 180° skin twist.
   const leg=part===4||part===5;
   const bend=leg&&!a.preview?(part===4?2:-2)*(a.crouch||0):0;
   const frame=arm?armFrame(p,q):boneFrame(p,q,leg,bend);
   if(arm&&part===3){
    const {gripAxis,gripWeight}=arms[i===3?0:1],y=Array.from(frame.slice(4,7));
    const axis=gripAxis.map((v,k)=>frame[k]+(v-frame[k])*gripWeight);
    const z=normalize(cross(axis,y));
    frame.set(cross(y,z));frame.set(z,8);
   }
   const [ra,rb]=root.RoyaleHuman.rig[i];
   const ratio=Math.hypot(...q.map((v,k)=>v-p[k]))/Math.hypot(...rb.map((v,k)=>v-ra[k]));
   for(let k=4;k<7;k++)frame[k]*=ratio;
   bones.set(multiply(frame,arm?this.armBindInverse[i]:this.bindInverse[i]),i*16);
  });
  return bones;
 }
 // Keep the original bind-space UVs separate from the cut of the clothing.
 // The width at the neck is shared with the last ring of the portrait mesh.
 kanyeBody(){
  if(this.kanyeBodyMesh)return this.kanyeBodyMesh;
  const asset=root.RoyaleHuman,base=this.humanWholeMeshes.leather;
  const p=binaryArray(asset.variants.leather.p),n=binaryArray(asset.variants.leather.n);
  const j=binaryArray(asset.joints),w=binaryArray(asset.weights),uv=new Float32Array(p.length/3*2);
  const bell=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
  for(let i=0;i<p.length/3;i++){
   const k=i*3,x=p[k],y=p[k+1],z=p[k+2];
   let arm=0,hand=0;
   for(let q=4*i;q<4*i+4;q++){
    if([1,2,7,8].includes(j[q]))arm+=w[q];
    if([3,9].includes(j[q]))hand+=w[q];
   }
   uv[i*2]=x;uv[i*2+1]=y;
   if(y>1.49||hand>.5)continue;
   const waist=bell(y,1.104,.145)*(1-arm-hand);
   const sleeve=arm*(.51+.49*bell(y,1.205,.052));
   const cuff=bell(y,.345,.098);
   const fold=.0042*cuff*Math.sin(y*148+z*28+x*21);
   const ease=.019*waist+.005*bell(y,1.29,.115)*(1-hand)+.009*sleeve+.008*cuff+fold;
   p[k]+=ease*n[k];p[k+1]+=ease*n[k+1];p[k+2]+=ease*n[k+2]+.012*waist;
  }
  const gl=this.gl,buffers=base.buffers.slice();
  for(const [index,data] of [[0,p],[2,uv]]){
   buffers[index]=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffers[index]);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  }
  return this.kanyeBodyMesh={...base,buffers};
 }
 kanyeCollar(at,yaw){
  if(!this.kanyeCollarMesh){
   const o=meshData(),samples=72;
   // An open, double-walled leather stand collar with a rolled upper edge.
   const rows=[[1.420,.076,.051],[1.463,.089,.072],[1.515,.084,.076],[1.528,.082,.074],[1.529,.079,.071],[1.521,.076,.068],[1.436,.064,.046]];
   const point=(i,j)=>{
    const [y,rx,rz]=rows[j],t=i/samples,opening=.21+.21*Math.max(0,(y-1.406)/.123);
    const a=opening+t*(Math.PI*2-2*opening),s=Math.sin(a),c=Math.cos(a);
    const x=rx*s,z=.027+rz*c,h=y-.023*Math.pow(Math.max(c,0),4);
    const dir=j>4?-1:1,up=j===3||j===4?.85:.12;
    return [[x,h,z],normalize([s*dir,up,c*dir]),[.75-a*.008+.025,.798+(h-1.484)*.23]];
   };
   for(let i=0;i<samples;i++)for(let j=0;j<rows.length-1;j++){
    for(const [u,v]of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){
     const [p,n,uv]=point(u,v);o.p.push(...p);o.n.push(...n);o.uv.push(...uv);
    }
   }
   this.kanyeCollarMesh=this.mesh(o);
  }
  this.draw(this.kanyeCollarMesh,pose(...at(0,0,0),1,1,1,yaw),[1,1,1,1],this.wardrobeMaps.kanye,1,.25);
 }
 drawHumanBody(a,look,coat,pants,skin,boot,coatTexture,pantsTexture,coatGloss){
  const style=look.outfit==='sport'?'sport':look.outfit.includes('suit')?'tailored':(look.outfit==='leather'||look.outfit==='armor')?'leather':'sweatshirt',meshes=this.humanMeshes[style];
  this.gl.uniformMatrix4fv(this.loc.uBones,false,this.humanBones(a));this.gl.uniform1f(this.loc.uBodyWidth,look.coatWidth/.24);
  const model=pose(a.x,a.y,a.z,1,1,1,a.yaw);this.gl.uniform1f(this.loc.uOutfit,style==='tailored'?1:style==='leather'?2:3);
  if(look.id==='vader'){root.RoyaleVader.draw(this,a,model);return}
  if(look.id==='stormtrooper'){root.RoyaleStormtrooper.draw(this,model);return}
  if(look.id==='kim'){root.RoyaleKim.draw(this,a,model);return}
  if(look.id==='kendrick'){root.RoyaleKendrick.draw(this,a,model);return}
  if(look.id==='drake'){root.RoyaleDrake.draw(this,a,model);return}
  if(look.id==='maul'){root.RoyaleMaul.draw(this,a,model);return}
  const wardrobe=this.wardrobeMaps?.[look.id];
  if(look.id==='kanye'&&wardrobe){
   this.gl.uniform1f(this.loc.uOutfit,5);
   this.draw(this.kanyeBody(),model,[1,1,1,1],wardrobe,4,.29);return;
  }
  if(look.id==='han'&&!wardrobe){
   this.gl.uniform1f(this.loc.uOutfit,4);
   this.draw(this.hanBody(),model,[1,1,1,1],this.referenceWardrobe(look),4,.115);return;
  }
  if(!wardrobe&&look.multiViewFace){const map=this.referenceWardrobe(look);this.draw(this.humanWholeMeshes[style],model,[1,1,1,1],map,4,look.outfit==='armor'?.42:.08);return}
  if(wardrobe){this.draw(this.humanWholeMeshes[style],model,[1,1,1,1],wardrobe,4,look.outfit==='gold-suit'?.42:look.outfit==='leather'?.27:.055);return}
  for(const [part,color,texture,gloss]of [['coat',coat,coatTexture,coatGloss],['pants',pants,pantsTexture,0],['skin',skin,this.white,.07],['shoes',boot,this.fabric,.1]]){this.gl.uniform1f(this.loc.uGarment,part==='coat'?1:part==='pants'?2:0);this.draw(meshes[part],model,wardrobe?(part==='skin'?skin:[1,1,1,1]):color,wardrobe||texture,wardrobe?4:part==='skin'?0:1,gloss);}

 }

 makeCity(){
  this.cityAtlas=this.texture(cityAtlas());this.roofSurface=this.texture(roofSurface());
  this.roofKits=[0,1,2].map(style=>this.mesh(roofFittings(style)));
  const car=carGeometry();
  this.carModel={paint:this.mesh(car.paint),glass:this.mesh(car.glass),trim:this.mesh(car.trim)};
  const groups=[meshData(),meshData(),meshData()],roof=meshData();for(const b of this.world.blocks){const o=groups[b.style],x=b.x-7,z=b.z-7,h=b.h,u=14/12,v=h/12;quad(o,[x,0,z],[x+14,0,z],[x+14,h,z],[x,h,z],u,v);quad(o,[x+14,0,z+14],[x,0,z+14],[x,h,z+14],[x+14,h,z+14],u,v);quad(o,[x+14,0,z],[x+14,0,z+14],[x+14,h,z+14],[x+14,h,z],u,v);quad(o,[x,0,z+14],[x,0,z],[x,h,z],[x,h,z+14],u,v);const corners=[[x,h,z],[x+14,h,z],[x+14,h,z+14],[x,h,z+14]];
   const start=(b.id+b.style)%4;
   quad(roof,...corners.slice(start),...corners.slice(0,start))}for(const o of [...groups,roof])o.n=o.n.map(v=>-v);this.city=groups.map(o=>this.mesh(o));this.roofs=this.mesh(roof);const ground=meshData();quad(ground,[0,0,0],[1024,0,0],[1024,0,1024],[0,0,1024]);ground.n=ground.n.map(v=>-v);this.ground=this.mesh(ground)}
 draw(mesh,model=this.identity,color=[1,1,1,1],texture=this.white,mode=0,gloss=0){const gl=this.gl;if(this.groupMatrix)model=multiply(this.groupMatrix,model);gl.uniformMatrix4fv(this.loc.uModel,false,model);gl.uniform4fv(this.loc.uColor,color);gl.uniform1f(this.loc.uMode,mode);gl.uniform1f(this.loc.uGloss,gloss);gl.uniform1f(this.loc.uSkinned,mesh.buffers.length===5?1:0);gl.bindTexture(gl.TEXTURE_2D,texture);for(let i=0;i<5;i++){if(mesh.buffers[i]){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[i]);gl.enableVertexAttribArray(this.attrs[i]);gl.vertexAttribPointer(this.attrs[i],i===2?2:i>2?4:3,gl.FLOAT,false,0,0)}else{gl.disableVertexAttribArray(this.attrs[i]);gl.vertexAttrib4f(this.attrs[i],0,0,0,0)}}if(mesh.indexBuffer){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indexBuffer);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0)}else gl.drawArrays(gl.TRIANGLES,0,mesh.count)}

 box(x,y,z,w,h,d,color,yaw=0,texture=null,gloss=0){this.draw(this.cube,pose(x,y,z,w,h,d,yaw),color,texture||this.white,texture?1:0,gloss)}
 ellipsoid(x,y,z,w,h,d,color,yaw=0,texture=null,gloss=0){this.draw(this.sphere,pose(x,y,z,w,h,d,yaw),color,texture||this.white,texture?1:0,gloss)}
 limb(a,b,r,color,texture=null,rounded=false,emissive=false){const delta=b.map((v,i)=>v-a[i]),len=Math.hypot(...delta),y=normalize(delta),x=normalize(cross(Math.abs(y[2])>.95?[1,0,0]:[0,0,1],y)),z=cross(x,y),m=new Float32Array([x[0]*r,x[1]*r,x[2]*r,0,y[0]*len*(rounded?.5:1),y[1]*len*(rounded?.5:1),y[2]*len*(rounded?.5:1),0,z[0]*r,z[1]*r,z[2]*r,0,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,1]);this.draw(rounded?this.sphere:this.cylinder,m,color,texture||this.white,emissive?7:texture?1:0)}
 weapon(at,yaw,kind,scale=1,cycle=null,shot=null){
  const metal=[.82,.85,.85,1],black=[.12,.13,.13,1],steel=[.39,.43,.45,1],brass=[.94,.66,.24,1];
  const part=(x,y,z,w,h,d,c=metal,t=this.metal)=>this.box(...at(x*scale,y*scale,z*scale),w*scale,h*scale,d*scale,c,yaw,t,.52);
  const [mx,my,mz]=cycle?.mag||[0,0,0],bolt=(cycle?.bolt||0)+(shot?.bolt||0);
  if(kind===0){
   part(0,.035,.12-bolt,.075,.09,.26);
   if(shot?.bolt>.001)part(0,.035,.25-bolt/2,.045,.045,bolt,steel);
   part(0,-.085,.025,.065,.18,.085,black);
   part(0,.087,.025-bolt,.04,.018,.02,black);
   part(0,.087,.235-bolt,.025,.018,.02,black);
   part(0,-.025,.14,.065,.015,.1,black);
   part(mx,my-.121,mz+.025,.053,.141,.069,steel);
   part(mx,my-.192,mz+.025,.073,.018,.086,black);
   if(cycle?.loaded)part(mx,my-.047,mz+.025,.021,.015,.056,brass,null);
   return;
  }
  part(0,.035,.15,.105,.15,.45);
  part(0,-.115,.035,.075,.20,.10,black);
  part(0,.015,-.20,.12,.13,.28,[.19,.2,.18,1]);
  if(kind===2){
   const feed=cycle?.feed||0,pump=cycle?.pump||0;
   part(0,-.035,.316,.065,.066,.52,black);
   part(0,-.006,.474-pump,.099,.111,.27,[.6,.47,.29,1],this.wood);
   if(cycle?.shell){
    const x=.207*feed,y=-.081-.247*feed,z=.202-.018*feed;
    part(x,y,z,.041,.041,.108,[.78,.09,.045,1],null);
    part(x,y,z-.054,.045,.045,.018,brass,null);
   }
  }else{
   const h=kind===3?.145:kind===4?.266:.23,d=kind===4?.094:.15;
   part(mx,my-.035-h/2,mz+.18,.075,h,d,black);
   part(mx,my-.035-h,mz+.18,.080,.016,d+.004,steel);
   if(cycle?.loaded)part(mx,my-.031,mz+.18,.025,.019,d*.86,brass,null);
   part(.078,.039,.159-bolt,.079,.031,.034,steel);
  }
  part(0,.035,.52,kind===2?.05:.085,kind===2?.05:.085,.34,kind===2?steel:[.22,.25,.23,1]);
  part(0,.04,.77,.045,.045,.32);part(0,.084,.76,.045,.053,.025,black);
  if(kind===3){part(0,.119,.22,.046,.048,.161,steel);part(0,.17,.22,.07,.07,.34,black);part(0,.22,.17,.05,.05,.05)}
 }
 skinTextures(){
  if(this.skinMaterials)return this.skinMaterials;
  const gold=this.makeCanvas('#b6a170'),g=gold.getContext('2d');
  for(let y=0;y<64;y+=4)for(let x=0;x<64;x+=4){const n=Math.sin(x*13+y*7)*.5+.5;g.strokeStyle=n>.5?'#77623a':'#d7c58c';g.lineWidth=.5;g.strokeRect(x+(y%8?2:0),y,3.8,3.8);g.fillStyle='rgba(239,221,157,'+(.03+n*.12)+')';g.fillRect(x+1,y+1,2,1)}
  const badge=this.makeCanvas('#111314'),b=badge.getContext('2d');b.fillStyle='#deded9';b.font='bold 31px Georgia';b.textAlign='center';b.fillText('NY',32,44);
  this.skinMaterials={gold:this.texture(gold),cap:this.texture(badge)};return this.skinMaterials;
 }
 skinHair(at,yaw,look){
  const hair=look.hair;
  if(look.hairStyle==='hood'){this.ellipsoid(...at(0,1.72,-.09),.19,.24,.17,[.18,.21,.21,1],yaw,this.fabric)}
  else if(look.hairStyle==='beanie'){this.ellipsoid(...at(0,1.8,-.025),.154,.115,.16,[.09,.105,.105,1],yaw,this.fabric);this.box(...at(0,1.75,.12),.28,.04,.025,[.10,.115,.115,1],yaw)}
  else if(look.hairStyle==='cap'){
   this.ellipsoid(...at(0,1.79,-.025),.151,.105,.15,[.055,.061,.061,1],yaw);
   this.ellipsoid(...at(0,1.755,.13),.16,.012,.16,[.04,.045,.045,1],yaw);
   this.box(...at(0,1.804,.12),.11,.07,.009,[1,1,1,1],yaw,this.skinTextures().cap);
  }else if(look.hairStyle==='afro'){
   if(!this.afroMesh){const data=sphereData();for(let i=0;i<data.p.length;i+=3){const x=data.p[i],y=data.p[i+1],z=data.p[i+2],noise=1+.025*Math.sin(x*63+z*37)*Math.sin(y*71-z*29);data.p[i]*=noise;data.p[i+1]*=noise;data.p[i+2]*=noise}this.afroMesh=this.mesh(data)}
   this.draw(this.afroMesh,pose(...at(0,1.85,-.03),.182,.135,.16,yaw),hair,this.fabric,1);
  }else if(look.hairStyle!=='shaved'){
   this.ellipsoid(...at(0,look.hairStyle==='buzz'?1.79:1.77,-.018),look.headWidth+.002,look.hairStyle==='buzz'?.07:.083,.145,hair,yaw);
  }
 }
 jacketHem(at,yaw,look,texture){
  if(!this.jacketMesh){const o=meshData(),rows=[[.84,.216,.151],[.94,.213,.153],[1.025,.196,.151]],n=40;const v=(i,r)=>{const a=.15+i/n*(Math.PI*2-.3),[y,w,d]=rows[r];return[Math.sin(a)*w,y,Math.cos(a)*d]};
   for(let r=0;r<2;r++)for(let i=0;i<n;i++)quad(o,v(i,r),v(i+1,r),v(i+1,r+1),v(i,r+1),.2,.3);
   // Averaged radial normals keep the tailored hem smooth across its panels.
   for(let i=0;i<o.p.length;i+=3){const n=normalize([o.p[i]/.216,.1,o.p[i+2]/.151]);o.n.splice(i,3,...n)}o.uv=[];for(let i=0;i<o.p.length;i+=3)o.uv.push(o.p[i]*4+o.p[i+2]*2,o.p[i+1]*4);this.jacketMesh=this.mesh(o)}
  this.draw(this.jacketMesh,pose(...at(0,0,0),look.coatWidth/.24,1,1,yaw),this.wardrobeMaps?.[look.id]?[1,1,1,1]:look.coat,this.wardrobeMaps?.[look.id]||texture,this.wardrobeMaps?.[look.id]?4:1,look.outfit==='gold-suit'?.5:.06);
 }

 skinDetails(at,yaw,look,coatTexture){
  if(look.id==='stormtrooper'||this.wardrobeMaps?.[look.id]||look.multiViewFace)return;
  const dark=[.055,.055,.05,1],silver=[.65,.67,.64,1],gold=[.8,.66,.35,1];
  this.draw(this.cylinder,pose(...at(0,1.489,.012),.079,look.outfit==='leather'?.038:.025,.075,yaw),look.outfit.includes('suit')?dark:look.coat,coatTexture,1);
  if(look.outfit==='gold-suit'||look.outfit==='red-suit'){
   this.box(...at(0,1.32,.176),.13,.27,.012,dark,yaw);this.jacketHem(at,yaw,look,coatTexture);
   for(const side of [-1,1]){
    const o=meshData();quad(o,[side*.025,1.40,.205],[side*.12,1.46,.155],[side*.165,1.31,.197],[side*.045,1.10,.195]);
    // Reuse the two tailored lapel meshes across frames and poses.
    const key='lapel'+side;if(!this.skinMeshes)this.skinMeshes={};if(!this.skinMeshes[key])this.skinMeshes[key]=this.mesh(o);
    this.draw(this.skinMeshes[key],pose(...at(0,0,0),1,1,1,yaw),look.coat,coatTexture,1,look.outfit==='gold-suit'?.62:.08);
    
   }
   this.ellipsoid(...at(.025,1.075,.18),.013,.013,.008,look.outfit==='gold-suit'?gold:dark,yaw);
   if(look.tie){this.box(...at(0,1.29,.189),.035,.25,.013,dark,yaw);this.ellipsoid(...at(0,1.435,.17),.025,.025,.02,dark,yaw);this.box(...at(.13,1.325,.17),.065,.017,.018,dark,yaw)}
  }
  if(look.outfit==='leather'){
   this.box(...at(0,1.24,.166),.012,.35,.012,silver,yaw,null,.6);
   this.box(...at(.01,1.38,.18),.025,.035,.01,silver,yaw,null,.6);
   for(const side of [-1,1]){this.box(...at(side*.10,1.29,.16),.10,.01,.025,[.36,.37,.35,1],yaw);this.box(...at(side*.11,1.40,.10),.095,.10,.045,look.coat,yaw,this.metal,.3)}
  }
  if(look.necklace){
   const metal=look.necklace==='gold'?gold:silver;
   const chain=[];for(let i=0;i<=12;i++){const t=i/12;chain.push(at((t-.5)*.24,1.43-Math.sin(t*Math.PI)*.24,.17+Math.sin(t*Math.PI)*.02))}
   for(let i=1;i<chain.length;i++)this.limb(chain[i-1],chain[i],.006,metal);
   if(look.necklace==='gold'){this.ellipsoid(...at(0,1.165,.21),.045,.053,.012,silver,yaw,null,.8);this.ellipsoid(...at(0,1.165,.224),.032,.04,.008,[.13,.37,.57,1],yaw,null,.6);this.box(...at(0,1.165,.235),.008,.052,.006,gold,yaw)}else this.box(...at(0,1.16,.20),.025,.045,.012,silver,yaw,null,.7);
  }
 }
 faceAccessories(at,yaw,look,textured=false){
  const dark=[.055,.055,.05,1],silver=[.65,.67,.64,1];
  if(!textured&&look.mustache){this.box(...at(0,1.60,.14),.07,.014,.015,[.12,.09,.065,1],yaw)}
  if(!textured&&look.beard==='goatee')this.ellipsoid(...at(0,1.535,.10),.04,.033,.019,[.11,.085,.065,1],yaw);
  if(!textured&&look.beard==='short'){this.ellipsoid(...at(0,1.542,.087),.065,.025,.035,[.16,.11,.08,1],yaw);for(const side of [-1,1])this.box(...at(side*.09,1.56,.075),.027,.04,.02,[.16,.11,.08,1],yaw)}
  if(look.glasses){
   const square=look.glasses==='square',rim=square?dark:silver;
   for(const side of [-1,1]){
    if(square){this.box(...at(side*.063,1.70,.151),.107,.071,.016,rim,yaw,null,.5);this.box(...at(side*.063,1.70,.162),.086,.052,.009,[.12,.075,.05,1],yaw,null,.85)}
    else{this.ellipsoid(...at(side*.052,1.70,.15),.049,.037,.012,rim,yaw,null,.75);this.ellipsoid(...at(side*.052,1.70,.162),.041,.029,.008,[.035,.046,.048,1],yaw,null,.85)}
    this.box(...at(side*(square?.115:.103),1.70,.08),.009,.012,.14,rim,yaw,null,.5);
   }
   this.box(...at(0,1.707,.16),.034,.009,.012,rim,yaw,null,.5);
  }
 }
 character(a,player){
  const yaw=a.yaw,s=Math.sin(yaw),c=Math.cos(yaw),at=(x,y,z)=>[a.x+x*c+z*s,a.y+y,a.z-x*s+z*c];
  const look=root.RoyaleSkins.get(a.skin);
  const coat=look.coat,denim=look.pants,skin=look.skin,boot=look.outfit==='field'?[.16,.145,.12,1]:[.045,.048,.045,1],coatTexture=look.outfit==='gold-suit'?this.skinTextures().gold:look.outfit==='leather'?this.metal:look.outfit==='field'?this.fabric:(this.cotton||this.fabric),pantsTexture=look.outfit==='gold-suit'?this.skinTextures().gold:look.outfit.includes('suit')?(this.cotton||this.fabric):this.denim,coatGloss=look.outfit==='gold-suit'?.6:look.outfit==='leather'?.3:0;

  const width=look.coatWidth/.24,{offset,legs}=this.legPose(a,width);
  const {arms,model,grasp,cycle,shot}=this.armPose(a);
  a={...a,y:a.y+offset,legs,arms,offset};
  if(this.shadowPass){
   // Keep the projected shadow below thin soles.
   if(look.id==='kim'||look.id==='stormtrooper')this.gl.uniform1f(this.loc.uShadow,2);
   this.ellipsoid(...at(0,1.18,0),.25,.36,.18,[1,1,1,1],yaw);this.ellipsoid(...at(0,1.66,0),.14,.19,.15,[1,1,1,1],yaw);
   const joint=([x,y,z])=>at(x*width,y,z);
   for(const {hip,knee,ankle,toe} of legs){
    this.limb(joint(hip),joint(knee),.10,[1,1,1,1]);
    this.limb(joint(knee),joint(ankle),.078,[1,1,1,1]);
    this.limb(joint(ankle),joint(toe),.066,[1,1,1,1]);
   }
   for(const {shoulder,elbow,wrist} of arms){
    this.limb(joint(shoulder),joint(elbow),.071,[1,1,1,1]);
    this.limb(joint(elbow),at(...wrist),.055,[1,1,1,1]);
   }
   if(look.id==='kim'||look.id==='stormtrooper')this.gl.uniform1f(this.loc.uShadow,1);
   return;
  }
  this.gl.uniform2f(this.loc.uGrip,a.preview?0:.60+.40*grasp,a.preview?0:1);
  this.gl.uniform1f(this.loc.uFigure,1);if(a.preview)this.gl.uniform1f(this.loc.uFill,.8);
  this.drawHumanBody(a,look,coat,denim,skin,boot,coatTexture,pantsTexture,coatGloss);
  if(look.id!=='maul'&&look.id!=='drake'&&look.id!=='kendrick'&&look.id!=='kim'&&look.id!=='stormtrooper')this.humanHead(a,at,yaw,look,true);
  if(look.bag){
  // Rounded pack, fabric pockets, zipper, webbing and metal buckles.
  this.ellipsoid(...at(0,1.18,-.22),.18,.245,.12,[.63,.69,.58,1],yaw,this.fabric);
  this.box(...at(0,1.15,-.30),.29,.34,.10,[.62,.68,.57,1],yaw,this.fabric);
  this.box(...at(0,1.19,-.36),.022,.32,.015,[.14,.16,.12,1],yaw);
  this.box(...at(0,1.27,-.37),.055,.025,.012,[.35,.37,.31,1],yaw,null,.4);
  for(const side of [-1,1]){
   this.limb(at(side*.20,1.43,-.13),at(side*.14,.98,-.19),.021,[.13,.16,.11,1]);
   this.box(...at(side*.18,1.07,-.32),.036,.10,.035,[.16,.18,.12,1],yaw);
   this.box(...at(side*.18,1.04,-.35),.043,.035,.012,[.37,.38,.30,1],yaw,null,.35);
  }
  }
  if(look.id==='kanye'&&this.wardrobeMaps.kanye)this.kanyeCollar(at,yaw);
  this.skinDetails(at,yaw,look,coatTexture);
  if(look.multiViewFace)this.referenceDetails(a,at,yaw,look);
  if(!a.preview){
   this.groupMatrix=multiply(pose(a.x,a.y,a.z,1,1,1,yaw),model);
   try{
    this.weapon((x,y,z)=>[x,y,z],0,a.weapon,.9,cycle,shot);
    if(a.flash>0&&shot){
     const m=this.groupMatrix,tip=(a.weapon===0?.25:.93)*.9,bore=(a.weapon===0?.035:.04)*.9;
     const flame=Math.max(0,1-shot.age/.055)*(a.weapon===2?1.35:a.weapon===0?.83:1);
     if(flame>0){
      const start=[0,bore,tip];
      this.limb(start,[0,bore,tip+.18*flame],.020*flame,[1,.97,.78,1],null,true,true);
      for(const s of [-1,1])this.limb(start,[s*.026*flame,bore+s*.042*flame,tip+(.09+s*.015)*flame],.012*flame,[1,.72,.26,.86],null,true,true);
      this.limb(start,[0,bore,tip+.13*flame],.045*flame,[1,.49,.09,.28],null,true,true);
     }
     this.muzzles[a.id]=[0,1,2].map(i=>m[12+i]+bore*m[4+i]+tip*m[8+i]);
    }
   }finally{this.groupMatrix=null}
  }
  if(a.preview)this.gl.uniform1f(this.loc.uFill,0);this.gl.uniform1f(this.loc.uFigure,0);
 }
 car(e){
  const model=pose(e.x,e.y,e.z),{paint,glass,trim}=this.carModel;
  if(this.shadowPass){this.draw(paint,model);return}
  this.draw(paint,model,carPaints[e.id%carPaints.length],this.white,-2,.68);
  this.draw(glass,model,[1,1,1,1],this.white,-1,.87);
  this.draw(trim,model,[1,1,1,1],this.cityAtlas,1,.165);
 }
 prop(e){
  if(e.type==='car'){this.car(e);return}
  if(e.type==='crate'){
   this.box(e.x,.5,e.z,1,1,1,[.9,.88,.81,1],0,this.wood);
   for(const side of [-1,1]){this.box(e.x+side*.4,.5,e.z,.07,1.02,1.02,[.50,.43,.31,1],0,this.wood);this.box(e.x,.5,e.z+side*.4,1.02,1.02,.06,[.50,.43,.31,1],0,this.wood)}return;
  }
  this.limb([e.x,.02,e.z],[e.x,4.6,e.z],.17,[.31,.25,.17,1],this.wood);
  for(let i=0;i<6;i++){
   const angle=i*2.4,r=i===5?0:1.0,px=e.x+Math.cos(angle)*r,pz=e.z+Math.sin(angle)*r,py=3.8+(i%3)*.65;
   if(i<4)this.limb([e.x,2.1,e.z],[px,py-.4,pz],.065,[.25,.22,.14,1],this.wood);
   this.ellipsoid(px,py,pz,1.15,1.25,1.05,[.16+i*.009,.235+i*.008,.13+i*.005,1]);
  }
 }
 lootItem(e,time){
  if(e.type==='chest'){
   const {x,y,z}=e,iron=[.43,.46,.48,1],brass=[1,.72,.24,1];
   if(this.shadowPass){this.box(x,y+.37,z,1.1,.74,.7,iron);return}
   this.box(x,y+.265,z,1.06,.49,.66,[.95,.84,.68,1],0,this.wood);
   this.box(x,y+.635,z,1.08,.18,.68,[1,.91,.74,1],0,this.wood);
   this.box(x,y+.035,z,1.1,.07,.70,iron,0,this.metal,.45);
   this.box(x,y+.525,z,1.1,.055,.70,iron,0,this.metal,.45);
   this.box(x,y+.54,z,1.105,.016,.705,brass,0,null,.6);
   for(const side of [-1,1])this.box(x+side*.405,y+.38,z,.085,.72,.714,iron,0,this.metal,.5);
   this.box(x,y+.51,z+.363,.16,.22,.04,iron,0,this.metal,.5);
   this.box(x,y+.475,z+.39,.125,.11,.045,brass,0,null,.65);
   this.box(x,y+.48,z+.415,.022,.045,.009,[.12,.09,.05,1]);
   return;
  }
  const y=e.y+.03,at=(x,yy,z)=>[e.x+x,y+yy,e.z+z],yaw=(e.id%5)*.8;
  if(e.type==='weapon')this.weapon((x,yy,z)=>{const s=Math.sin(yaw),c=Math.cos(yaw);return at(x*c+z*s,yy+.15,-x*s+z*c)},yaw,e.kind,.85);
  else if(e.type==='wood')for(let i=0;i<3;i++)this.limb(at(-.18+i*.16,.10,-.30),at(-.18+i*.16,.10,.30),.075,[.85,.78,.65,1],this.wood);
  else if(e.type==='smoke')this.smokeGrenade({x:e.x,y:y+.13,z:e.z,vx:Math.sin(yaw),vz:Math.cos(yaw),fuse:0});
  else if(e.type==='shield'){
   this.limb(at(0,.02,0),at(0,.30,0),.095,[.25,.36,.42,1],this.metal);
   this.box(...at(0,.30,0),.11,.05,.11,[.25,.27,.25,1]);this.box(...at(0,.17,-.096),.13,.13,.012,[.51,.64,.68,1]);
  }else if(e.type==='health'){
   this.box(...at(0,.13,0),.35,.23,.25,[.82,.79,.68,1],0,this.fabric);
   this.box(...at(0,.255,0),.18,.018,.055,[.58,.12,.10,1]);this.box(...at(0,.255,0),.055,.018,.18,[.58,.12,.10,1]);
  }else{
   this.box(...at(0,.10,0),.24,.18,.18,[.3,.32,.24,1],0,this.metal);
   for(let i=0;i<4;i++)this.limb(at(-.075+i*.05,.20,-.04),at(-.075+i*.05,.20,.07),.016,[.63,.48,.22,1]);
  }
  if(!this.shadowPass){const colors=[[.5,.55,.5,.13],[.28,.50,.32,.13],[.28,.43,.64,.13],[.50,.31,.59,.13]];this.gl.depthMask(false);this.box(e.x,e.y+.025,e.z,.55,.012,.55,colors[e.rarity||0]);this.gl.depthMask(true)}
 }
 entrance(b){
  const z=b.z-7.025;
  this.box(b.x,.99,z,1.04,1.98,.08,[.21,.23,.22,1]);this.box(b.x,1.10,z-.045,.84,1.60,.025,[.16,.21,.23,1],0,null,.45);
  this.box(b.x,1.98,z-.04,1.2,.09,.13,[.40,.40,.35,1]);this.box(b.x+.30,.94,z-.07,.035,.23,.025,[.57,.57,.49,1],0,null,.8);
  this.box(b.x,.055,z-.25,1.3,.11,.5,[.46,.46,.41,1]);
 }
 build(b,ghost=false){const color=ghost?(b.valid?[.35,.85,.7,.42]:[1,.25,.2,.42]):[1,1,1,1];if(ghost)this.gl.depthMask(false);if(b.type==='wall'){this.box(b.x,b.y+1.5,b.z,b.w,3,b.d,color,0,ghost?null:this.wood);if(!ghost)for(const side of [-1,1]){const across=b.w>b.d;this.box(b.x+(across?side*1.7:0),b.y+1.5,b.z+(across?0:side*1.7),.12,3,.12,[.4,.28,.16,1])}}else if(b.type==='floor')this.box(b.x,b.y-.07,b.z,4,.14,4,color,0,ghost?null:this.wood);else{this.draw(this.ramp,pose(b.x,b.y,b.z,1,1,1,b.rot),color,ghost?this.white:this.wood,ghost?0:1);if(!ghost){const s=Math.sin(b.rot),c=Math.cos(b.rot);for(const side of [-1,1])this.box(b.x+side*1.7*c+1.8*s,b.y+1.4,b.z-side*1.7*s+1.8*c,.12,2.8,.12,[.4,.28,.16,1])}}if(ghost)this.gl.depthMask(true)}
 storm(zone){const key=zone.r.toFixed(1)+':'+zone.x.toFixed(1)+':'+zone.z.toFixed(1);if(key!==this.zoneKey){if(this.stormMesh)for(const b of this.stormMesh.buffers)this.gl.deleteBuffer(b);const o=meshData();for(let i=0;i<96;i++){const a=i/96*Math.PI*2,b=(i+1)/96*Math.PI*2;quad(o,[zone.x+Math.sin(a)*zone.r,.1,zone.z+Math.cos(a)*zone.r],[zone.x+Math.sin(b)*zone.r,.1,zone.z+Math.cos(b)*zone.r],[zone.x+Math.sin(b)*zone.r,40,zone.z+Math.cos(b)*zone.r],[zone.x+Math.sin(a)*zone.r,40,zone.z+Math.cos(a)*zone.r])}this.stormMesh=this.mesh(o);this.zoneKey=key}this.gl.depthMask(false);this.draw(this.stormMesh,this.identity,[.45,.24,.8,.19]);this.gl.depthMask(true)}
 smokeGrenade(g){
  const yaw=Math.atan2(g.vx,g.vz),angle=g.fuse*11;
  const axis=[Math.sin(yaw)*Math.sin(angle),Math.cos(angle),Math.cos(yaw)*Math.sin(angle)];
  const at=t=>[g.x+t*axis[0],g.y+t*axis[1],g.z+t*axis[2]];
  this.limb(at(-.13),at(.11),.083,[.29,.34,.32,1],this.metal);
  this.limb(at(-.065),at(.005),.086,[.36,.88,.25,1]);
  this.limb(at(.11),at(.155),.052,[.13,.15,.16,1],this.metal);
  this.box(...at(.16),.14,.033,.052,[.57,.61,.59,1],yaw,this.metal,.6);
 }
 smokeClouds(match,camera){
  if(!match.smokes?.length)return;
  const puffs=[];
  let veil=0;
  for(const s of match.smokes){
   const age=match.time-s.start,fade=Math.min(1,age*2,s.expires-match.time);
   const dx=camera.x-s.x,dz=camera.z-s.z;
   if(fade<=0||dx*dx+dz*dz>10000)continue;
   const growth=1-Math.pow(1-Math.min(1,age*2),2),r=s.radius*growth;
   const puff=(x,y,z,w,h,shade,alpha)=>{
    const depth=(x-camera.x)*camera.dx+(y-camera.y)*camera.dy+(z-camera.z)*camera.dz;
    if(depth>-Math.max(w,h))puffs.push({depth,model:pose(x,y,z,w,h,w),color:[shade,shade+.018,shade+.028,alpha*fade]});
   };
   puff(s.x,s.y+1.65*growth,s.z,r*.94,2.7*growth,.56,.88);
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4+age*.038+s.x,roll=Math.sin(age*.86+i*2.4+s.z);
    const d=r*(.54+.035*roll);
    puff(s.x+d*Math.cos(a),s.y+growth*(1.76+.26*roll),s.z+d*Math.sin(a),
     r*(.48+.034*roll),growth*(2.45+.21*roll),.58+.035*roll,.61);
   }
   // Objects nearer than the exit surface still need haze when the eye is inside.
   const inside=Math.min(r-Math.hypot(dx,dz),camera.y-s.y,s.y+4.5*growth-camera.y);
   veil=Math.max(veil,fade*Math.min(1,inside));
  }
  if(!puffs.length&&!veil)return;
  puffs.sort((a,b)=>b.depth-a.depth);
  this.gl.depthMask(false);
  try{
   for(const p of puffs)this.draw(this.sphere,p.model,p.color,this.white,-3);
   if(veil)this.draw(this.sphere,pose(camera.x,camera.y,camera.z,.5,.5,.5),[.57,.59,.6,.86*veil],this.white,7);
  }finally{this.gl.depthMask(true)}
 }
 botLabels(match,camera,vp,actors){
  if(!this.labelLayer){
   this.labelLayer=document.createElement('div');this.labelLayer.className='bot-labels';this.labelLayer.setAttribute('aria-hidden','true');
   this.canvas.parentElement.append(this.labelLayer);this.labelNodes=new Map();
  }
  const active=(match.phase==='play'||camera.spectating!=null)&&!match.player.preview;
  this.labelLayer.hidden=!active;if(!active){document.getElementById('teamMarker')?.classList.add('hidden');return}
  const visible=new Set(),width=this.canvas.clientWidth,height=this.canvas.clientHeight;
  const occupied=match.mode==='training'?['trainingControls','tacticalControls','radar'].map(id=>document.getElementById(id)?.getBoundingClientRect()).filter(r=>r?.width&&r?.height).map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom})):[];
  for(const a of actors){
   if(!a.id||!a.alive||(camera.spectating!=null&&a.id!==camera.spectating))continue;
   const crouch=a.crouch||0,head=a.y+1.65-.62*crouch;
   const x=a.x,y=a.y+(a.skin==='chewbacca'?2.38:2.10)-.65*crouch,z=a.z;
   const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];if(w<=0)continue;
   const nx=(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/w,ny=(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/w,nz=(vp[2]*x+vp[6]*y+vp[10]*z+vp[14])/w;
   if(Math.abs(nx)>1||Math.abs(ny)>1||nz<-1||nz>1)continue;
   const dx=x-camera.x,dy=head-camera.y,dz=z-camera.z,d=Math.hypot(dx,dy,dz);
   if(match.smokeBlocks?.(camera,{x,y:head,z}))continue;
   if(match.trace(camera,{x:dx/d,y:dy/d,z:dz/d},d,null,false).type!=='none')continue;
   let node=this.labelNodes.get(a.id);
   if(!node){
    node=document.createElement('span');node.className='bot-name';node.dataset.actorId=a.id;
    node.caption=document.createElement('span');node.caption.className='bot-caption';node.append(node.caption);
    for(const stat of ['health','shield']){const track=document.createElement('span');track.className='bot-bar bot-'+stat;const fill=document.createElement('i');track.append(fill);node.append(track);node[stat+'Fill']=fill}
    this.labelLayer.append(node);this.labelNodes.set(a.id,node);
   }
   const ally=match.sameTeam(a,match.player);node.classList.toggle('ally',ally);const protectedActor=match.protectionRemaining(a)>0;node.classList.toggle('protected',protectedActor);node.caption.textContent=(protectedActor?'◈ ':ally?'◆ ':'')+(a.name||root.RoyaleSkins.get(a.skin).name)+(a.trainingTarget?' · '+Math.round(Math.hypot(a.x-match.player.x,a.z-match.player.z))+' m':'');
   node.healthFill.style.width=Math.max(0,Math.min(100,a.hp))+'%';
   node.shieldFill.style.width=Math.max(0,Math.min(100,a.shield))+'%';
   node.classList.toggle('training-target',!!a.trainingTarget);node.hidden=false;
   let px=this.canvas.offsetLeft+(nx+1)*width/2,py=this.canvas.offsetTop+(1-ny)*height/2;
   if(a.trainingTarget){
    const w=node.offsetWidth,h=node.offsetHeight,originX=px,originY=py;let placed=false;
    for(const dy of [0,-32,32,-64,64,-96,96]){
     for(const dx of [0,-120,120]){
      const x=Math.max(w/2+6,Math.min(width-w/2-6,originX+dx)),y=originY+dy,rect={left:x-w/2,right:x+w/2,top:y-h,bottom:y};
      if(rect.top<65||rect.bottom>height-100||occupied.some(r=>rect.left<r.right+4&&rect.right>r.left-4&&rect.top<r.bottom+4&&rect.bottom>r.top-4))continue;
      px=x;py=y;occupied.push(rect);placed=true;break;
     }if(placed)break;
    }
   }
   node.style.left=px+'px';node.style.top=py+'px';visible.add(a.id);
  }
  for(const [id,node]of this.labelNodes)if(!visible.has(id))node.hidden=true;
  const marker=document.getElementById('teamMarker'),ping=match.getPing();
  if(marker){marker.classList.add('hidden');if(ping&&active&&(ping.type!=='enemy'||!match.smokeBlocks?.(camera,ping))){const {x,z}=ping,y=ping.type==='enemy'?ping.y:ping.y+1,w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];if(w>0){const nx=(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/w,ny=(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/w;if(Math.abs(nx)<1&&Math.abs(ny)<1){marker.classList.remove('hidden');marker.style.left=((nx+1)*width/2)+'px';marker.style.top=((1-ny)*height/2)+'px';marker.textContent=ping.type==='enemy'?'◇ WRÓG':'◇ MIEJSCE';marker.classList.toggle('enemy',ping.type==='enemy')}}}}

 }
 render(match,camera,elapsed=1/60){
  this.resolutionScale=this.resolutionScale??1;this.frameAverage=this.frameAverage??1/60;this.qualityTime=(this.qualityTime||0)+elapsed;
  if(match.phase==='play')this.frameAverage=this.frameAverage*.95+elapsed*.05;
  if(this.qualityTime>3){if(this.frameAverage>.043)this.resolutionScale=Math.max(.6,this.resolutionScale*.85);else if(this.frameAverage<.023)this.resolutionScale=Math.min(1,this.resolutionScale+.05);this.qualityTime=0}
  const ratio=match.player.preview?Math.min(devicePixelRatio||1,2):Math.min(devicePixelRatio||1,1.25)*this.resolutionScale,gl=this.gl,w=Math.max(1,Math.round(this.canvas.clientWidth*ratio)),h=Math.max(1,Math.round(this.canvas.clientHeight*ratio));
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
  gl.viewport(0,0,w,h);gl.clearColor(.47,.57,.64,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);
  const eye=[camera.x,camera.y,camera.z],target=[camera.x+camera.dx,camera.y+camera.dy,camera.z+camera.dz];
  const vp=multiply(perspective(camera.aim?.82:1.04,w/h),lookAt(eye,target));
  gl.uniformMatrix4fv(this.loc.uVP,false,vp);
  gl.uniform3fv(this.loc.uEye,eye);gl.uniform1f(this.loc.uOutside,match.hasStorm()&&!match.player.preview&&Math.hypot(match.player.x-match.zone.x,match.player.z-match.zone.z)>match.zone.r?1:0);gl.uniform1i(this.loc.uTex,0);gl.uniform1i(this.loc.uWardrobe,1);gl.uniform1i(this.loc.uHeadViews,2);gl.uniform1f(this.loc.uShadow,0);
  const props=[];for(const e of RoyaleCore.nearProps(this.world,camera.x,camera.z,65)){if(!match.harvested.has(e.id)&&Math.hypot(e.x-camera.x,e.z-camera.z)<65)props.push(e)}
  const actors=match.actors.filter(a=>(a.alive||!a.id&&a.preview)&&Math.hypot(a.x-camera.x,a.z-camera.z)<65),builds=match.builds.filter(b=>Math.hypot(b.x-camera.x,b.z-camera.z)<100);
  gl.depthMask(false);this.draw(this.sphere,pose(camera.x,camera.y,camera.z,190,190,190),[1,1,1,1],this.white,3);gl.depthMask(true);
  this.draw(this.ground,this.identity,[1,1,1,1],this.asphalt,2);
  // Project coherent sun shadows onto the street before drawing solid objects.
  // Depth writes prevent overlapping projected faces from accumulating darkness.
  this.shadowPass=true;gl.uniform1f(this.loc.uShadow,1);
  for(const city of this.city)this.draw(city);this.draw(this.roofs);
  for(const e of props)if(Math.hypot(e.x-camera.x,e.z-camera.z)<45)this.prop(e);
  for(const e of match.loot)if(e.type==='chest'&&!e.taken&&e.y<.1&&Math.hypot(e.x-camera.x,e.z-camera.z)<45)this.lootItem(e,match.time);
  for(const a of actors)this.character(a,!a.id);for(const b of builds)this.build(b);
  this.shadowPass=false;gl.uniform1f(this.loc.uShadow,0);
  for(let i=0;i<3;i++)this.draw(this.city[i],this.identity,[1,1,1,1],this.materials[i],1);this.draw(this.roofs,this.identity,[1,1,1,1],this.roofSurface,1);
  for(const b of this.world.blocks){
   if(Math.hypot(b.x-camera.x,b.z-camera.z)>86)continue;
   this.draw(this.roofKits[b.style],pose(b.x,b.h,b.z,1,1,1,(b.id%4)*Math.PI/2),[1,1,1,1],this.cityAtlas,1,.19);
  }
  for(const b of this.world.blocks)if(Math.abs(b.x-camera.x)<35&&Math.abs(b.z-camera.z)<35)this.entrance(b);
  for(const e of props)this.prop(e);for(const b of builds)this.build(b);
  for(const e of match.loot)if(!e.taken&&Math.hypot(e.x-camera.x,e.z-camera.z)<45)this.lootItem(e,match.time);
  this.muzzles=[];
  for(const a of actors)this.character(a,!a.id);
  for(const g of match.smokeGrenades||[])if(Math.hypot(g.x-camera.x,g.z-camera.z)<65)this.smokeGrenade(g);
  if(match.phase==='play'&&!match.player.preview)for(const t of match.tracers)this.limb(this.muzzles[t.actorId]||[t.from.x,t.from.y,t.from.z],[t.to.x,t.to.y,t.to.z],.008,[1,.83,.5,.75]);
  if(match.preview&&match.buildMode)this.build(match.preview,true);
  if(!match.player.preview){if(match.hasStorm())this.storm(match.zone);this.smokeClouds(match,camera)}
  this.botLabels(match,camera,vp,actors);this.renderedFrames=(this.renderedFrames||0)+1;
 }
}
root.RoyaleRenderer={Renderer,lookAt,perspective,multiply,pose,foldedCloth};
})(window);
