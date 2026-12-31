'use strict';
(function(root){
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
const add=(a,b,t=1)=>a.map((x,k)=>x+t*b[k]),sub=(a,b)=>add(a,b,-1);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unpack=(s,T=Float32Array)=>new T(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer);
const bell=(x,c,r)=>Math.exp(-(((x-c)/r)**2));

// Coordinates in millimetres, relative to the pupil line. The front is
// orthographic around the eyes, then unfolds continuously behind both ears.
function faceMap(){
 const c=document.createElement('canvas');c.width=c.height=2048;
 const g=c.getContext('2d',{willReadFrequently:true});
 g.setTransform(4,0,0,8,1024,928);
 const fill=(d,color)=>{g.fillStyle=color;g.fill(new Path2D(d))};
 const line=(d,color,w)=>{g.strokeStyle=color;g.lineWidth=w;g.stroke(new Path2D(d))};
 const oval=(x,y,w,h,color)=>{g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=color;g.fill()};
 const shade=(x,y,w,h,a,b)=>{g.save();g.translate(x,y);g.scale(w,h);const grad=g.createRadialGradient(0,0,0,0,0,1);grad.addColorStop(0,a);grad.addColorStop(1,b);oval(0,0,1,1,grad);g.restore()};
 const ink='#16151a',red='#d32120';
 g.fillStyle='#242126';g.fillRect(-256,-116,512,256);
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  // Negative spaces around the brow, zygoma, cheek and lower lip follow
  // the supplied frontal reference. The rear remains mostly charcoal.
  fill('M-.1 -110 Q21 -105 39 -90 L60 -65 L76 -45 L83 -19 L72 9 L67 34 L49 59 L34 72 L24 61 L15 57 L0 60 Z',red);
  fill('M0 -105 L20 -103 L17 -87 L22 -72 L19 -69 L23 -56 L18 -47 L12 -43 L10 -37 L5 -34 L0 -26 L-.4 -24 Z',ink);
  fill('M-.2 -79 L8 -74 L12 -62 L10 -57 L12 -54 L4 -49 L0 -43 Z','#91201e');
  fill('M28 -100 Q50 -91 63 -79 L70 -52 Q72 -38 87 -31 Q59 -32 49 -46 C42 -54 51 -68 35 -83 Z',ink);
  fill('M32 -93 C52 -74 41 -56 57 -48 C47 -52 47 -65 44 -70 Z','#8f171b');
  fill('M14 -10 L11 -26 L15 -35 L23 -40 L31 -38 L37 -29 L45 -27 L53 -28 L68 -37 L57 -24 L44 -21 L35 -24 L30 -32 L24 -35 L18 -32 L17 -26 L19 -16 Z',ink);
  fill('M-.3 -23 Q2 -18 3 -12 L0 -8 Z',ink);
  fill('M7 -9 C14 -19 26 -14 40 -17 Q54 -19 64 -30 L59 -19 Q64 -16 74 -19 L62 -9 L69 3 L61 2 Q68 16 58 30 C51 16 40 14 29 13 C20 12 11 8 8 2 Z','#121115');
  fill('M7 -7 Q22 -12 32 -10 L54 -16 Q49 -11 43 -10 Q29 -10 17 -6 Z','#272124');
  fill('M12 5 Q26 16 44 14 Q53 17 58 26 Q52 11 41 10 L26 8 Z','#343037');
  fill('M15 27 L22 31 L33 43 L43 40 L55 36 L64 29 L56 40 L49 42 L42 47 L32 49 L23 37 Z',ink);
  fill('M0 56 L14 52 Q19 50 24 56 L31 66 L46 59 L59 42 L61 59 L43 85 L25 102 L0 108 Z',ink);
  fill('M0 74 L10 75 L18 82 L17 90 L12 96 L0 99 Z','#b71b1d');
  fill('M2 73 L7 73 Q4 83 7 97 L2 99 Q4 88 2 73 Z',ink);
  fill('M0 7 Q4 7 7 10 L6 11 L0 10 Z',ink);
  fill('M0 16 Q4 16 6 19 L0 20 Z',ink);
  fill('M0 24 L6 25 Q14 21 18 29 L15 36 L0 42 Z','#181317');
  fill('M0 24 Q4 24 5 28 L1 29 Z','#652526');
  oval(10.2,38,5.1,2.4,'#080709');
  // Temple ribbons run into a dark, faintly textured occiput and nape.
  fill('M60 -68 Q84 -73 110 -63 Q90 -62 79 -48 L97 -35 L80 -39 L73 -29 Q67 -43 60 -68 Z','#aa191a');
  fill('M79 -12 Q89 -21 109 -15 L124 -6 L113 -7 Q109 2 94 1 L102 -6 Z','#94151a');
  fill('M65 5 Q77 8 76 24 L68 39 L63 50 L62 39 Q70 28 65 5 Z','#92151b');
  fill('M125 -76 Q140 -86 171 -80 L193 -66 L178 -68 Q161 -74 144 -64 L155 -55 Q133 -56 125 -76 Z','#88181b');
  shade(30,-58,30,40,'#ff553444','#f6413200');shade(42,21,32,26,'#ff452e70','#e8302200');
  shade(65,49,28,58,'#100d17b0','#18111600');shade(22,42,12,24,'#2a0a124a','#27081000');
  for(let i=0;i<4;i++){
   const y=-15-i*2.7;
   line('M3 '+y+' Q12 '+(y+5-i)+' 27 '+(y-3),'#23091471',.62);
   line('M3 '+(y-.7)+' Q12 '+(y+4-i)+' 27 '+(y-3.5),'#ffbd9861',.29);
   line('M18 '+(8+i*1.35)+' Q32 '+(14+i)+' 48 '+(6+i*1.72),'#0c090d99',.38);
  }
  for(let i=0;i<3;i++)line('M16 '+(33+i)+' Q24 '+(41+i*2)+' 27 '+(57+i),'#3a10134f',.7);
  // Soft occlusion in the orbital cavity, beneath the cheek and around
  // the alae. The reflected red light is strongest on the lower eyelid.
  shade(30,-3,26,13,'#0404089e','#04040800');
  shade(29,-12,22,4,'#a084804c','#a0848000');
  shade(36,7,17,3,'#c29b8638','#c29b8600');
  shade(45,18,14,9,'#ffb4a253','#ffb4a200');
  shade(49,39,13,16,'#23091492','#23091400');
  shade(11,14,6,16,'#23091094','#23091000');
  shade(13,28,4,3,'#d7a48058','#d7a48000');
  shade(20,40,9,13,'#57071985','#57071900');
  shade(29,63,14,17,'#050508a1','#05050800');
  shade(18,77,18,12,'#08050b98','#08050b00');
  shade(23,-34,19,21,'#ff9b7c37','#ff9b7c00');
  shade(46,-64,21,29,'#0808125c','#08081200');
  shade(77,-25,19,27,'#0d070d66','#0d070d00');
  shade(119,-24,24,41,'#a0787254','#a0787200');
  shade(161,-47,16,19,'#030508b5','#03050800');
  shade(178,-61,24,16,'#a11e20b7','#76101400');
  shade(191,-60,12,16,'#110c11b5','#110c1100');
  const lid='M17 2.4 C22 -.9 29 -3.2 36 -3.1 Q42 -3.2 47 -2 C43 2.2 37 4.7 31 4.9 Q22 5.2 17 2.4 Z';
  line(lid,'#060507',3.3);line('M17 4 Q32 11 46 1','#6b4943',.66);
  g.save();g.clip(new Path2D(lid));oval(32,0,19,8,'#d7ad79');
  shade(32,-3,19,5,'#542014dd','#340c0900');oval(31.6,.45,6.54,6.43,'#521108');
  oval(31.6,.45,5.96,6.10,'#fb6511');oval(31.6,.45,4.64,4.68,'#ffcb13');
  for(let i=0;i<86;i++){
   const a=i/86*TAU,w=3.1+Math.sin(i*2.23)*.75;
   line('M'+(31.6+w*Math.cos(a))+' '+(.45+w*Math.sin(a))+' L'+(31.6+5.9*Math.cos(a))+' '+(.45+5.9*Math.sin(a)),i%3?'#ffe94e':'#c23204',.16);
  }
  oval(31.6,.45,2.28,2.9,'#0a0709');oval(31.6-side*1.5,-1.03,1,.76,'#ffffe8');oval(33.8,1.3,.46,.39,'#ffce94');
  g.restore();line('M16 2.6 Q32 -5 47 -2','#0b0809',.85);
  g.restore();
 }
 fill('M-25 66 Q-13 57 -6 60 L0 62 L6 60 Q13 58 25 66 Q13 74 0 73 Q-12 74 -25 66 Z','#302126');
 fill('M-23 66 Q-8 66 0 67 Q13 66 23 66 Q6 72 -5 71 Q-18 70 -23 66 Z','#80504a');
 line('M-26 67 Q-12 64 0 66 Q11 64 26 67','#080709',1.8);
 for(let i=-16;i<17;i++)line('M'+i+' 67 L'+(i*.94)+' '+(70+Math.sin(i*4)),'#321017aa',.28);
 shade(0,19,6,22,'#ffb89862','#ffb89800');
 shade(0,28,8,4,'#f3c7b372','#f3c7b300');
 shade(0,39,16,6,'#16050d99','#16050d00');
 shade(0,50,5,8,'#2e080f88','#2e080f00');
 shade(0,77,16,5,'#010207a6','#01020700');
 shade(0,92,34,15,'#ff725226','#27081800');
 // Deterministic subcutaneous mottling. Use irregular distances instead
 // of a repeating sinusoid, which aliases at a close camera angle.
 let pore=317;
 const random=()=>((pore=(Math.imul(pore,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<13000;i++){
  const x=random()*512-256,y=random()*256-116,r=.075+random()**4*.88;
  if(Math.abs(Math.abs(x)-32)<16&&Math.abs(y)<5)continue;
  oval(x,y,r,r*.75,random()>.56?'#f1ae9514':'#15061320');
 }
 const pixels=g.getImageData(0,0,c.width,c.height),p=pixels.data;
 let seed=127;
 for(let i=0;i<p.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=(seed/4294967296-.5)*.35;
  for(let j=0;j<3;j++)p[i+j]=p[i+j]*(1+noise)+noise*23;
 }
 g.putImageData(pixels,0,0);return c;
}

// Indexed parametric patches. Normals are derived from neighbouring samples,
// so the light follows the drape, including the animated hem.
class Surface {
 constructor(){this.p=[];this.n=[];this.uv=[];this.ix=[];this.patches=[]}
 patch(cols,rows,point,repeat=1,height=1,invert=false,bone=0){
  const first=this.p.length/3,step=cols+1;
  this.patches.push({cols,rows,point,first,step,invert});
  if(bone&&!this.j){this.j=[];this.w=[]}
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   this.p.push(0,0,0);this.n.push(0,0,0);this.uv.push(i/cols*repeat,1-j/rows*height);
   if(this.j){this.j.push(bone,0,0,0);this.w.push(1,0,0,0)}
   const a=first+j*step+i;
   if(i<cols&&j<rows)this.ix.push(a,a+step,a+1,a+1,a+step,a+step+1);
  }
  return this;
 }
 update(state){
  const {p,n}=this;
  for(const {cols,rows,point,first,step,invert} of this.patches){
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=3*(first+j*step+i),v=point(i/cols,j/rows,state);
    p[k]=v[0];p[k+1]=v[1];p[k+2]=v[2];
   }
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=3*(first+j*step+i),l=i?k-3:k,r=i<cols?k+3:k,t=j?k-3*step:k,b=j<rows?k+3*step:k;
    const ax=p[b]-p[t],ay=p[b+1]-p[t+1],az=p[b+2]-p[t+2],bx=p[r]-p[l],by=p[r+1]-p[l+1],bz=p[r+2]-p[l+2];
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,f=(invert?-1:1)/(Math.hypot(x,y,z)||1);
    n[k]=x*f;n[k+1]=y*f;n[k+2]=z*f;
   }
  }
  return this;
 }
 upload(r,state,dynamic=false){
  const gl=r.gl;
  this.p=Float32Array.from(this.p);this.n=Float32Array.from(this.n);
  this.update(state);this.mesh=r.mesh(this);this.mesh.indexBuffer=gl.createBuffer();this.mesh.count=this.ix.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.mesh.indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(this.ix),gl.STATIC_DRAW);
  if(dynamic)for(let i=0;i<2;i++){
   gl.bindBuffer(gl.ARRAY_BUFFER,this.mesh.buffers[i]);gl.bufferData(gl.ARRAY_BUFFER,i?this.n:this.p,gl.DYNAMIC_DRAW);
  }
  return this.mesh;
 }
 animate(r,state){
  const gl=r.gl;this.update(state);
  for(let i=0;i<2;i++){
   gl.bindBuffer(gl.ARRAY_BUFFER,this.mesh.buffers[i]);gl.bufferSubData(gl.ARRAY_BUFFER,0,i?this.n:this.p);
  }
 }
}

