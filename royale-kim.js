'use strict';
(function(root){
const tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
const add=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]),sub=(a,b)=>add(a,b,-1);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
const along=(a,b,t)=>add(a,sub(b,a),t),unpack=(s,T=Float32Array)=>new T(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer);
const bell=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
class Surface{
 constructor(){this.p=[];this.n=[];this.uv=[];this.ix=[];this.j=[];this.w=[]}
 vertex(p,n,u,v,bone){
  const i=this.p.length/3;
  this.p.push(...p);this.n.push(...n);this.uv.push(u,v);this.j.push(bone,0,0,0);this.w.push(1,0,0,0);
  return i;
 }
 grid(cols,rows,sample,bone=0){
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows,[p,n]=sample(u,v,j),k=this.vertex(p,n,u,v,bone);
   if(i<cols&&j<rows)this.ix.push(k,k+1,k+cols+1,k+cols+1,k+1,k+cols+2);
  }
 }
 sheet(cols,rows,fn,bone=0,sign=1){
  this.grid(cols,rows,(u,v)=>{
   const du=sub(fn(clamp(u+.0001),v),fn(clamp(u-.0001),v)),dv=sub(fn(u,clamp(v+.0001)),fn(u,clamp(v-.0001)));
   return [fn(u,v),unit(sign>0?cross(dv,du):cross(du,dv))];
  },bone);
 }
 ball(c,r,bone=0,N=12){
  this.grid(N,7,(u,v)=>{
   const a=tau*u,b=Math.PI*v,n=[Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)];
   return [n.map((x,i)=>c[i]+r[i]*x),unit(n.map((x,i)=>x/r[i]))];
  },bone);
 }
 tube(steps,radius,point,bone=0,cols=7){
  const path=Array.from({length:steps+1},(_,i)=>point(i/steps));let e;
  const frames=path.map((c,i)=>{
   const t=unit(sub(path[Math.min(i+1,steps)],path[Math.max(0,i-1)]));
   if(!e)e=Math.abs(t[2])<.9?[0,0,1]:[0,1,0];
   e=unit(add(e,t,-dot(t,e)));return [e,cross(t,e)];
  });
  this.grid(cols,steps,(u,v,i)=>{
   const [e,f]=frames[i],n=add(e.map(x=>Math.cos(u*tau)*x),f,Math.sin(u*tau));
   return [add(path[i],n,typeof radius==='function'?radius(v):radius),n];
  },bone);
 }
 upload(r){
  if(this.p.length/3>65535)throw Error('Kim mesh exceeds WebGL 1 index limit');
  const gl=r.gl,m=this.mesh=r.mesh(this);m.indexBuffer=gl.createBuffer();m.count=this.ix.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(this.ix),gl.STATIC_DRAW);
 }
}
// The ankle sits over the heel, with the forefoot kept flat. The foot bone
// has the same inclination at rest as the CC0 rig, so pitch is additive.
const fit={
 hip:.098,stance:.081,shoulder:.164,height:.137,lengths:[.405,.403,Math.hypot(.064,.128)],
 clearance(pitch){return this.height*Math.cos(pitch)+.193*Math.sin(pitch)},
 previewLeg(side,hip){
  const ankle=[side*.066,this.height,side*.037];
  return {hip,knee:[side*.080,.533,.036+side*.019],ankle,toe:add(ankle,[0,-.064,.128]),pitch:0};
 },
 previewArms(){return [1,-1].map(s=>({
  shoulder:[s*this.shoulder,1.4,.021],elbow:[s*.211,1.155,.008],wrist:[s*.244,.905,.054],
  hand:[s*.245,.868,.059]
 }))}
};
const fragment=`
float kimBell(float x,float c,float r){float t=(x-c)/r;return exp(-t*t);}
vec3 kimSkin(vec3 p){
 float grain=drakeNoise(vec2(p.x*1219.+p.z*635.,p.y*1353.+p.z*218.))-.5;
 float mottle=drakeNoise(vec2(p.x*156.+p.z*83.,p.y*164.+p.z*34.))-.5;
 return vec3(.885,.663,.505)+.043*grain+.025*mottle;
}
vec3 kimSide(vec2 pixel,vec3 skin){
 vec2 st=(clamp(pixel,vec2(323.,365.),vec2(857.,1340.))+vec2(1178.,-354.))/2048.;
 st.y=1.-st.y;
 vec3 photo=texture2D(uTex,st).rgb;
 vec3 local=texture2D(uTex,st-vec2(0.,.5)).rgb;
 float luma=dot(local,vec3(.39,.50,.11));
 vec3 detail=photo-local;
 vec3 tone=skin*(.754+.42*luma)+detail*1.03+vec3(.019,-.002,-.009);
 float tip=smoothstep(414.,467.,pixel.x)*(1.-smoothstep(538.,565.,pixel.x));
 tip*=smoothstep(602.,638.,pixel.y)*(1.-smoothstep(682.,707.,pixel.y));
 return tone*(1.-.54*tip*(1.-smoothstep(.32,.66,photo.r)));
}
vec3 kimHead(vec3 p,vec2 uv){
 float x=abs(p.x),y=p.y,z=p.z;
 vec3 skin=kimSkin(p);
 vec2 ep=vec2((z-.045)*63.,(y-1.621)*37.);
 float ear=smoothstep(.062,.074,x)*(1.-smoothstep(.068,.086,z))*(1.-smoothstep(1.639,1.657,y));
 skin-=ear*(.052+.25*kimBell(length(ep-vec2(.13,-.04)),0.,.61))*vec3(.8,1.,.73);
 float pigment=drakeNoise(vec2(atan(x,z-.048)*115.,y*1380.))-.5;
 vec3 src=texture2D(uTex,uv).rgb;
 // Exclude the framing hair from the licensed portrait. Widen the blend
 // under the outer canthi, and retain the complete eyebrows and eyelashes.
 vec2 pixel=vec2(uv.x,1.-uv.y)*573.333;
 float margin=mix(13.,88.,smoothstep(127.,247.,pixel.y));
 margin+=26.*smoothstep(271.,330.,pixel.y);
 margin-=25.*smoothstep(367.,427.,pixel.y)+52.*smoothstep(421.,496.,pixel.y);
 float limit=margin-13.*smoothstep(269.,300.,pixel.x)*(1.-smoothstep(285.,319.,pixel.y));
 float mask=smoothstep(.082,.115,z)*(1.-smoothstep(limit-26.,limit,abs(pixel.x-273.)));
 mask*=smoothstep(1.524,1.548,y)*(1.-smoothstep(1.671,1.691,y));
 mask*=max(smoothstep(1.607,1.627,y),smoothstep(.26,.65,src.r));
 // Extend the skin under the softly blended temples, retaining the brow arch.
 float high=1.-smoothstep(201.,238.,pixel.y);
 mask*=1.-high*smoothstep(.016,.039,x);
 mask*=1.-smoothstep(1.656,1.668,y)*smoothstep(.019,.032,x);
 float eyeBox=(1.-smoothstep(.046,.057,x))*smoothstep(1.605,1.628,y)*(1.-smoothstep(1.657,1.665,y))*smoothstep(.088,.115,z);
 mask=max(mask,eyeBox);
 mask=max(mask,(1.-smoothstep(.028,.039,x))*kimBell(y,1.570,.015)*smoothstep(.096,.126,z));
 // The photograph's narrow right temple is partly hidden behind a loose
 // lock. Use the exposed opposite brow only at its outer end.
 vec2 reflected=vec2(547./573.333-uv.x,uv.y-.011);
 float eyebrow=smoothstep(.031,.043,p.x)*smoothstep(1.636,1.656,y);
 src=mix(src,texture2D(uTex,reflected).rgb,eyebrow);
 float lids=kimBell(y,1.639,.015)*kimBell(x,.032,.021);
 float mouth=kimBell(y,1.571,.012)*kimBell(x,0.,.027);
 src*=vec3(.995,.885,.856)+.035*smoothstep(-.045,.037,p.x);
 src+=vec3(.009,.013,.022)+.024*pigment;
 src*=1.+.129*lids-.029*mouth;
 src+=mouth*vec3(.010,-.017,.020);
 // Parameterize the second photograph by distance around the cheek.
 // The frontal projection loses horizontal density towards the temples.
 float angle=atan(x,z-.045);
 float arc=clamp(angle,.15,1.45);
 vec2 oblique=vec2(235.+531.*arc-76.*arc*arc-135.*max(0.,arc-.55),750.-5050.*(y-1.638));
 // The 2012 source has a much warmer flash. Keep local contrast and
 // remove its broad colour cast with the low-frequency copy in the atlas.
 oblique+=vec2(46.,6.)*smoothstep(.40,.63,arc)*kimBell(y,1.655,.012);
 vec3 side=kimSide(oblique,skin);
 float browTail=kimBell(y,1.653,.009);
 float outer=smoothstep(.385+.013*browTail,.565-.038*browTail,angle);
 float temple=1.-smoothstep(1.663,1.710,y);
 float extent=655.-158.*smoothstep(1.643,1.690,y);
 extent-=186.*(1.-smoothstep(1.541,1.592,y));
 float valid=(1.-smoothstep(extent-50.,extent,oblique.x))*smoothstep(1.537,1.56,y)*temple;
 float cheek=outer*valid*smoothstep(.063,.092,z);
 // Keep the 2014 eye, its lashes and the lip corners. Only the exposed
 // temple and brow end cross the outer limit of the original photograph.
 float eye=kimBell(y,1.638,.012)*(1.-smoothstep(.043,.052,x));
 float chin=kimBell(y,1.570,.019)*(1.-smoothstep(.027,.043,x));
 cheek*=1.-max(eye,chin);
 vec3 base=mix(mix(skin,src,mask),side,cheek);
 // Project the helix and concha separately in the plane of the pinna.
 // Stop above the photographed stud, leaving the modeled earring clear.
 vec2 pinna=vec2(783.-(z-.047)*4200.,699.+(1.644-y)*5000.);
 float helix=smoothstep(.066,.072,x)*smoothstep(.029,.039,z)*(1.-smoothstep(.060,.068,z));
 helix*=smoothstep(1.600,1.606,y)*(1.-smoothstep(1.642,1.647,y));
 base=mix(base,kimSide(pinna,skin),helix*.86);
 return base;
}
`;
const material=`
 if(uMode>29.5&&uMode<30.5)base.rgb=kimHead(vRest,vUV);
 if(uMode>30.5&&uMode<31.5)base.rgb=kimSkin(vRest);
 if((uMode>32.5&&uMode<33.5)||(uMode>34.5&&uMode<35.5)){
  vec3 p=vRest;
  float grain=drakeNoise(vec2(p.x*1256.+p.z*712.,p.y*1870.+p.z*737.))-.5;
  float rib=sin(2021.*(p.x+.65*p.z))*sin(p.y*1841.);
  float sideSeam=kimBell(abs(vUV.x-.5),.25,.0022);
  float zip=kimBell(vUV.x,.5,.0029)*smoothstep(.80,.97,p.y);
  float hem=smoothstep(.974,.984,vUV.y);
  vec3 knit=vec3(.087,.084,.105)+.022*grain+.004*rib;
  if(uMode<33.5)knit*=1.-.24*sideSeam-.27*zip-.17*hem;
  if(uMode>34.5){
   float edge=.064+.102*pow(clamp((1.484-p.y)/.20,0.,1.),1.27);
   float fabric=(1.-smoothstep(edge-.001,edge+.001,abs(p.x)))*(1.-smoothstep(.33,.51,vUV.x));
   fabric=max(fabric,(1.-smoothstep(1.292,1.328,p.y))*(1.-smoothstep(.30,.61,vUV.x)));
   knit*=1.-.28*kimBell(abs(p.x),edge-.002,.0016);
   knit=mix(kimSkin(p),knit,fabric);
  }
  base.rgb=knit;
 }
 if(uMode>35.5&&uMode<36.5){
  vec3 p=vRest;
  float flow=atan(p.x,p.y-1.675+.11*(p.z+.045));
  float lock=drakeNoise(vec2(78.*flow+1.7*p.z,10.*p.z))-.5;
  float fibre=drakeNoise(vec2(273.*flow+3.1*p.z,19.*p.z))-.5;
  float fine=drakeNoise(vec2(578.*flow,32.*p.z))-.5;
  base.rgb=vec3(.091,.080,.086)+.058*lock+.078*fibre+.048*fine;
  float root=drakeNoise(vec2(694.*flow,33.*p.z));
  float edge=vUV.y+.004*(root-.5)+.0016*lock;
  base.a=smoothstep(.0012,.0068,edge);
 }
 if(uMode>31.5&&uMode<32.5){
  float fibre=drakeNoise(vec2(vUV.x*185.,vUV.y*4.))-.5;
  float fine=drakeNoise(vec2(vUV.x*496.,vUV.y*8.))-.5;
  base.rgb=uColor.rgb+.076*fibre+.065*fine;
 }
`;
const lighting=`
 if(uMode>29.5){
  vec3 key=normalize(vec3(.36,.72,.74));
  float soft=max(0.,dot(n,key)),rim=pow(1.-clamp(dot(n,view),0.,1.),3.);
  float shine=pow(max(0.,dot(n,normalize(view+key))),20.);
  color=base.rgb*(.708+.275*soft+.135*diffuse)+.018*rim;
  if(uMode<30.5)color=base.rgb*(.824+.149*soft+.098*diffuse)+.014*shine;
  if((uMode>35.5&&uMode<36.5)||(uMode>31.5&&uMode<32.5)){
   color=base.rgb*(.68+.46*soft+.27*diffuse)+vec3(.078,.076,.088)*shine+.030*rim;
  }
  if(uMode>32.5&&uMode<35.5){
   color=base.rgb*(.58+.37*soft+.31*diffuse)+vec3(.026,.028,.034)*rim+.018*shine;
   if(uMode>33.5&&uMode<34.5)color+=.085*shine+.038*rim;
   if(uMode>34.5&&base.r>.22)color=base.rgb*(.708+.275*soft+.135*diffuse)+.018*rim;
  }
 }
`;
// Cranial radii in mm, measured every 10 degrees about z=45 mm on the
// portrait mesh. Bridge the pinna instead of growing hair over its surface.
const crown=[
 [1550,111,108,102,94,83,74,63,51,48,48,49,51,53,54,54,56,59,62,63],
 [1570,116,112,106,98,86,75,66,56,54,54,55,55,55,55,57,58,61,63,63],
 [1590,116,109,105,96,86,77,71,66,62,60,61,60,61,61,61,61,64,67,68],
 [1610,123,105,107,104,93,83,76,71,68,66,66,67,67,67,70,72,73,75,77],
 [1630,110,100,103,101,93,82,75,71,69,69,70,70,71,72,75,78,80,83,86],
 [1650,110,110,109,103,91,78,72,69,67,67,69,71,71,74,77,81,85,87,90],
 [1670,111,112,108,99,86,75,69,67,66,66,67,70,70,73,78,82,85,87,90],
 [1690,106,106,103,95,82,73,68,65,64,64,66,69,70,72,76,80,84,85,87],
 [1710,97,97,93,86,78,70,65,62,61,61,62,65,68,69,72,76,79,79,80],
 [1720,91,90,87,82,73,67,62,59,58,58,59,60,64,67,68,71,75,75,76],
 [1730,83,80,77,73,67,61,57,54,53,52,53,55,58,61,65,65,65,65,67],
 [1740,71,68,64,60,54,51,48,46,45,44,45,47,49,50,53,56,55,55,56],
 [1745,59,56,54,49,46,42,40,39,37,37,38,39,41,42,43,42,43,45,47],
 [1750,43,41,38,36,33,30,29,27,26,25,26,27,29,31,30,30,29,29,31]
];
const roots=[[0,1711],[10,1715],[21,1714],[29,1707],[37,1689],[44,1674],
 [51,1668],[55,1662],[60,1644],[63,1636],[66,1638],[73,1646],[82,1649],
 [90,1646],[97,1624],[102,1604],[115,1588],[140,1570],[167,1559],[180,1557]];
