'use strict';
(function(root){
const tau=Math.PI*2,add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]),sub=(a,b)=>add(a,b,-1);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>a.map(v=>v/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=x=>Math.min(1,Math.max(0,x)),unpack=(s,T=Float32Array)=>new T(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer);
// Use the source photo only where it was actually seen. Outside the cheeks,
// beard and temples, the material follows the skull in rest coordinates.
const fragment=`
float drakeNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 h=fract(sin(dot(i,vec2(57.7,117.1))+vec4(0.,57.7,117.1,174.8))*43758.54);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
vec3 drakeHead(vec3 p,vec2 uv){
 float x=abs(p.x),y=p.y,z=p.z;
 vec3 q=(p-vec3(0.,1.646,.054))/vec3(.074,.103,.101);
 float a=atan(q.y,q.z);if(a<-.9)a+=6.283185;
 float b=atan(abs(q.x),length(q.yz));
 vec2 loc=vec2(atan(x,z-.048)*.084,y);
 float grain=drakeNoise(loc*1400.)-.5,stubble=drakeNoise(loc*630.)-.5;
 float mottle=drakeNoise(loc*137.)-.5;
 vec3 skin=vec3(.817,.551,.401)+.046*grain+.027*mottle;
 float ear=smoothstep(.066,.077,x)*(1.-smoothstep(.068,.086,z))*(1.-smoothstep(1.639,1.658,y));
 vec2 ep=vec2((z-.045)*61.,(y-1.621)*37.);
 float bowl=1.-smoothstep(.17,.79,length(ep-vec2(.13,-.04)));
 skin=mix(skin,vec3(.82,.505,.355)+.045*grain+.04*mottle-bowl*vec3(.22,.216,.151),ear);
 vec3 photo=texture2D(uTex,uv).rgb;
 // Remove part of the strong left/right lighting gradient in the original.
 float exposure=1.09-.13*smoothstep(-.044,.044,p.x);
 photo*=exposure;
 float mask=smoothstep(.092,.124,z)*(1.-smoothstep(.053,.068,x))*(1.-smoothstep(1.690,1.709,y));
 float beardTop=1.564+.090*(1.-smoothstep(.077,.143,z))+.0017*grain+.002*stubble;
 float edge=.062+.024*(1.-smoothstep(1.524,1.579,y));
 float under=1.515+.031*(1.-smoothstep(.067,.119,z));
 float jaw=smoothstep(edge-.006,edge+.004,z+grain*.002)*smoothstep(under-.006,under+.004,y+grain*.002);
 float beard=jaw*(1.-smoothstep(beardTop-.002,beardTop+.003,y))*(1.-ear);
 vec3 fuzz=vec3(.093,.077,.072)+.101*grain+.055*stubble+.023*mottle;
 skin=mix(skin,fuzz,beard);
 // Reject backdrop pixels where the photographed beard narrows below the jaw.
 float safe=1.-smoothstep(.017,.062,photo.b-photo.r);
 mask*=safe*(1.-smoothstep(.034,.054,x)*(1.-smoothstep(1.540,1.565,y)));
 vec3 base=mix(skin,photo,mask);
 float front=smoothstep(.063,.139,z);
 float line=1.568+.08*smoothstep(-.024,.059,z)+.054*smoothstep(.085,.124,z);
 line-=.012*smoothstep(.047,.065,x)*front;
 float rough=.0039*grain+.0023*stubble;
 float taper=smoothstep(line-.019,line+.008,y+rough)*(1.-ear);
 float root=smoothstep(line-.008,line+.021,y+rough);
 float section=b+.0025*stubble;
 float part=min(section,abs(section-.688));
 float strand=drakeNoise(vec2(b*25.,(a+.27*abs(fract(section/.688)-.5))*164.));
 float fine=drakeNoise(vec2(b*67.,(a+.21*abs(fract(section/.688)-.5))*372.));
 float gap=(1.-smoothstep(.002,.040,part+.011*grain))*(1.-smoothstep(3.55,3.98,a));
 float sheen=.011*cos(19.*b+.8*sin(11.*a))+.008*cos(51.*b);
 vec3 hair=vec3(.121,.106,.101)+.131*(strand-.5)+.124*(fine-.5)+.056*grain+sheen;
 vec3 scalp=mix(hair,skin*.86,gap*.72);
 base=mix(base,mix(skin*.69+.085*grain,scalp,root),taper);
 return base;
}`;

// A small indexed patch builder shared by the plaits and jewellery. All
// vertices on a moving accessory are bound to its anatomical joint.
class Patch{
 constructor(){this.p=[];this.n=[];this.uv=[];this.ix=[];this.j=[];this.w=[]}
 grid(cols,rows,sample,bone=0){
  const first=this.p.length/3,step=cols+1;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows,[p,n]=sample(u,v,j);
   this.p.push(...p);this.n.push(...n);this.uv.push(u,v);
   this.j.push(bone,0,0,0);this.w.push(1,0,0,0);
   const k=first+j*step+i;
   if(i<cols&&j<rows)this.ix.push(k,k+1,k+step,k+step,k+1,k+step+1);
  }
  return this;
 }
 ball(center,scale,bone=0,N=10){
  this.grid(N,7,(u,v)=>{
   const a=tau*u,b=Math.PI*v,n=[Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)];
   return [n.map((x,i)=>center[i]+scale[i]*x),unit(n.map((x,i)=>x/scale[i]))];
  },bone);
 }
 upload(r){
  const gl=r.gl;
  if(this.p.length/3>65535)throw Error('Drake mesh exceeds WebGL 1 index limit');
  this.mesh=r.mesh(this);this.mesh.indexBuffer=gl.createBuffer();this.mesh.count=this.ix.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.mesh.indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(this.ix),gl.STATIC_DRAW);
  return this.mesh;
 }
}
function braids(){
 // Intersect each path with the portrait mesh once. The scalp coordinates
 // below match the parting function in drakeHead, including the rear sweep.
 const src=root.RoyalePortraits,p=unpack(src.heads.drake.p),ix=unpack(src.indices,Uint16Array);
 const origin=[0,1.646,.054],triangles=[],paths=[],plaits=new Patch(),ties=new Patch();
 const at=k=>[p[3*k],p[3*k+1],p[3*k+2]];
 for(let k=0;k<ix.length;k+=3){
  const x=at(ix[k]),y=at(ix[k+1]),z=at(ix[k+2]);
  if(Math.max(x[1],y[1],z[1])<1.56||Math.min(x[1],y[1],z[1])<1.65&&Math.min(x[2],y[2],z[2])>.07)continue;
  const e=sub(y,x),f=sub(z,x),d=sub(origin,x),q=cross(d,e);
  triangles.push({e,f,d,q,s:dot(f,q)});
 }
 function raycast(ray){
  let dist=0;
  for(const {e,f,d,q,s} of triangles){
   const h=cross(ray,f),det=dot(e,h);
   if(Math.abs(det)<1e-10)continue;
   const u=dot(d,h)/det;if(u<-.00001||u>1.00001)continue;
   const v=dot(ray,q)/det;if(v>=-.00001&&u+v<=1.00001)dist=Math.max(dist,s/det);
  }
  if(dist<.042)throw Error('Missing braid root');
  return add(origin,ray,dist);
 }
 for(const side of [-1,1])for(const outer of [false,true]){
  const centers=[],steps=264,knots=outer?18:23;
  for(let j=0;j<=steps;j++){
   const t=j/steps,a=(outer?.73:.631)+(outer?3.29:3.18)*t;
   const b=side*((outer?1.013:.334)-.17*t**4+.033*Math.sin(t*Math.PI));
   const normal=unit([.074*Math.sin(b),.103*Math.cos(b)*Math.sin(a),.101*Math.cos(b)*Math.cos(a)]);
   const scalp=raycast(normal),size=Math.min(1,.12+7*t,.14+10*(1-t))*(outer?.0041:.0047);
   centers.push({scalp,normal,size,center:add(scalp,normal,size*(.23-.31*Math.exp(-(((a-1.42)/.55)**2))))});
  }
  paths.push(centers);
  for(let i=0;i<=steps;i++){
   const v=centers[i],t=unit(sub(centers[Math.min(i+1,steps)].center,centers[Math.max(0,i-1)].center));
   v.e=unit(cross(t,v.normal));v.f=unit(cross(v.e,t));
  }
  // Three alternating sections pass over and under each other. The groove
  // between the locks stays visible when the head turns.
  for(let k=0;k<3;k++){
   const path=centers.map(({center,e,f,size},j)=>{
    const a=knots*tau*j/steps+k*tau/3;
    return add(add(center,e,Math.sin(a)*size*.62),f,size*.36*Math.sin(2*a));
   });
   const frames=path.map((c,i)=>{
    const t=unit(sub(path[Math.min(i+1,steps)],path[Math.max(0,i-1)])),e=unit(cross(t,centers[i].f));
    return [e,unit(cross(e,t))];
   });
   plaits.grid(9,steps,(u,v,j)=>{
    const [e,f]=frames[j],a=u*tau,n=add(e.map(x=>Math.cos(a)*x),f,Math.sin(a));
    return [add(path[j],n,centers[j].size*(.52+.031*Math.sin(5*a+v*80))),n];
   });
  }
  ties.ball(centers[steps-4].center,[.0034,.004,.003]);
 }
 return {paths,plaits,ties};
}
// The arm atlas is registered along each upper arm and forearm independently.
// Carry these coordinates through skinning, including when a hand closes.
function body(){
 const h=root.RoyaleHuman,base=h.variants.sport,lower=h.variants.tailored;
 const p=unpack(base.p),n=unpack(base.n),j=unpack(h.joints),w=unpack(h.weights),uv=new Float32Array(p.length/3*2);
 const lp=unpack(lower.p),ln=unpack(lower.n);
 const axial=(p,k)=>{const [a,b]=h.rig[k],axis=sub(b,a);return dot(sub(p,a),axis)/dot(axis,axis)};
 for(let i=0;i<p.length/3;i++){
  const k=i*3,pt=Array.from(p.slice(k,k+3)),[x,y]=pt;
  let arm=0,forearm=0,hand=0;
  for(let q=i*4;q<i*4+4;q++){
   const id=j[q]%6;
   if(id>=1&&id<=3)arm+=w[q];
   if(id===2||id===3)forearm+=w[q];
   if(id===3)hand+=w[q];
  }
  const bone=x>0?1:7,t0=axial(pt,bone)-1,t1=axial(pt,bone+1);
  uv[i*2]=arm;uv[i*2+1]=t0*(1-forearm)+t1*forearm;
  if(y<.987&&arm<.1){
   const fold=.0042*Math.sin(y*132+pt[2]*37+x*28)*Math.exp(-(((y-.24)/.16)**2));
   for(let q=0;q<3;q++){
    p[k+q]=lp[k+q]+ln[k+q]*(.007+fold);n[k+q]=ln[k+q];
   }
  }else if(arm>.5&&hand<.5){
   const fill=.0038*arm*(1-hand);
   for(let q=0;q<3;q++)p[k+q]+=fill*n[k+q];
  }
 }
 // The loose T-shirt supplies its own shoulder and chest. Recess the
 // covered armhole and torso without cutting any of the skinned joints.
 for(let i=0;i<uv.length/2;i++){
  const k=i*3,arm=uv[2*i],t=uv[2*i+1],y=p[k+1];
  if(y<.96||y>=1.511||arm>.6&&t>-.42)continue;
  const amount=clamp((y-.96)/.055)*clamp((1.511-y)/.037)*(1-clamp((t+.68)/.25)*arm);
  p[k]*=1-.115*amount*(1-arm);
  p[k+2]=.024+(p[k+2]-.024)*(1-.19*amount);
 }
 const shoe=unpack(h.indices.shoes,Uint16Array),first=shoe[0];
 for(const index of new Set(shoe)){
  const k=index*3;
  for(let d=0;d<3;d++)p[k+d]=lp[k+d];
  if(index-first>=224){
   const side=Math.sign(p[k]);
   p[k]=side*.196+(p[k]-side*.196)*.86;
   p[k+1]=.07+(p[k+1]-.07)*.83;
   p[k+2]=.025+(p[k+2]-.025)*.86;
  }
 }
 return {p,n,j,w,uv};
}
const garment=`
vec3 drakeBody(vec3 p,vec3 norm,vec2 coord){
 float t=coord.y;
 float grain=drakeNoise(vec2(p.x*727.+p.y*261.,p.y*1159.+p.z*369.))-.5;
 float fold=sin(p.y*88.+p.x*38.+4.*sin(25.*p.z));
 vec3 cloth=vec3(.098,.108,.122)+grain*.021+.006*fold;
 vec3 skin=vec3(.817,.551,.401)+grain*.048;
 float neckline=1.472+.017*(1.-smoothstep(.0,.08,p.z))+.017*smoothstep(.04,.087,abs(p.x));
 if(coord.x<.42)return mix(cloth,skin,smoothstep(neckline-.002,neckline+.001,p.y));
 float side=sign(p.x),lower=smoothstep(-.14,.11,t);
 vec3 axis=normalize(mix(vec3(.167*side,-.192,-.002),vec3(.133*side,-.126,.188),lower));
 vec3 across=normalize(cross(vec3(0.,0.,1.),axis)),forward=cross(axis,across);
 float lateral=dot(norm,across),facing=dot(norm,forward);
 float f=clamp(t,0.,1.),u,v;
 if(side<0.){
  u=89.-21.*f+max(-t,0.)*27.+lateral*(55.-22.*f);
  v=186.+min(t,0.)*258.+f*332.;
 }else{
  u=699.+7.*sin(f*3.14)-4.*f+min(t,0.)*34.+lateral*(51.-16.*f);
  v=168.+min(t,0.)*306.+f*303.;
 }
 vec3 ink=texture2D(uTex,vec2(u/810.,1.-v/589.)).rgb;
 // Suppress the source's side lighting and use the measured ink contrast.
 float shadow=(side<0.?1.0:.94)+.16*pow(abs(lateral),2.);
 float density=clamp((.83-ink.r*shadow)*1.57,0.,.78);
 float visible=smoothstep(.10,.62,facing)*smoothstep(-.40,-.31,t)*(1.-smoothstep(.91,1.,t));
 skin=mix(skin,vec3(.15,.125,.138),density*visible);
 return mix(cloth,skin,smoothstep(-.53,-.42,t));
}`;
function tailor(){
 const shirt=new Patch(),rib=new Patch(),neck=new Patch(),gems=new Patch(),metal=new Patch(),dial=new Patch(),laces=new Patch();
 const chest=[[1.501,.072,.077,.025],[1.488,.110,.091,.022],[1.463,.169,.103,.015],[1.42,.206,.118,.008],[1.368,.215,.132,.020],[1.324,.219,.146,.028],[1.267,.219,.144,.035],[1.202,.213,.143,.032],[1.136,.206,.144,.033],[1.067,.202,.139,.035],[1.003,.204,.137,.034],[.972,.208,.139,.032],[.950,.205,.135,.034]];
 const interp=(rows,t)=>{
  const f=clamp(t)*(rows.length-1),k=Math.min(rows.length-2,Math.floor(f));
  return rows[k].map((x,i)=>x+(rows[k+1][i]-x)*(f-k));
 };
 const torso=(a,t,d=0)=>{
  const [y,rx,rz,z]=interp(chest,t),s=Math.sin(a),c=Math.cos(a);
  const amplitude=clamp(t*4)*(.003+.004*clamp((t-.52)*3)),wrinkle=amplitude*(.55*Math.cos(13*a+t*5)+.46*Math.cos(23*a+3*Math.sin(t*5))+.16*Math.sin(41*a+7*t));
  const hem=clamp((t-.78)*5),drape=.0026*hem*Math.sin(77*t+5*a)+.0015*hem*Math.sin(146*t+13*a);
  const h=y-.030*Math.max(0,c)**2*clamp(1-5*t)+.004*hem*Math.sin(4*a+.34);
  return [(rx+d+wrinkle)*s,h,z+(rz+d+wrinkle+drape)*c+.027*c*s*s];
 };
 const panel=(obj,N,M,point,bone=0)=>obj.grid(N,M,(u,v)=>{
  const p=point(u,v),dx=sub(point(u+.0002,v),point(u-.0002,v)),dy=sub(point(u,v+.0002),point(u,v-.0002));
  return [p,unit(cross(dy,dx))];
 },bone);
 panel(shirt,144,72,(u,v)=>torso(u*tau,v));
 // A short facing runs under the collar and into the original neck ring.
 panel(neck,112,8,(u,v)=>{
  const a=u*tau,p=torso(a,0,-.0006),upper=[.049*Math.sin(a),1.515,.037+.046*Math.cos(a)];
  return add(upper,sub(p,upper),v);
 });
 for(const [a,b] of [[0,.029],[.965,1]])panel(rib,144,6,(u,v)=>torso(u*tau,a+(b-a)*v,.0014+.001*Math.sin(v*Math.PI)));
 const tube=(mesh,bone,rows,wrinkle=0)=>{
  const [p,q]=root.RoyaleHuman.rig[bone],axis=unit(sub(q,p)),e=unit(cross([0,0,1],axis)),f=cross(axis,e);
  mesh.grid(56,24,(u,v)=>{
   const [t,r]=interp(rows,v),a=u*tau;
   const shift=wrinkle*(.53*Math.cos(8*a+2*v)+.31*Math.sin(15*a-3*v)+.14*Math.sin(33*v+4*a));
   const n=add(e.map(x=>x*Math.cos(a)),f,Math.sin(a));
   return [add(add(p,sub(q,p),t),n,r+shift),n];
  },bone);
 };
 for(const bone of [1,7]){
  tube(shirt,bone,[[-.27,.004],[-.235,.041],[-.17,.063],[-.07,.077],[.04,.085],[.30,.084],[.51,.081],[.66,.081],[.67,.074],[.64,.055]],.0048);
  tube(rib,bone,[[.605,.081],[.619,.082],[.651,.082],[.66,.081]],.0048);
 }
 // Measure the chain on the front of the shirt. The back is a shorter arc
 // over the collar. Each stone has a metal seat and a raised bright crown.
 const jewel=(p,r,bone=0)=>{
  metal.ball(p,[r*1.11,r*1.11,r*1.04],bone,8);
  gems.ball(add(p,[0,0,.0013]),[r,r,r],bone,8);
 };
 const chain=[];
 for(let i=0;i<=120;i++){
  const t=i/120,x=Math.abs(t*2-1),s=t<.5?-1:1;
  const row=.342-.331*x**1.25,angle=s*Math.asin(Math.min(1,.077*x/interp(chest,row)[1]));
  const point=torso(angle,row,.006);
  point[1]+=.004*clamp((x-.84)/.16);
  chain.push(point);
 }
 // Space beads by geodesic distance, so they also meet on the steep
 // section over the shoulders, with a much thinner continuous wire below.
 const necklace=[...chain];
 for(let i=1;i<=88;i++){
  const a=Math.PI*(.5+i/88);
  const point=torso(a,.012,.0046);
  point[1]+=.0045*Math.sin(a)**4-.001;
  necklace.push(point);
 }
 necklace.push(chain[0]);
 const lengths=[0];
 for(let i=1;i<necklace.length;i++)lengths.push(lengths[i-1]+Math.hypot(...sub(necklace[i],necklace[i-1])));
 const total=lengths.at(-1),count=Math.round(total/.0103);
 let segment=1;
 for(let i=0;i<count;i++){
  const dist=i*total/count;
  while(lengths[segment]<dist)segment++;
  const t=(dist-lengths[segment-1])/(lengths[segment]-lengths[segment-1]);
  const a=necklace[segment-1],b=necklace[segment];
  jewel(add(a,sub(b,a),t),.0046);
 }
 metal.grid(6,necklace.length-1,(u,v,i)=>{
  const t=unit(sub(necklace[Math.min(necklace.length-1,i+1)],necklace[Math.max(0,i-1)]));
  const e=unit(cross(t,[0,1,0])),f=cross(t,e);
  const n=add(e.map(x=>Math.cos(u*tau)*x),f,Math.sin(tau*u));
  return [add(necklace[i],n,.0014),n];
 });
 for(let i=1;i<=6;i++){
  const p=torso(0,.342+i*.017,.008);
  if(i<6)jewel(p,.0043);
  else {metal.ball(p,[.007,.010,.005]);gems.ball(add(p,[0,0,.002]),[.0057,.0088,.0048]);}
 }
 for(const bone of [6,12]){
  const side=bone===6?1:-1;
  for(let i=0;i<6;i++){
   const z=.056+i*.0134,y=.13-(z-.056)*.5;
   laces.grid(16,6,(u,v)=>{
    const x=(u-.5)*.064,k=v*tau,n=[0,Math.sin(k),Math.cos(k)];
    return [[side*.196+x,y-.011*(x/.032)**2+n[1]*.0023,z+n[2]*.003+i%2*x*.065],n];
   },bone);
  }
 }
 // A linked bracelet and a dial sit on the outside of the right wrist.
 const [p,q]=root.RoyaleHuman.rig[8],axis=unit(sub(q,p)),e=unit(cross([0,0,1],axis)),f=cross(axis,e);
 const wrist=add(p,sub(q,p),.896);
 tube(metal,8,[[.846,.033],[.850,.036],[.944,.035],[.950,.032]]);
 for(let i=0;i<22;i++){
  const a=tau*i/22,dir=add(e.map(x=>x*Math.cos(a)),f,Math.sin(a));
  for(let k=-1;k<=1;k++)metal.ball(add(add(wrist,dir,.035),axis,k*.008),[.005,.0046,.005],8,6);
 }
 const dir=unit(add(f,e,-.54)),center=add(wrist,dir,.037);
 for(const [mesh,r,depth] of [[metal,.023,.004],[dial,.018,.006],[gems,.003,.008]]){
  const lat=unit(cross(axis,dir));
  mesh.grid(36,8,(u,v)=>{
   const a=tau*u,b=Math.PI*.5*v,side=add(lat.map(x=>x*Math.cos(a)),axis,Math.sin(a));
   return [add(add(center,side,r*Math.sin(b)),dir,depth*Math.cos(b)),unit(add(dir,side,.35*Math.sin(b)))];
  },8);
 }
 return {shirt,rib,neck,gems,metal,dial,laces};
}
async function load(r){
 const [face,arms]=await Promise.all([r.loadImage(root.RoyaleSkins.get('drake').portrait),r.loadImage(root.RoyaleDrakeArms)]);
 r.drakeImages={face,arms};
}
function create(r){
 const {face,arms}=r.drakeImages,head=braids(),outfit=tailor(),jewels=outfit.gems;
 const native=r.mesh(body()),parts={};
 for(const [id,part] of Object.entries(r.humanMeshes.sport))parts[id]={...part,buffers:native.buffers};
 head.plaits.upload(r);head.ties.upload(r);
 for(const side of [-1,1])jewels.ball([side*.0785,1.5975,.0595],[.0044,.0044,.0047]);
 for(const piece of Object.values(outfit))piece.upload(r);
 return {head,parts,outfit,face:r.texture(face,1024),arms:r.texture(arms,1024),jewels};
}
function draw(r,a,model){
 if(!r.drakeImages)return;
 const m=r.drake||(r.drake=create(r)),parts=m.parts,{shirt,rib,metal,dial}=m.outfit;
 for(const id of ['coat','pants','skin'])r.draw(parts[id],model,[1,1,1,1],m.arms,15,.04);
 r.draw(parts.shoes,model,[.99,.99,.97,1],r.white,16,.14);
 r.draw(m.outfit.laces.mesh,model,[1.16,1.15,1.13,1],r.white,1,.08);
 r.draw(m.outfit.neck.mesh,model,[.817,.551,.401,1],r.white,20,.02);
 r.draw(shirt.mesh,model,[.111,.12,.137,1],r.white,17,.03);
 r.draw(rib.mesh,model,[.092,.1,.116,1],r.white,17,.03);
 r.draw(metal.mesh,model,[.75,.79,.84,1],r.white,18,.74);
 r.draw(dial.mesh,model,[.28,.32,.35,1],r.white,18,.59);
 r.draw(r.portraitMeshes.drake,model,[1,1,1,1],m.face,14,.04);
 r.draw(m.head.plaits.mesh,model,[.159,.148,.144,1],r.white,19,.24);
 r.draw(m.head.ties.mesh,model,[.07,.06,.065,1],r.white,1,.15);
 r.draw(m.jewels.mesh,model,[1.16,1.2,1.25,1],r.white,18,.78);
}
const material=`
 if(uMode>13.5&&uMode<14.5)base.rgb=drakeHead(vRest,vUV);
 if(uMode>14.5&&uMode<15.5)base.rgb=drakeBody(vRest,normalize(vRestNormal),vUV);
 if(uMode>15.5&&uMode<16.5){
  float y=vRest.y,z=vRest.z,x=abs(abs(vRest.x)-.196);
  float stripe=step(abs(y-(.052+.25*abs(z-.09))),.003)*smoothstep(.032,.049,x);
  float heel=(1.-smoothstep(-.044,-.026,z))*smoothstep(.043,.067,y);
  float tongue=(1.-smoothstep(.023,.026,x))*smoothstep(.121,.132,y);
  stripe=max(stripe,max(heel,tongue));
  if(y>.126&&z<.072)stripe=max(stripe,smoothstep(.126,.143,y));
  float trim=max(stripe,max(1.-smoothstep(.021,.026,y),step(y,.043)*(1.-smoothstep(-.01,.04,z))));
  base.rgb=mix(base.rgb,vec3(.078,.08,.096),trim);
 }
 if(uMode>19.5)base.rgb+=.048*(drakeNoise(vec2(vRest.x*727.+vRest.y*261.,vRest.y*1159.+vRest.z*369.))-.5);
 if(uMode>16.5&&uMode<17.5)base.rgb*=.93+.14*drakeNoise(vUV*vec2(810.,490.));
`;
const lighting=`
 if(uMode>13.5&&uMode<14.5){
  float key=max(0.,dot(n,normalize(vec3(.32,.68,.78))));
  float exposed=smoothstep(1.516,1.536,vRest.y);
  color=base.rgb*(vec3(.79,.775,.76)+mix(.102,.19*key+.105*diffuse,exposed))+.018*pow(max(0.,dot(n,halfway)),22.)*exposed;
 }
 if((uMode>14.5&&uMode<15.5&&base.r>.18)||uMode>19.5){
  float key=max(0.,dot(n,normalize(vec3(.32,.68,.78))));
  float exposed=smoothstep(1.515,1.533,vRest.y)+1.-smoothstep(1.425,1.465,vRest.y);
  color=base.rgb*(vec3(.79,.775,.76)+mix(.102,.19*key+.105*diffuse,exposed));
 }
 if(uMode>17.5&&uMode<18.5){
  vec3 ray=reflect(-view,n);
  float facet=.5+.5*sin(16.*ray.x+9.*ray.y)*cos(16.*ray.z);
  color=base.rgb*(.50+.32*abs(ray.y)+.41*facet)+vec3(.45)*pow(facet,7.);
 }
 if(uMode>18.5&&uMode<19.5){
  float fibre=.86+.14*sin(vUV.x*109.+vUV.y*63.);
  color=base.rgb*(.70+.49*diffuse)*fibre+vec3(.065)*pow(max(0.,dot(n,halfway)),11.);
 }
`;
root.RoyaleDrake={draw,load,fragment:fragment+garment,material,lighting,braids,tailor,body};
})(window);