// Intersect the actual deformed skull, not an approximating sphere. Use the
// outermost hit, avoiding the eye helpers and inward-facing mouth surfaces.
function crown(){
 const mesh=root.RoyalePortraits,p=unpack(mesh.heads.maul.p),ix=unpack(mesh.indices,Uint16Array);
 const origin=[0,1.646,.05],roots=[],horn=new Surface(),rim=new Surface();
 const vertex=i=>[p[3*i],p[3*i+1],p[3*i+2]];
 function spike(direction,axis,length,radius,curve){
  const ray=unit(direction),up=unit(axis);
  let distance=0;
  for(let i=0;i<ix.length;i+=3){
   const a=vertex(ix[i]),b=vertex(ix[i+1]),c=vertex(ix[i+2]);
   if(Math.max(a[1],b[1],c[1])<1.63)continue;
   const ab=sub(b,a),ac=sub(c,a),h=cross(ray,ac),det=dot(ab,h);
   if(Math.abs(det)<1e-10)continue;
   const d=sub(origin,a),u=dot(d,h)/det,q=cross(d,ab),v=dot(ray,q)/det;
   if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)distance=Math.max(distance,dot(ac,q)/det);
  }
  if(distance<.05)throw Error('Missing skull intersection');
  const foot=add(origin,ray,distance),e=unit(cross(up,[0,0,1])),f=cross(up,e);
  roots.push({foot,up,length,radius,ray,distance});
  const phase=roots.length*1.89;
  function ring(u,t,r){
   const a=u*TAU+.16*t;
   let center=add(foot,up,length*t);
   center=add(center,curve,t*t);
   return add(add(center,e,Math.cos(a)*r),f,Math.sin(a)*r*.91);
  }
  // The root sinks into the scalp. A swollen red-black lip, a narrow keratin
  // ridge and a curved, striated tip have distinct material responses.
  rim.patch(32,10,(u,v)=>ring(u,-.28+v*.37,radius*(1.01+.12*Math.sin(Math.PI*v)-.23*v+.03*Math.sin(TAU*7*u+phase))),1,.48,true);
  horn.patch(36,36,(u,v)=>{
   const t=v*1.14-.14;
   const flute=.036*Math.cos(u*TAU*9+t*2+phase)+.018*Math.cos(u*TAU*15-t*4);
   const ridges=.042*Math.sin(58*t+1.6*Math.sin(TAU*u)+phase)*(1-v);
   return ring(u,t,radius*(.009+Math.pow(1-v,.86))*(1+flute+ridges));
  },.75,.98,true);
 }
 spike([0,1,.04],[-.045,1,.08],.034,.010,[.002,0,.002]);
 spike([0,.68,.96],[.03,.79,.64],.025,.011,[-.002,.002,-.003]);
 for(const s of [-1,1]){
  spike([s*.61,.69,.68],[s*.55,.76,.38],s>0?.031:.029,.0105,[s*.003,.001,-.003]);
  spike([s*.96,.58,.02],[s*.78,.62,.06],.029,.010,[s*.004,0,-.003]);
  spike([s, .025,.48],[s*.91,.38,.24],.018,.0073,[s*.002,.002,-.001]);
  spike([s*.48,.74,-.88],[s*.30,.82,-.54],.029,.0104,[s*.002,0,-.004]);
 }
 return {roots,horn,rim};
}