function scalp(){
 const cap=new Surface(),cols=320,rows=82;
 cap.grid(cols,rows,(u,v)=>{
  const a=(u-.5)*tau,deg=Math.abs(a)*360/tau;
  const root=profile(roots,deg)[1]-2+.42*Math.sin(23*a)+.27*Math.sin(59*a+.7);
  const y=root+(1754.5-root)*Math.sin((.38*v+.62*v*v)*Math.PI/2);
  const ring=profile(crown,Math.min(1750,y)),i=Math.min(17,Math.floor(deg/10))+1,t=deg/10-i+1;
  const p=ring[i],q=ring[i+1],m=(q-ring[i===1?2:i-1])*.5,n=(ring[i===18?18:i+2]-p)*.5;
  const r=(p+(q-p)*smooth(t)+t*(1-t)*(m*(1-t)-n*t))*Math.sqrt(Math.min(1,(1754.5-y)/4.5));
  const x=r*Math.sin(a),z=45+r*Math.cos(a);
  // A common comb direction for the relief and fine fibres, converging
  // on the base of the ponytail. Round the roots down into the skin.
  const flow=Math.atan2(x,y-1675+.11*(z+45));
  const wave=.43*Math.sin(32*flow+.019*z)+.26*Math.sin(49*flow-.008*z)+.13*Math.cos(76*flow);
  const rise=smooth((y-1654)/100),edge=smooth((y-root)/7);
  const lift=-2.3+edge*(6.6+1.55*rise+wave*Math.min(1,r/21));
  const radius=r+lift*Math.sqrt(1-rise*rise);
  return [[radius*Math.sin(a)*.001,(y+lift*rise)*.001,(45+radius*Math.cos(a))*.001],[0,1,0]];
 });
 // Store distance from the local hairline so fine roots can taper over
 // the same few millimetres at the forehead, temple and nape.
 for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
  const k=j*(cols+1)+i;
  cap.uv[2*k+1]=cap.p[k*3+1]-cap.p[i*3+1];
 }
 normalise(cap);
 for(let j=0;j<=rows;j++){
  const i=j*(cols+1)*3,k=i+cols*3;
  for(let d=0;d<3;d++)cap.n[i+d]=cap.n[k+d]=(cap.n[i+d]+cap.n[k+d])*.5;
 }
 for(let i=rows*(cols+1)*3;i<cap.n.length;i+=3){cap.n[i]=cap.n[i+2]=0;cap.n[i+1]=1}
 return cap;
}
function hair(){
 const tail=new Surface(),tie=new Surface(),flyaway=new Surface(),stud=new Surface();
 const path=t=>[.012*Math.sin(5.1*t)*t,1.675+.035*Math.sin(t*5.2)*Math.exp(-t*5)-.38*t*t,-.038-.104*(1-Math.exp(-7*t))-.025*t+.015*Math.sin(t*5)];
 const locks=Array.from({length:116},(_,i)=>{
  const a=i*2.39996323,r=Math.sqrt((i+.5)/116),end=.912+.087*Math.sin(12.54*i+.9)**2;
  return {a,r,end};
 });
 function frame(t){
  const axis=unit(sub(path(t+.0001),path(t-.0001)));
  const e=unit(cross(axis,[1,0,0]));
  return [unit(cross(e,axis)),e];
 }
 const point=(t,a,r)=>{
  const [e,f]=frame(t),radius=(.022+.018*smooth((t-.11)/.34)-.011*t)*(.12+.88*smooth((1.015-t)/.18));
  return add(add(path(t),e,r*radius*Math.cos(a)),f,r*radius*Math.sin(a)*.78);
 };
 tail.sheet(64,78,(u,v)=>point(v,tau*u,.91));
 for(const [i,{a,r,end}] of locks.entries()){
  const radius=(i%7===0?.0007:.0018)+.0023*(1-r);
  const fn=t=>point(t*end,a+.12*Math.sin(5*t+i*.45)*t,(.66+.36*r)*(.97+.098*Math.sin(i+6*t)*t));
  flyaway.tube(42,t=>radius*(1-.96*smooth((t-.69)/.31)),fn,0,6);
 }
 tie.sheet(52,12,(u,v)=>point(.077+.036*v,tau*u,1.12+.05*Math.sin(3*tau*v)));
 for(const s of [-1,1])stud.ball([s*.073,1.598,.059],[.0035,.0039,.0036],0,12);
 return {tail,tie,flyaway,stud,scalp:scalp()};
}
// Monotone height samples for the fitted bodice and the pencil skirt.
// Smooth interpolation keeps the profile and highlight continuous at each row.
function profile(rows,t){
 let i=1;while(i<rows.length-1&&t>rows[i][0])i++;
 const a=rows[i-1],b=rows[i],c=rows[Math.max(0,i-2)],d=rows[Math.min(rows.length-1,i+1)];
 const span=b[0]-a[0],u=clamp((t-a[0])/span);
 return a.map((v,k)=>v+(b[k]-v)*smooth(u)+span*u*(1-u)*((1-u)*(b[k]-c[k])/(b[0]-c[0])-u*(d[k]-v)/(d[0]-a[0])));
}
const cut=[
 [.340,.126,.094,.017],[.438,.133,.097,.016],[.530,.142,.098,.019],[.660,.163,.116,.016],
 [.755,.186,.134,.003],[.834,.202,.149,-.008],[.900,.205,.152,-.012],[.973,.192,.141,-.005],
 [1.046,.160,.117,.012],[1.105,.141,.102,.017],[1.155,.145,.109,.023],[1.205,.161,.119,.030],
 [1.256,.169,.132,.034],[1.293,.166,.134,.034],[1.351,.151,.117,.028],[1.43,.137,.089,.022]
];
function normalise(mesh){
 const {p,n,ix}=mesh;n.fill(0);
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3,dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2],ex=p[c]-p[a],ey=p[c+1]-p[a+1],ez=p[c+2]-p[a+2];
  const x=dy*ez-dz*ey,y=dz*ex-dx*ez,z=dx*ey-dy*ex;
  for(let k=i;k<i+3;k++){const j=ix[k]*3;n[j]+=x;n[j+1]+=y;n[j+2]+=z}
 }
 for(let i=0;i<n.length;i+=3){
  const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l;
 }
}
function body(){
 // Keep the CC0 fingers, joint weights, clavicles and shoulder transitions.
 // Remap each arm in its own local frame and the rib cage in polar sections.
 const h=root.RoyaleHuman,base=h.variants.sport,part=new Surface();
 const p=part.p=unpack(base.p),j=part.j=unpack(h.joints),w=part.w=unpack(h.weights);
 part.n=new Float32Array(p.length);part.uv=new Float32Array(p.length/3*2);
 const used=new Set();
 for(const region of ['coat','skin']){
  const ix=unpack(h.indices[region],Uint16Array);
  for(let i=0;i<ix.length;i+=3){
   const f=[ix[i],ix[i+1],ix[i+2]];
   if(!f.some(k=>p[3*k+1]>1.193||Math.abs(p[3*k])>.265))continue;
   part.ix.push(...f);for(const k of f)used.add(k);
  }
 }
 for(const i of used){
  const k=3*i,x=p[k],y=p[k+1],z=p[k+2],side=Math.sign(x),a=Math.abs(x);
  let arm=0,forearm=0,hand=0;
  for(let q=4*i;q<4*i+4;q++){
   const bone=j[q]%6;
   if(bone>=1&&bone<=3)arm+=w[q];
   if(bone===2||bone===3)forearm+=w[q];
   if(bone===3)hand+=w[q];
  }
  const b=side>0?1:7,point=[x,y,z],armPoint=[0,0,0];
  const sleeve=y>=1.22&&y<1.49;
  if(sleeve){
   const waist=clamp(1-Math.abs(y-1.03)/.32);
   point[0]-=side*.008*(.5+waist*.6)*(1-arm);
   point[2]-=Math.sign(z)*(.008*(1-arm*.45)+(Math.sin(y*135+x*23)*.0035+Math.sin(y*79-z*60)*.002)*(.35+waist));
  }
  for(const [bone,weight,scale] of [[b,1-forearm,.814],[b+1,forearm-hand,.838],[b+2,hand,.891]]){
   const [start,end]=h.rig[bone],axis=sub(end,start);
   const v=sub(point,start),center=add(start,axis,dot(v,axis)/dot(axis,axis));
   const slim=along(center,point,scale);
   for(let d=0;d<3;d++)armPoint[d]+=slim[d]*weight;
  }
  let torso=[point[0]*.876,y,.023+(point[2]-.023)*.89];
  const neck=smooth((y-1.465)/.05);
  torso[0]=torso[0]*(1-neck)+x*.88*neck;
  torso[2]=torso[2]*(1-neck)+z*neck;
  const [_,rx,rz,cz]=profile(cut,y),ang=Math.atan2(point[0]/.157,(point[2]-.033)/.121);
  const c=Math.cos(ang),s=Math.sin(ang),bust=.015*bell(y,1.278,.076)*Math.max(0,c)*bell(Math.abs(s),.52,.40);
  const depth=1-.093*smooth((1.26-y)/.034);
  const chest=[s*rx*depth,y,cz+c*rz*depth+bust];
  const half=smooth((1.427-y)/.107);
  torso=along(torso,chest,half);
  const blend=smooth((arm-.11)/.77);
  const v=along(torso,armPoint,blend);p.set(v,k);
  part.uv[i*2]=arm;part.uv[i*2+1]=a;
 }
 normalise(part);
 return part;
}
function bodice(){
 const dress=new Surface(),collar=new Surface(),edge=new Surface();
 function shape(u,v){
  const y=1.266-.426*v,[_,rx,rz,cz]=profile(cut,y),a=u*tau,s=Math.sin(a),c=Math.cos(a);
  const side=Math.abs(s),ease=.0035*bell(y,1.064,.084)+.0022*bell(y,.917,.084);
  const wrinkle=ease*(Math.sin(147*y+7*a+4*c)+.45*Math.sin(242*y+5*a))*side**1.8;
  const bust=.015*bell(y,1.278,.076)*Math.max(0,c)*bell(side,.52,.40);
  const edge=-.005*smooth((.04-v)/.04)+.001;
  return [(rx+wrinkle+edge)*s,y,cz+(rz+wrinkle+edge)*c+bust];
 }
 dress.sheet(104,96,shape);
 const stand=[[0,.054,.056,.034,1.537],[.09,.060,.064,.034,1.534],[.19,.061,.064,.034,1.524],[.47,.062,.066,.030,1.504],[.67,.069,.069,.023,1.487],[.91,.076,.071,.021,1.468],[1,.074,.068,.024,1.459]];
 collar.sheet(84,26,(u,v)=>{
  const [_,rx,rz,cz,y]=profile(stand,v),a=u*tau,k=.00085*Math.sin(v*18+1.5*Math.sin(3*a));
  return [(rx+k)*Math.sin(a),y-.006*Math.cos(a)+.0014*Math.sin(3*a+5*v),cz+(rz+k)*Math.cos(a)];
 });
 for(const s of [-1,1])edge.tube(80,.0013,t=>shape(s*.25,t));
 return {dress,collar,edge};
}
// Dynamic ring sections form the convex envelope of the two leg axes. The
// lower hem follows each shin independently, including during jump tuck.
const N=72,M=36;
function skirt(){
 const mesh=new Surface();
 mesh.grid(N,M,()=>[[0,0,0],[0,0,0]]);
 mesh.p=new Float32Array(mesh.p);mesh.n=new Float32Array(mesh.n);
 // grid's default winding is inward for a downward loft.
 for(let i=0;i<mesh.ix.length;i+=3)[mesh.ix[i+1],mesh.ix[i+2]]=[mesh.ix[i+2],mesh.ix[i+1]];
 mesh.rows=Array.from({length:M+1},(_,i)=>profile(cut,.849-.502*i/M));
 return mesh;
}
function drape(mesh,legs,crouch=0){
 const blend=smooth((crouch-.30)/.62);
 // Cubic sections round the knee rather than folding a straight cone at
 // a hinge. The front and rear of each ring tilt with the stride.
 const section=(leg,t)=>{
  const {hip,knee,ankle}=leg;
  const pivot=along(hip,knee,.21),hem=along(knee,ankle,.46);
  const a=along(pivot,knee,.69),b=along(knee,hem,.57);
  const start=.40,end=.83;
  if(t<start)return along(pivot,a,t/start);
  if(t>end)return along(b,hem,(t-end)/(1-end));
  const f=(t-start)/(end-start),c=along(a,knee,f),d=along(knee,b,f);
  return along(c,d,f);
 };
 for(let j=0;j<=M;j++){
  const [y,rx,rz,cz]=mesh.rows[j],t=j/M;
  const centers=legs.map(leg=>section(leg,t));
  const tangents=legs.map(leg=>unit(sub(section(leg,t+.052),section(leg,t-.052))));
  const a=centers[0],b=centers[1],dx=.5*(a[0]-b[0]),dz=.5*(a[2]-b[2]),length=Math.hypot(dx,dz)||.001;
  const bind=.094-.020*t;
  const follow=smooth(t/.60),stretch=smooth(t/.49),rear=smooth((t-.59)/.35);
  const wx=Math.max(.069,rx-bind*.82),wz=rz*.91;
  for(let i=0;i<=N;i++){
   const u=i/N,k=3*(j*(N+1)+i),angle=tau*u,s=Math.sin(angle),c=Math.cos(angle);
   const projected=(s*dx+c*dz)/length,select=Math.tanh(projected*2.35);
   const fold=.0026*Math.sin(14*angle+5*t)*rear+.0017*Math.sin(33*t+6*angle)*t;
   const ex=wx*s+dx*select*.92,ez=wz*c+dz*select;
   const tangent=along(tangents[1],tangents[0],.5+.5*select);
   const tilt=(c*wz*tangent[2]+s*wx*tangent[0])*.78;
   mesh.p[k]=(rx+.001+fold)*s+follow*(ex-rx*s)+stretch*.5*(a[0]+b[0]);
   mesh.p[k+1]=y+stretch*(.5*(a[1]+b[1])-y+select*.5*(a[1]-b[1])+tilt)+.004*rear*Math.sin(5*angle+.7);
   mesh.p[k+2]=cz+(rz+.001+fold)*c+follow*(ez-rz*c)+stretch*(.5*(a[2]+b[2])-cz);
   if(crouch>.30){
    const target=root.RoyaleRenderer.foldedCloth(legs,s,c,t,true);
    for(let d=0;d<3;d++)mesh.p[k+d]+=(target[d]-mesh.p[k+d])*blend;
   }
  }
 }
 normalise(mesh);
 for(let j=0;j<=M;j++)for(let d=0;d<3;d++){
  const i=3*j*(N+1)+d,k=i+N*3;mesh.n[i]=mesh.n[k]=(mesh.n[i]+mesh.n[k])*.5;
 }
 return mesh;
}
// Map local coordinates measured from the ground into the source bind frame.
// The sandal, individual toes, straps and heel each follow the same ankle.
function footwear(){
 const legs=new Surface(),feet=new Surface(),straps=new Surface(),sole=new Surface(),heels=new Surface(),nails=new Surface(),buckles=new Surface();
 const arc=[[-.044,.009,.094,.111],[-.036,.022,.092,.125],[-.019,.030,.091,.145],[.003,.033,.089,.161],[.031,.033,.074,.143],[.063,.033,.044,.107],[.088,.036,.023,.082],[.113,.041,.010,.057],[.133,.043,.008,.040],[.148,.038,.009,.031],[.158,.027,.014,.024],[.162,.010,.014,.020]];
 const base=[[-.049,.002,.088],[-.044,.020,.086],[-.033,.030,.085],[-.013,.034,.084],[.012,.035,.080],[.041,.033,.059],[.069,.033,.032],[.090,.038,.014],[.115,.044,.002],[.140,.046,.001],[.162,.043,.001],[.177,.036,.001],[.186,.026,.002],[.191,.010,.003],[.192,.001,.004]];
 const calf=[[0,.028,.031,.001],[.044,.028,.031,.003],[.106,.032,.036,.003],[.189,.043,.047,-.002],[.27,.052,.059,-.006],[.339,.051,.056,-.004],[.403,.046,.049,.004]];
 for(const side of [1,-1]){
  const bone=side>0?6:12,shin=bone-1;
  const [A,B]=root.RoyaleHuman.rig[bone],axis=unit(sub(B,A)),across=unit(cross([0,0,1],axis)),forward=cross(across,axis);
  const c=2/Math.sqrt(5),s=1/Math.sqrt(5),up=add(axis.map(x=>-s*x),forward,-c),front=add(axis.map(x=>c*x),forward,-s);
  const map=(x,y,z)=>add(add(add(A,across,x),up,y-fit.height),front,z);
  const [knee,ankle]=root.RoyaleHuman.rig[shin],len=Math.hypot(...sub(ankle,knee)),tangent=unit(sub(knee,ankle)),e=unit(cross(tangent,[0,0,1])),f=cross(e,tangent);
  legs.sheet(44,40,(u,v)=>{
   const [h,r,d,z]=profile(calf,.285*(1-v)),a=u*tau;
   return add(add(add(ankle,tangent,h*len/.403),e,r*Math.sin(a)*(.35+.65*smooth(v/.12))),f,z+d*Math.cos(a)*(.35+.65*smooth(v/.12)));
  },shin);
  const crossFoot=(u,z,extra=0)=>{
   const [_,w,b,h]=profile(arc,z),a=tau*u;
   return map(Math.sin(a)*(w+extra),b+.5*(h-b)+(.5*(h-b)+extra)*Math.cos(a),z);
  };
  feet.sheet(56,58,(u,v)=>crossFoot(u,-.044+.206*v),bone);
  const ellipse=(piece,x,y,z,rx,ry,rz)=>{
   piece.grid(18,12,(u,v)=>{
    const a=tau*u,b=Math.PI*v,dx=Math.sin(b)*Math.cos(a),dy=Math.cos(b),dz=Math.sin(b)*Math.sin(a);
    const n=unit(add(add(across.map(q=>q*dx/rx),up,dy/ry),front,dz/rz));
    return [map(x+rx*dx,y+ry*dy,z+rz*dz),n];
   },bone);
  };
  ellipse(feet,0,.137,0,.029,.035,.032);
  for(const [x,z,r,l] of [[-.028,.162,.012,.022],[-.008,.164,.009,.021],[.0085,.162,.0083,.019],[.022,.157,.0072,.017],[.034,.151,.0061,.014]]){
   ellipse(feet,side*x,.010+r*.83,z,r,r*.91,l);
   ellipse(nails,side*x,.010+r*1.63,z+l*.33,r*.64,.0015,l*.36);
  }
  sole.sheet(56,65,(u,v)=>{
   const z=-.049+.241*v,[_,width,h]=profile(base,z),a=tau*u;
   const square=t=>Math.sign(t)*Math.pow(Math.abs(t),.4);
   return map(width*square(Math.sin(a)),h+.0034*(1+square(Math.cos(a))),z);
  },bone);
  const heel=[[0,.017,.089,-.018],[.19,.010,.077,-.019],[.44,.006,.057,-.020],[.9,.004,.009,-.022],[1,.0044,.001,-.022]];
  heels.sheet(28,24,(u,v)=>{
   const [_,radius,y,z]=profile(heel,v);return map(radius*Math.sin(tau*u),y,z+radius*Math.cos(tau*u));
  },bone);
  // A low vamp leaves the nails uncovered. The thin rear strap joins the
  // ankle band to the heel seat, with a tiny hardware loop on the outside.
  straps.sheet(44,8,(u,v)=>crossFoot((u-.5)*.81,.128+.014*v,.0024),bone);
  straps.sheet(52,12,(u,v)=>map(.0325*Math.sin(u*tau),.142+.014*(1-v),.001+.036*Math.cos(u*tau)),bone);
  straps.sheet(12,18,(u,v)=>map((u-.5)*.013,.151-.064*v,-.035-.009*Math.sin(v*Math.PI*.85)),bone);
  for(const sideEdge of [-1,1]){
   straps.tube(22,.0033,t=>map(sideEdge*(.027+.004*t),.148-.060*t,-.013-.012*t),bone);
  }
  for(const h of [.144,.155])buckles.tube(6,.0011,t=>map(side*.032,h,-.007+.014*t),bone);
  for(const z of [-.007,.007])buckles.tube(6,.0011,t=>map(side*.032,.144+.011*t,z),bone);
 }
 return {legs,feet,straps,sole,heels,nails,buckles};
}
async function load(r){
 const [src,side]=await Promise.all([root.RoyaleKimPortrait,root.RoyaleKimOblique].map(photo=>r.loadImage(photo)));
 const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(src,0,0,src.width,src.width,0,0,2048,2048);
 // The front UVs end at x=1490. Fit both side patches into the unused
 // margin, preserving the original face scale and GPU texture footprint.
 for(const offset of [0,1024]){
  ctx.save();ctx.beginPath();ctx.rect(1496,offset,552,1024);ctx.clip();
  if(offset)ctx.filter='blur(12px)';
  ctx.drawImage(side,1178,offset-354);ctx.restore();
 }
 r.kimPhoto=canvas;
}
function create(r){
 const parts={...hair(),...bodice(),...footwear(),body:body(),skirt:skirt()};
 for(const mesh of Object.values(parts))mesh.upload(r);
 return {parts,face:r.texture(r.kimPhoto,2048)};
}
function draw(r,a,model){
 if(!r.kimPhoto)return;
 const m=r.kim||(r.kim=create(r)),parts=m.parts;
 const skin=[.885,.663,.505,1],black=[.065,.058,.068,1];
 const skirt=parts.skirt,gl=r.gl;
 const key=a.legs.flatMap(l=>[...l.knee,...l.ankle]).join();
 if(key!==m.pose){
  drape(skirt,a.legs,a.crouch);
  for(const [index,data] of [skirt.p,skirt.n].entries()){
   gl.bindBuffer(gl.ARRAY_BUFFER,skirt.mesh.buffers[index]);gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
  }
  m.pose=key;
 }
 r.draw(parts.body.mesh,model,skin,r.white,35,.05);
 for(const id of ['legs','feet'])r.draw(parts[id].mesh,model,skin,r.white,31,.05);
 for(const id of ['skirt','dress','collar','edge'])r.draw(parts[id].mesh,model,black,r.white,33,.05);
 for(const id of ['sole','straps','heels'])r.draw(parts[id].mesh,model,black,r.white,34,.21);
 r.draw(parts.buckles.mesh,model,[.85,.70,.47,1],r.white,18,.44);
 r.draw(parts.nails.mesh,model,[.98,.758,.692,1],r.white,1,.24);
 r.draw(r.portraitMeshes.kim,model,[1,1,1,1],m.face,30,.05);
 r.draw(parts.scalp.mesh,model,black,r.white,36,.16);
 for(const id of ['tail','flyaway'])r.draw(parts[id].mesh,model,[.088,.077,.081,1],r.white,32,.16);
 r.draw(parts.tie.mesh,model,[.04,.037,.039,1],r.white,34,.04);
 r.draw(parts.stud.mesh,model,[1.08,.87,.61,1],r.white,18,.64);
}
root.RoyaleKim={load,draw,fit,fragment,material,lighting,hair,body,footwear,bodice,skirt,drape};
})(window);