function lerpRows(rows,v){
 const k=clamp(v)*(rows.length-1),i=Math.min(Math.floor(k),rows.length-2),t=k-i;
 return rows[i].map((x,j)=>x+(rows[i+1][j]-x)*t);
}
function tailoring(){
 const tunic=new Surface(),band=new Surface(),trim=new Surface(),lapels=new Surface(),boots=new Surface(),sleeves=new Surface(),gloves=new Surface();
 const chest=[[1.512,.077,.080,.028],[1.488,.122,.103,.015],[1.462,.180,.111,.008],[1.420,.218,.120,.010],[1.350,.226,.139,.024],[1.28,.222,.155,.037],[1.20,.214,.150,.037],[1.13,.196,.146,.039],[1.078,.172,.131,.036],[1.03,.160,.117,.034]];
 const torso=(a,v,add=0)=>{
  const [y,rx,rz,z]=lerpRows(chest,v),s=Math.sin(a),c=Math.cos(a);
  const amplitude=smooth(v*4)*(.007+.006*bell(v,.79,.17));
  const pleat=amplitude*(Math.cos(14*a+.9*Math.sin(5*v))+.52*Math.sin(23*a+7*v)+.31*Math.sin(a*43+4*v));
  const ease=(add+pleat)*(1-smooth((v-.770)/.125));
  return [(rx+ease)*s,y,(rz+ease)*c+z+.012*c*s*s];
 };
 tunic.patch(128,44,(u,v)=>torso(TAU*u,v),3,1.45);
 for(const side of [-1,1]){
  // Overlapping bias-cut facings, rolled outer edge and a folded underlap.
  const facing=(u,v,depth)=>{
   const a=side*(.66-.88*v+.45*u+.20*Math.sin(v*Math.PI));
   const ridge=.004*Math.sin(u*Math.PI*4)+.003*Math.cos(8*v+u*5)+.003*Math.sin(19*u+2*v);
   return torso(a,.016+.932*v,depth+ridge+.009*(side>0?1:0)*smooth((v-.52)*4));
  };
  lapels.patch(24,56,(u,v)=>facing(u,v,.013+.004*Math.sin(u*Math.PI)),.32,1.4,side<0);
  for(const edge of [0,.91])trim.patch(6,56,(u,v)=>facing(edge+u*.078,v,.014+.003*Math.sin(u*Math.PI)),.042,1.4,side<0);
 }
 const sash=(a,v,extra)=>{
  const s=Math.sin(a),c=Math.cos(a),r=.007*Math.pow(2*v-1,2)+extra;
  const h=1.096-.128*v+(.012-.032*v)*Math.pow(Math.max(c,0),4)+.006*s;
  return [s*(.198+r),h,.036+c*(.158+r)];
 };
 band.patch(112,12,(u,v)=>sash(u*TAU,v,0),3,.30);
 for(let i=0;i<6;i++)trim.patch(112,6,(u,v)=>sash(u*TAU,(i+.012+.98*v)/6,.002+.003*Math.sin(Math.PI*v)),3,.075);
 band.patch(18,12,(u,v)=>sash(Math.PI+(u-.5)*.61,v,.009+.003*Math.sin(u*Math.PI)),.34,.31);
 for(let i=0;i<3;i++)trim.patch(76,6,(u,v)=>{
  const a=u*TAU,r=.077+.004*i+.002*Math.sin(v*Math.PI);
  return [Math.sin(a)*r,1.517-.008*(i+v)-.034*Math.max(0,Math.cos(a)),.028+Math.cos(a)*(r-.003)];
 },1,.046);
 const rig=root.RoyaleHuman.rig;
 function tube(collection,bone,rows,scale,wrinkle=0){
  const [a,b]=rig[bone],axis=unit(sub(b,a)),e=unit(cross(axis,[0,0,1])),f=cross(axis,e);
  collection.patch(48,rows.length*4,(u,v)=>{
   const [t,r]=lerpRows(rows,v),angle=u*TAU;
   const radius=r+wrinkle*(.58*Math.sin(8*angle+v*3)+.26*Math.sin(15*angle-v*4)+.18*Math.sin(v*27+angle*5));
   const center=add(a,sub(b,a),t);
   return add(add(center,e,Math.cos(angle)*radius),f,Math.sin(angle)*radius*.97);
  },1,scale,true,bone);
 }
 for(const i of [0,6]){
  // Replace the covered body surfaces instead of drawing two intersecting
  // layers of trousers and coat inside the closed robe. Only the fitted
  // undersleeve and the leg below the knee are visible at the openings.
  tube(sleeves,i+2,[[-.12,.046],[.04,.052],[.15,.048],[.27,.046],[.49,.042],[.78,.036],[1.05,.033]],.82,.0016);
  tube(sleeves,i+5,[[.05,.025],[.12,.055],[.21,.067],[.30,.068],[.41,.066],[.50,.061]],.73,.003);
  tube(sleeves,i+1,[[-.26,.031],[-.22,.058],[-.12,.078],[.09,.087],[.43,.093],[.70,.099],[.86,.107],[.94,.104],[1.01,.087],[1.04,.061],[1.01,.049]],.96,.008);
  tube(gloves,i+2,[[.19,.052],[.17,.063],[.21,.067],[.24,.064],[.28,.066],[.5,.060],[.74,.049],[.91,.043],[.98,.044],[1.01,.038]],.80,.0028);
  tube(boots,i+5,[[.26,.065],[.25,.075],[.29,.078],[.33,.073],[.36,.075],[.46,.073],[.67,.064],[.80,.062],[.84,.064],[.89,.062],[.91,.066],[.99,.062],[1.04,.054]],1.2,.0019);
 }
 return {tunic,lapels,band,trim,boots,sleeves,gloves};
}

// Use the same local velocity and cycle as the feet, including offline poses.
// All motion is pose-based so different actors can share the same GPU buffers.
function drape(a){
 const g=a.gait||{x:0,z:a.walk?3:0,phase:(a.walk||0)/TAU};
 const speed=Math.hypot(g.x,g.z),walk=smooth(speed/2.5),run=smooth((speed-2.5)/3.5);
 const air=smooth(g.air||0),land=g.land||0,drive=walk*(1-air);
 const side=g.x/(speed||1),forward=g.z/(speed||1);
 return {legs:a.legs,phase:TAU*((g.phase||0)%1),contact:Math.min(1,smooth(speed/.35)+air+land),drive,run,air,land,
  floor:a.crouch?.012-(a.offset||0):null,fold:smooth(((a.crouch||0)-.30)/.62),
  drift:side*walk*(.068+.050*run),
  draft:forward*walk*(.110+.098*run)+air*(.067+.04*(g.tuck||0))+.062*land};
}
// Round the onset of contact instead of flattening a fold as it meets a boot.
function give(x,r){
 return x<-r?0:x>r?x:(x+r)*(x+r)/(4*r);
}
function skirt(){
 const skirt=new Surface();
 function point(a,v,layer,state){
  const {legs,phase,drive,run,air,land,drift,draft}=state;
  const s=Math.sin(a),c=Math.cos(a),back=Math.max(0,-c),front=Math.max(0,c);
  const w=smooth(.5+s*.88),right=legs[0].knee,left=legs[1].knee;
  const kx=left[0]*(1-w)+right[0]*w,kz=left[2]*(1-w)+right[2]*w;
  const lift=Math.max(0,left[1]*(1-w)+right[1]*w-.51);
  const t=smooth((v-.055)/.72),hem=smooth((v-.48)/.52),bend=v*v*(2-v);
  // A travelling wave twists the folds from the sash down. The overlapping
  // front and side panels have slightly different free lengths and lag.
  const trail=phase-(2.8+.28*layer)*v,roll=drive*Math.sin(trail);
  const pulse=drive*Math.sin(2*phase-4.9*v+1.6*s);
  const flare=smooth(v/.175),extra=layer*.014*flare;
  const fold=a+bend*((.062+.044*run)*roll+.021*pulse);
  const pleat=flare*(.006+v*.013)*(.74*Math.sin(13*fold+.84*v+layer)+.44*Math.cos(21*fold-.9*v)+.26*Math.sin(31*fold+v*2));
  const radius=.171+.035*flare+.054*v+.014*t;
  const sway=bend*((.046+.036*run)*roll-drift);
  let x=radius*s+t*(kx-(w*2-1)*.14)+sway+hem*s*(.024*air+.017*land);
  const up=bend*(.14*Math.abs(draft)+.048*air+.034*land+.016*pulse+.021*roll*s);
  let y=1.015-.655*v+t*lift*(.56-.34*back)+hem*(.017*Math.cos(5*a+layer)+.01*Math.sin(9*a))+up;
  // Gather the hanging fabric smoothly above the floor as the hips lower.
  if(state.floor!=null&&y<state.floor+.18)y=state.floor+.18*Math.exp((y-state.floor-.18)/.18);
  let z=.034+(.128+.024*flare+v*.044)*c+t*kz*(1-(.63+.25*drive)*back);
  z+=bend*((.027+.026*run)*pulse-.067*s*roll-draft*(1-.71*front));
  // Make space for each shin, including a raised trailing heel. Project
  // contact over neighbouring columns to keep the surface continuous.
  for(const {knee:k,ankle:b} of legs){
   const rise=k[1]-b[1],vx=b[0]-k[0],vz=b[2]-k[2];
   const sign=s<0?-1:1,face=c<0?-1:1;
   const near=state.contact*smooth((.982-y)/.092)*smooth((k[1]+.18-y)/.16)*smooth((y-b[1]+.25)/.17);
   // A bent shin can be almost horizontal as the foot leaves the ground.
   // Widen the contact above and below its axis by the radius of the cuff.
   const flat=smooth((.29-rise)/.18),h=Math.max(.15,rise);
   const f=clamp((k[1]-y+.13*face*vz/.43)/h)*(1-flat)+flat*smooth(.5+face*vz*4);
   const dx=k[0]+vx*f,dz=k[2]+vz*f;
   const side=k[0]+vx*clamp((k[1]-y+.13*sign*vx/.43)/h);
   x+=sign*give((side-x)*sign+.135,.042)*near*smooth((Math.abs(s)-.5)/.43);
   z+=face*give((dz-z)*face+.123,.056)*near*(1-smooth((Math.abs(dx-x)-.064)/.123));
  }
  if(state.fold){
   const [fx,fy,fz]=root.RoyaleRenderer.foldedCloth(legs,s,c,v,false);
   x+=(fx-x)*state.fold;
   y+=(fy+extra*front+.32*pleat-y)*state.fold;
   z+=(fz-z)*state.fold;
  }
  return [x+s*(pleat+extra),y,z+c*(pleat+extra)];
 }
 skirt.patch(112,25,(u,v,state)=>point(u*TAU,v,0,state),3,1.64);
 skirt.patch(98,18,(u,v,state)=>point(.50+u*(TAU-1),v*(.619+.051*Math.sin(u*Math.PI*5)),1,state),2.6,.96);
 skirt.patch(34,24,(u,v,state)=>point((u-.5)*1.13,v*(.899+.032*Math.sin(Math.PI*u)),2,state),.60,1.57);
 for(const side of [-1,1])skirt.patch(24,22,(u,v,state)=>point(side*(.53+.66*u+.11*v),v*(.86+.069*u),1,state),.46,1.44,side<0);
 return skirt;
}
function create(r,a){
 const head=crown(),cloth=tailoring(),fall=skirt(),state=drape(a);
 const face=r.texture(faceMap(),2048);
 for(const patch of [head.horn,head.rim,...Object.values(cloth)])patch.upload(r);
 fall.upload(r,state,true);
 return {head,cloth,fall,face};
}
function draw(r,a,model){
 if(!r.maulMaterials)return;
 const {head,cloth,fall,face}=r.maul||(r.maul=create(r,a));
 const [linen,leather,obi,bone]=r.maulMaterials;
 const piece=(patch,tex,k,gloss=.055)=>r.draw(patch.mesh,model,[k,k,k,1],tex,tex===linen?13:12,gloss);
 const parts=r.humanMeshes.tailored;
 for(const id of ['shoes','skin'])r.draw(parts[id],model,[1.20,1.21,1.28,1],leather,12,.29);
 piece(cloth.boots,leather,1.46,.31);piece(cloth.gloves,leather,1.65,.30);
 piece(cloth.sleeves,linen,1.63);piece(cloth.tunic,linen,1.48);piece(cloth.lapels,linen,1.83);
 fall.animate(r,drape(a));piece(fall,linen,1.44);
 piece(cloth.band,obi,1.91,.19);piece(cloth.trim,obi,2.38,.23);
 r.draw(r.portraitMeshes.maul,model,[1,1,1,1],face,10,.12);
 r.draw(head.rim.mesh,model,[.28,.092,.072,1],bone,1,.19);
 r.draw(head.horn.mesh,model,[1.22,1.33,1.43,1],bone,11,.16);
}
root.RoyaleMaul={draw,crown,tailoring,skirt,drape,faceMap};
})(window);
