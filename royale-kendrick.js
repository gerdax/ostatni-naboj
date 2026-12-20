'use strict';
(function(root){
const tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
const add=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]),sub=(a,b)=>add(a,b,-1);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
const along=(a,b,t)=>add(a,sub(b,a),t),unpack=(s,T=Float32Array)=>new T(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer);
const bell=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
const fragment=`
vec3 kendrickPhoto(vec2 xy,vec2 cell){
 return texture2D(uTex,(clamp(xy,vec2(4.),vec2(623.))/627.+cell)*.5).rgb;
}
vec3 kendrickHead(vec3 p,vec2 uv){
 float x=abs(p.x),y=p.y,z=p.z;
 vec3 face=kendrickPhoto(uv*627.,vec2(0.,1.));
 float row=(1.-uv.y)*627.;
 float sideRow=row+5.*smoothstep(298.,425.,row);
 // Each ear is projected independently. The profile supplies only the
 // temporal region, never the second image of an eye or a smile.
 float ear=smoothstep(.067,.077,x)*(1.-smoothstep(.067,.083,z))*(1.-smoothstep(1.642,1.66,y));
 float offset=(z-.043)*2090.;
 float right=step(0.,p.x);
 vec2 profile=vec2(mix(404.-offset,244.+offset,right),627.-sideRow);
 vec3 side=kendrickPhoto(profile,vec2(right,right));
 float shadow=1.-.09*smoothstep(.062,.076,x);
 float behindEar=(1.-smoothstep(.062,.075,z))*(1.-ear);
 float nape=1.-smoothstep(.001,.043,z);
 float grain=drakeNoise(vec2(atan(x,z-.048)*95.,y*1494.))-.5;
 vec3 skin=vec3(.585,.333,.215)+grain*.073;
 vec3 rear=kendrickPhoto(vec2(314.+p.x*2070.,627.-row-23.),vec2(1.,0.));
 
 side=mix(side,skin,.84*behindEar*(1.-smoothstep(1.625,1.656,y)));
 float turn=smoothstep(.094,.126,z)*(1.-smoothstep(.056,.067,x));
 vec3 base=mix(mix(side,rear,nape),face,turn);
 float fade=1.647+.059*smoothstep(.074,.131,z)-.009*smoothstep(.04,.063,x);
 float taper=smoothstep(fade-.012,fade+.023,y+grain*.009)*smoothstep(.056,.076,z);
 base=mix(base,vec3(.079,.063,.056)+grain*.089,taper*.80);
 float under=1.-smoothstep(1.524,1.555,y);
 float beard=smoothstep(.058,.093,z)*under;
 vec3 bristle=vec3(.086,.068,.062)+grain*.093;
 base=mix(base,bristle,beard);
 base=mix(base,skin,under*(1.-smoothstep(.05,.074,z)));
 // At the periphery, suppress any gray studio background in the source.
 float gray=max(base.g,base.b)-min(base.r,min(base.g,base.b));
 float backdrop=(1.-smoothstep(.024,.068,abs(base.r-base.b)+gray))*smoothstep(.30,.43,base.r);
 base=mix(base,mix(skin,bristle,smoothstep(1.62,1.679,y)),backdrop*(1.-turn));
 return base*shadow;
}
vec3 kendrickFiber(vec2 p){
 vec2 uv=abs(fract(p*.5)-.5)*2.;
 return kendrickPhoto(vec2(195.,269.)+uv*vec2(239.,215.),vec2(1.,0.));
}
vec3 kendrickHair(vec3 p){
 vec3 d=(p-vec3(0.,1.646,.052))*10.3;
 vec3 w=pow(abs(normalize(vRestNormal)),vec3(3.));
 w/=max(.001,w.x+w.y+w.z);
 vec3 fibers=kendrickFiber(d.xy+.48)*w.z+kendrickFiber(d.zy+.27)*w.x+kendrickFiber(d.xz+.13)*w.y;
 return fibers*1.12+vec3(.012,.009,.008);
}`;
const material=`
 if(uMode>23.5){
  vec3 p=vRest;float x=abs(p.x),y=p.y,z=p.z;
  float grain=drakeNoise(vec2(p.x*959.+p.y*301.,p.y*1441.+p.z*761.))-.5;
  float twill=sin((p.y+.52*p.x-.21*p.z)*2070.)*sin((p.x+.41*p.z)*1825.);
  base.rgb=uColor.rgb*(1.+.075*grain+.021*twill);
  if(uMode>25.5&&uMode<26.5){
   float cx=.196-.071*clamp((y-.08)/.68,0.,1.),dx=x-cx;
   float crease=exp(-pow(abs(dx-.004)/.005,2.))*smoothstep(.068,.086,z);
   float valley=exp(-pow(abs(dx+.006)/.007,2.))*smoothstep(.068,.086,z);
   float stripe=smoothstep(.058,.073,dx)*(1.-smoothstep(.003,.008,abs(z-.021)));
   base.rgb*=1.+.22*crease-.17*valley-.23*stripe;
  }
  if(uMode>26.5&&uMode<27.5){
   float pleats=smoothstep(.013,.018,x)*(1.-smoothstep(.072,.086,x))*smoothstep(1.13,1.20,y)*(1.-smoothstep(1.381,1.412,y));
   base.rgb*=1.-pleats*(.038+.055*sin(x*616.));
  }
  if(uMode>27.5&&uMode<28.5&&p.x<-.40){
   vec3 center=vec3(-.4882475,1.08174875,.20683),axis=vec3(-.35239,-.43284,.82974);
   float t=dot(p-center,axis);
   float wrap=smoothstep(-.032,-.026,t)*(1.-smoothstep(.048,.053,t));
   base.rgb=mix(base.rgb,vec3(1.08,1.049,1.0)*(.97+.046*sin(487.*t+z*28.)+.073*grain),wrap);
  }
 }

 if(uMode>20.5&&uMode<21.5)base.rgb=kendrickHead(vRest,vUV);
 if(uMode>21.5&&uMode<22.5){
  base.rgb=kendrickHair(vRest);
  // Only the Weeknd scalp stores the taper in UV.x. Keep individual coils opaque.
  if(uMode>22.1)base.a=smoothstep(.12,.87,vUV.x);
 }
`;
const lighting=`
 if(uMode>23.5){
  vec3 key=normalize(vec3(.4,.72,.69)),ray=reflect(-view,n);
  float soft=max(0.,dot(n,key)),rim=pow(1.-max(0.,dot(n,view)),3.);
  float silk=pow(max(0.,dot(n,normalize(view+key))),12.);
  color=base.rgb*(.62+.34*soft+.31*diffuse)+vec3(.029,.031,.036)*rim;
  if(uMode>24.5&&uMode<25.5){
   color+=vec3(.083,.078,.082)*silk+.032*pow(abs(ray.y),5.)+.021*rim;
  }
  if(uMode>26.5&&uMode<28.5)color=base.rgb*(.733+.17*soft+.151*diffuse)+.018*rim;
  if(uMode>28.5){
   float strip=pow(max(0.,1.-abs(ray.y-.28)),14.);
   color+=vec3(.20,.19,.18)*strip+.34*pow(max(0.,dot(n,halfway)),55.)+.083*rim;
  }
 }

 if(uMode>20.5&&uMode<21.5){
  float key=max(0.,dot(n,normalize(vec3(.33,.63,.77))));
  color=base.rgb*(vec3(.81,.8,.785)+.149*key+.106*diffuse)+.018*pow(max(0.,dot(n,halfway)),21.);
 }
 if(uMode>21.5&&uMode<22.5){
  color=base.rgb*(.78+.42*diffuse)+.031*pow(max(0.,dot(n,halfway)),9.);
 }
 if(uMode>22.5&&uMode<23.5){
  vec3 ray=reflect(-view,n);
  color=vec3(.59,.72,.83)+.39*pow(abs(ray.y),12.);
 }
`;

// Bind all generated surfaces to the same skeleton as the base mesh. The
// tube follows a transported local frame so narrow curved wires stay round.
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
 upload(r,rigid=false){
  if(this.p.length/3>65535)throw Error('Kendrick mesh exceeds WebGL 1 index limit');
  const gl=r.gl,m=this.mesh=r.mesh(rigid?{p:this.p,n:this.n,uv:this.uv}:this);m.indexBuffer=gl.createBuffer();m.count=this.ix.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(this.ix),gl.STATIC_DRAW);
 }
}
// Height of the fade measured on the head, not an independent hemisphere.
// The front corners recede gradually into a close taper over the ears.
function coverage([x,y,z]){
 const a=Math.abs(x);
 const line=.0024*Math.sin(x*272.+z*153.)+.0012*Math.sin(z*581.+x*497.)+1.558+.089*smooth((z+.027)/.089)+.064*smooth((z-.071)/.054)-.015*smooth((a-.035)/.029)*smooth((z-.08)/.042);
 return smooth((y-line+.004)/.020);
}
function weekndCoverage([x,y,z]){
 // Let the portrait's close fade show through at the nape and temples.
 const side=smooth((z+.006)/.069),front=smooth((z-.071)/.054);
 const line=1.607+.052*side+.050*front-.011*smooth((Math.abs(x)-.035)/.029)*front
  +.0011*Math.sin(x*272+z*153)+.0007*Math.sin(z*581+x*497);
 return smooth((y-line+.004)/.024);
}
function haircut(style='kendrick'){
 const longer=style==='weeknd';
 const densityAt=longer?weekndCoverage:coverage;
 const h=root.RoyalePortraits,src=h.heads[style];
 const p=unpack(src.p),n=unpack(src.n),ix=unpack(h.indices,Uint16Array),cap=new Surface(),curls=new Surface();
 // Keep each batch below WebGL 1's unsigned-short index limit.
 const batches=[curls];
 let seed=3819;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const points=[],lookup=new Map(),edges=new Map();
 function sample(q,N){
  const density=densityAt(q),[x,y,z]=q,top=smooth((y-1.653)/.093);
  const lobes=.53*Math.sin(579*x+5*Math.sin(125*z))*Math.cos(393*z+264*y)+.28*Math.sin(457*y-611*z+4*Math.sin(230*x))+.18*Math.cos(987*x+786*z+571*y);
  const depth=longer
   ? (.0078+.0118*top+.0064*lobes+.0015*top*Math.sin(191*x+83*z)*Math.cos(207*z))*density-.0013
   : (.0064+.0054*top+.0053*lobes)*density-.0013;
  const pos=add(q,N,depth),k=cap.vertex(pos,N,longer?density:0,0,0);
  points.push({q,N,pos,density,depth});return k;
 }
 function main(k){
  if(!lookup.has(k))lookup.set(k,sample(Array.from(p.slice(3*k,3*k+3)),Array.from(n.slice(3*k,3*k+3))));
  return lookup.get(k);
 }
 function mid(a,b){
  const id=Math.min(a,b)*65536+Math.max(a,b);
  if(!edges.has(id)){
   const A=points[a],B=points[b],N=unit(add(A.N,B.N));
   edges.set(id,sample(along(A.q,B.q,.5),N));
  }
  return edges.get(id);
 }
 const tips=[];
 function triangle(a,b,c,level){
  const A=points[a],B=points[b],C=points[c];
  if(level>0){
   const d=mid(a,b),e=mid(b,c),f=mid(c,a);
   triangle(a,d,f,level-1);triangle(d,b,e,level-1);triangle(f,e,c,level-1);triangle(d,e,f,level-1);return;
  }
  if(Math.max(A.density,B.density,C.density)<.04)return;
  cap.ix.push(a,b,c);
  const u=sub(B.pos,A.pos),v=sub(C.pos,A.pos),area=Math.hypot(...cross(u,v))*.5;
  if(A.density<.24||rand()>area*(longer?16500:10600))return;
  const normal=A.N,lat=unit(cross(normal,Math.abs(normal[1])<.8?[0,1,0]:[1,0,0])),f=cross(normal,lat);
  const omega=tau*(.79+rand()*.68),phase=rand()*tau,radius=(.0011+.0018*rand())*A.density*(longer?1.18:1);
  const rise=(.0018+rand()*.0032)*A.density*(longer?1.48:1),thick=.00055+rand()*.00075;
  tips.push(A);
  if(batches[batches.length-1].p.length/3+55>65535)batches.push(new Surface());
  batches[batches.length-1].tube(10,t=>thick*(1-.82*t*t),t=>{
   const angle=phase+omega*t,r=radius*(.47+.53*Math.sin(Math.PI*t));
   return add(add(add(A.pos,normal,-.0012+rise*Math.sin(2.42*t)),lat,r*Math.cos(angle)),f,r*Math.sin(angle));
  },0,4);
 }
 for(let i=0;i<ix.length;i+=3){
  const ids=[ix[i],ix[i+1],ix[i+2]];
  if(!ids.some(j=>p[j*3+1]>1.551&&densityAt(p.slice(3*j,3*j+3))>.01))continue;
  triangle(...ids.map(main),3);
 }
 return {cap,curls,tips,points,batches};
}
function accessories(){
 const rim=new Surface(),lens=new Surface(),metal=new Surface(),stones=new Surface(),pick=new Surface();
 for(const side of [-1,1]){
  const frame=(a,r=1)=>{
   const u=Math.cos(a)*r,v=Math.sin(a)*r;
   return [side*(.033+.0255*u),1.637+.0156*v+.0014*u,.159-.011*u-.0025*u*u+.0017*v+.002*(1-r*r)];
  };
  rim.tube(60,.00083,t=>frame(t*tau));
  lens.sheet(60,8,(u,v)=>frame(u*tau,v),0,side);
  const hinge=frame(0);
  rim.tube(10,.00112,t=>add(hinge,[side*.008,.00075,-.004],t));
  rim.tube(38,.00105,t=>[side*(.0665+.009*Math.sin(t*1.7)),1.639+.005*Math.sin(t*2.7)-.011*t**7,.141-.111*t]);
  metal.ball([side*.064,1.639,.142],[.0018,.0015,.0018]);
  rim.tube(10,.00065,t=>[side*(.010+.0014*t),1.637-.010*t,.168-.006*t]);
  stones.ball([side*.079,1.5975,.058],[.004,.0043,.0036]);
  metal.ball([side*.079,1.5975,.057],[.0046,.0049,.00365]);
 }
 rim.tube(24,.00099,t=>[(t-.5)*.017,1.638+.0034*Math.sin(Math.PI*t),.1675+.0018*Math.sin(t*Math.PI)]);
 // Small black Afro pick: buried teeth, narrow stem and scalloped handle.
 const stem=[.044,1.749,.064],end=[.061,1.774,.062],axis=unit(sub(end,stem)),across=[axis[1],-axis[0],0];
 for(let i=-3;i<=3;i++)pick.tube(5,.00089,t=>add(add(stem,across,i*.0025),axis,-.018+.022*t));
 pick.tube(8,.0023,t=>add(stem,across,.018*(t-.5)));
 pick.tube(10,t=>.004+.002*Math.sin(t*4),t=>along(stem,end,t));
 pick.ball(end,[.010,.009,.0054]);
 for(let i=-2;i<=2;i++)pick.ball(add(add(end,across,.0036*i),axis,.0055),[.0024,.004,.004]);
 const beard=new Surface();
 beard.sheet(90,36,(u,v)=>{
  const a=u*tau,s=Math.sin(a),c=Math.cos(a),tip=v**2;
  const w=(.042-.006*v)*Math.sqrt(1-tip),r=(.039-.007*v)*Math.sqrt(1-tip);
  const fuzz=(.0006*Math.sin(a*21+v*5)+.00092*Math.cos(a*31-3*v)+.00048*Math.cos(a*58+5*v))*Math.sin(v*Math.PI);
  return [(w+fuzz)*s,1.552-.049*v+.0024*Math.sin(6*a+1)*v*(1-tip),.114+.018*v+(r+fuzz)*c];
 });
 return {rim,lens,metal,stones,pick,beard};
}
// The jacket is open down the full length. The placket, waistband, rolled
// lapels and welt pockets are cut on the same form to avoid intersecting layers.
function rows(data,v){
 const k=clamp(v)*(data.length-1),i=Math.min(Math.floor(k),data.length-2);
 return along(data[i],data[i+1],k-i);
}
function tailor(){
 const jacket=new Surface(),satin=new Surface(),seams=new Surface(),shirt=new Surface(),bow=new Surface();
 const buttons=new Surface(),jewels=new Surface(),silver=new Surface(),neck=new Surface(),sole=new Surface(),oxford=new Surface(),laces=new Surface();
 const chest=[[1.508,.076,.079,.026],[1.488,.115,.092,.019],[1.458,.180,.106,.011],[1.425,.219,.119,.009],[1.36,.222,.139,.023],[1.30,.218,.153,.033],[1.23,.207,.153,.033],[1.15,.202,.152,.033],[1.055,.199,.148,.029],[.975,.205,.152,.025],[.906,.216,.164,.015],[.825,.225,.169,.009],[.803,.227,.170,.007]];
 const profile=y=>{
  let i=1;while(i<chest.length-1&&y<chest[i][0])i++;
  const a=chest[i-1],b=chest[i];return along(a,b,clamp((a[0]-y)/(a[0]-b[0])));
 };
 const torso=(a,y,d=0)=>{
  const [,rx,rz,z]=profile(y),s=Math.sin(a),c=Math.cos(a);
  const fall=smooth((1.45-y)/.28),hem=smooth((1.049-y)/.23);
  const fold=(.0019+.0019*fall)*(.64*Math.cos(14*a+.9*Math.sin(y*12))+.44*Math.sin(23*a+3*y)+.23*Math.sin(38*a-4*y));
  const ease=d+fold+.006*hem*Math.sin(9*a-.3)+.0023*bell(y,1.06,.075)*Math.cos(68*y+4*a);
  return [(rx+ease)*s,y+.004*hem*Math.sin(3*a+.35),z+(rz+ease)*c+.023*c*s*s];
 };
 const front=(x,y,d=0)=>torso(Math.asin(Math.max(-.999,Math.min(.999,x/profile(y)[1]))),y,d);
 const opening=y=>.076+.008*smooth((1.04-y)/.17)-.011*smooth((y-1.40)/.085)+.006*Math.sin((y-1.12)*8);
 const edge=y=>Math.asin(Math.min(.97,opening(y)/profile(y)[1]));
 const coat=(u,v,d=0)=>{
  const y=1.506-.697*v,a=edge(y)+(tau-2*edge(y))*u;
  const p=torso(a,y,d);p[1]+=.011*smooth((v-.88)/.12)*(1-Math.abs(Math.cos(a)));return p;
 };
 jacket.sheet(160,84,coat);
 // Sew a thin facing around both edges of the opening and along the hem.
 for(const side of [-1,1]){
  const outer=side>0?0:1;
  seams.sheet(4,72,(u,v)=>coat(outer,v,.0009-.012*u),0,side);
  seams.tube(82,.00125,t=>coat(outer,t,.0006));
  seams.tube(60,.00083,t=>torso(side*(2.03+.12*Math.sin(t*3)),1.413-.593*t,.0008));
 }
 seams.sheet(150,4,(u,v)=>coat(u,1,.0005-.014*v));
 seams.tube(76,.0009,t=>torso(Math.PI,1.495-.682*t,.001));
 // White pleated bib, pearl shirt studs and standing band collar.
 const bib=(x,y,d=0)=>{
  const plisse=.00148*Math.sin(616*Math.abs(x))*smooth((Math.abs(x)-.013)/.006);
  const ripple=.0035*bell(y,1.183,.056)*Math.sin(112*y+18*x)+.0017*Math.cos(y*73+x*26);
  return front(x,y,-.010+plisse+ripple+d);
 };
 shirt.sheet(104,62,(u,v)=>bib((u-.5)*.212,1.483-.395*v));
 shirt.sheet(14,48,(u,v)=>bib((u-.5)*.023,1.475-.394*v,.0028+.0012*Math.cos((u-.5)*Math.PI)));
 for(let i=0;i<5;i++){
  const p=bib(0,1.389-.066*i,.0055);
  jewels.ball(p,[.0048,.0048,.0029]);buttons.ball(add(p,[0,0,.0029]),[.0013,.0013,.0006]);
 }
 // The original face and torso meet at 1.515 m. Trace that exact contour
 // and tuck the lower neck inside a continuous raised white collar.
 const base=unpack(root.RoyaleHuman.variants.tailored.p),ring=[];
 for(let i=0;i<base.length;i+=3)if(Math.abs(base[i+1]-1.515)<.00001)ring.push(Array.from(base.slice(i,i+3)));
 const angle=p=>Math.atan2(p[0],p[2]-.035);
 ring.sort((a,b)=>angle(a)-angle(b));ring.push(ring[0]);
 neck.sheet(ring.length-1,12,(u,v)=>{
  const p=rows(ring,u),a=angle(p);
  return along(p,[.062*Math.sin(a),1.446,.028+.061*Math.cos(a)],v);
 });
 const band=(u,v)=>{
  const a=u*tau,c=Math.cos(a),r=.069+.016*v;
  return [r*Math.sin(a),1.526-.054*v-.035*Math.max(0,c)**2,.032+(r+.002)*c];
 };
 shirt.sheet(96,14,band);
 shirt.sheet(96,5,(u,v)=>{
  const a=tau*u,p=band(u,0);
  return [p[0]-.018*v*Math.sin(a),p[1]-.010*v,p[2]-.018*v*Math.cos(a)];
 });
 for(const s of [-1,1]){
  shirt.sheet(24,18,(u,v)=>{
   const a=along([.003,1.488,.109],[.061,1.510,.071],u);
   const b=along([.042,1.396,.146],[.080,1.445,.121],u);
   const p=along(a,b,v);p[0]*=s;p[2]+=.012*Math.sin(v*Math.PI);return p;
  },0,s);
 }
 // Broad satin cummerbund. Four overlapping horizontal folds.
 for(let i=0;i<4;i++)satin.sheet(76,8,(u,v)=>{
  const y=1.115-.032*i-.035*v+.002*Math.cos(5*u);
  return torso((u-.5)*1.46,y,-.006+.0025*Math.sin(Math.PI*v)+.002*v);
 });
 // Overlap the waistband with the trouser rise below the pleats.
 jacket.sheet(68,22,(u,v)=>torso((u-.5)*1.47,.997-.18*v,-.014-.028*v));
 for(const side of [-1,1]){
  // Each lapel has a raised rolled inside edge and a sharp upward peak.
  const roll=(u,v,d=0)=>{
   const inner=rows([[.068,1.393],[.072,1.342],[.074,1.26],[.074,1.181],[.074,1.076]],v);
   const outer=rows([[.171,1.449],[.168,1.371],[.145,1.276],[.108,1.158],[.076,1.055]],v);
   const [x,y]=along(inner,outer,u),ridge=.007*Math.sin(Math.PI*u)*(.65+.35*v)+.004*bell(u,.09,.13)+.006*(1-v)*u**4;
   return front(side*x,y,.004+ridge+d);
  };
  satin.sheet(34,56,roll,0,side);
  seams.tube(56,.0013,v=>roll(1,v,.0005));
  seams.tube(50,.0011,v=>roll(0,v,.0007));
  seams.tube(30,.0012,u=>roll(u,0,.0007));
  const collar=(u,v)=>{
   const a=along([.065,1.509],[.115,1.473],u),b=along([.067,1.392],[.135,1.421],u);
   const [x,y]=along(a,b,v);return front(side*x,y,.007+.007*Math.sin(u*Math.PI));
  };
  jacket.sheet(26,22,collar,0,side);seams.tube(26,.0013,t=>collar(t,1));
  // A soft bow tie, pinched twice at each wing, with a folded central knot.
  const wing=(u,v,back)=>{
   const w=.013+.017*u**.68;
   const crease=Math.sin(v*3*Math.PI+u*.44)*(.0043+.0015*(1-u));
   return [side*(.004+.052*u-.004*Math.cos(v*tau)*u),1.447+(v*2-1)*w-.003*u,.137+.006*u+.008*Math.sin(Math.PI*u)+crease-.015*back];
  };
  for(const back of [0,1])bow.sheet(32,26,(u,v)=>wing(u,v,back),0,back?side:-side);
  for(const v of [0,1])bow.sheet(28,6,(u,t)=>wing(u,v,t),0,v?side:-side);
  bow.sheet(30,8,(u,v)=>wing(1,u,v),0,side);
  // Slanted lower pockets with a folded flap and fine raised welt.
  const flap=(u,v)=>torso(side*(.55+.81*u),.999+.023*u-.043*v,.0035+.003*Math.sin(v*Math.PI));
  jacket.sheet(42,9,flap,0,side);
  seams.tube(38,.0017,t=>flap(t,.02));seams.tube(38,.0013,t=>flap(t,1));
  if(side>0)seams.tube(28,.00265,t=>torso(.73+.50*t,1.257+.016*t,.0025));
 }
 bow.ball([0,1.447,.146],[.014,.018,.016],0,18);
 for(const side of [-1,1])seams.tube(12,.00125,t=>[side*(.009+.002*Math.sin(Math.PI*t)),1.432+.031*t,.156+.0025*Math.sin(t*Math.PI)]);
 buttons.ball(front(-.082,1.039,.006),[.0088,.0088,.0045]);
 // Tailored sleeve heads and cuff facings, following the original arm axes.
 const rig=root.RoyaleHuman.rig;
 function cuff(bone,table,mesh,amplitude){
  const [a,b]=rig[bone],axis=unit(sub(b,a)),e=unit(cross([0,0,1],axis)),f=cross(axis,e);
  const point=(u,v,d=0)=>{
   const [t,r]=rows(table,v),angle=tau*u;
   const elbow=bone%6===1?bell(t,.89,.16):bell(t,.126,.19);
   const fold=amplitude*(.55*Math.cos(8*angle+v*1.9)+.36*Math.sin(14*angle+v*4)+.42*Math.cos(24*v+3*angle)+1.2*elbow*Math.sin(43*t+3*angle));
   const radial=add(e.map(x=>Math.cos(angle)*x),f,Math.sin(angle));
   return add(along(a,b,t),radial,r+fold+d);
  };
  mesh.sheet(54,table.length*4,point,bone,-1);return point;
 }
 for(const i of [0,6]){
  cuff(i+1,[[-.27,.016],[-.224,.049],[-.16,.071],[-.06,.08],[.1,.084],[.44,.079],[.68,.073],[.87,.071],[1,.068],[1.13,.052],[1.17,.029]],jacket,.0043);
  const sleeve=cuff(i+2,[[-.16,.039],[-.09,.061],[.02,.068],[.17,.068],[.34,.062],[.63,.056],[.84,.053],[.921,.053],[.936,.053],[.926,.042]],jacket,.0047);
  cuff(i+2,[[.876,.04],[.921,.046],[.978,.046],[.988,.045],[.990,.028],[.991,.015]],shirt,.0008);
  seams.tube(54,.00125,t=>sleeve(t,.884,.001),i+2);
  for(let k=0;k<4;k++){
   const p=sleeve(i===0?.025:.474,.81-.048*k,.0018);
   buttons.ball(p,[.005,.005,.005],i+2,8);
  }
  const bone=i+6,side=i===0?1:-1;
  // A low sock overlaps both the shoe throat and the moving trouser hem.
  sole.sheet(44,14,(u,v)=>[side*.196+.052*Math.sin(u*tau),.177-.115*v,.023+.055*Math.cos(u*tau)],bone);
  const sections=[[-.078,.003,.092],[-.066,.045,.112],[-.045,.055,.121],[.009,.061,.137],[.063,.06,.122],[.113,.060,.094],[.146,.057,.078],[.191,.046,.069],[.215,.029,.060],[.224,.002,.048]];
  const shoe=(u,v,d=0)=>{
   const [z,w,h]=rows(sections,v),a=u*Math.PI;
   return [side*.196+(w+d)*Math.cos(a),.030+(h-.030+d)*Math.max(0,Math.sin(a))**.72,z];
  };
  oxford.sheet(44,72,shoe,bone,-1);
  sole.sheet(72,10,(u,v)=>{
   const a=u*tau,t=(1-Math.cos(a))*.5,[z,w]=rows(sections,t);
   return [side*.196+Math.sign(Math.sin(a))*(w+.002),.013+.019*v+.005*Math.sin(t*Math.PI),z];
  },bone);
  for(let k=0;k<5;k++){
   const v=.384+.025*k;
   laces.tube(16,.002,t=>shoe(.326+.348*t,v+.012*(t-.5)*(k%2?1:-1),.002),bone);
  }
  laces.tube(32,.00105,t=>shoe(.018+t*.964,.66+.017*Math.sin(Math.PI*t),.001),bone);
 }
 // Double watch chain and two teardrop pearls at the wearer's right hip.
 for(let k=0;k<2;k++){
  const path=t=>[-.187-.029*Math.sin(Math.PI*t)+.028*t+.005*k,.852-.102*Math.sin(Math.PI*t)-.014*k,.092+.041*t+.006*k];
  silver.tube(44,.0014,path);
  for(let j=0;j<=32;j++)silver.ball(path(j/32),[.0029,.0035,.0029],0,6);
  const end=path(.52);
  silver.tube(10,.00145,t=>add(end,[.002,-.033,.004],t));
  jewels.ball(add(end,[.002,-.035,.004]),[.006,.010,.006]);
 }
 return {jacket,satin,seams,shirt,bow,buttons,jewels,silver,neck,sole,oxford,laces};
}
function body(){
 const h=root.RoyaleHuman,base=h.variants.tailored;
 const p=unpack(base.p),n=unpack(base.n),j=unpack(h.joints),w=unpack(h.weights),uv=new Float32Array(p.length/3*2);
 for(let i=0;i<p.length/3;i++){
  const k=3*i,[x,y,z]=p.slice(k,k+3),side=Math.sign(x);
  let arm=0,hand=0;
  for(let q=4*i;q<4*i+4;q++){
   const id=j[q]%6;
   if(id>=1&&id<=3)arm+=w[q];if(id===3)hand+=w[q];
  }
  uv[i*2]=arm;uv[i*2+1]=hand;
  if(arm>.40||y>.981||y<.113)continue;
  const ease=smooth((.811-y)/.113),folds=bell(y,.191,.072)*.0071*Math.sin(115*y+28*z+15*x)+bell(y,.492,.067)*.0032*Math.cos(121*y-27*x);
  const cx=side*(.196-.071*clamp((y-.08)/.68)),dx=x-cx,dz=z-.025;
  const a=Math.atan2(dx,dz),r=.006+.009*ease+folds+.003*Math.cos(6*a+1.6*y);
  p[k]+=Math.sin(a)*r;p[k+2]+=Math.cos(a)*(r+.004*bell(dx,0,.010));
  const hem=smooth((.225-y)/.097);
  p[k+1]-=hem*(.033+.021*Math.cos(a)+.004*Math.sin(5*a));
  p[k]+=.003*hem*Math.sin(a);p[k+2]+=.010*hem*Math.cos(a);
 }
 // Preserve the complete forearm-to-finger transition. Exclude the
 // covered shoulder triangles and the old jagged neckline entirely.
 const hands=[];
 for(const id of ['skin','coat']){
  const ix=unpack(h.indices[id],Uint16Array);
  for(let i=0;i<ix.length;i+=3){
   const tri=ix.slice(i,i+3);
   if(tri.some(k=>Math.abs(p[3*k])>.405&&p[3*k+2]>.112))hands.push(...tri);
  }
 }
 return {p,n,j,w,uv,hands};
}

async function load(r){r.kendrickPhoto=await r.loadImage(root.RoyaleKendrickViews)}
function create(r){
 const hair=haircut(),extras=accessories(),suit=tailor(),model=body(),native=r.mesh(model),parts={};
 for(const [id,part] of Object.entries(r.humanMeshes.tailored))parts[id]={...part,buffers:native.buffers};
 const gl=r.gl;
 parts.skin.indexBuffer=gl.createBuffer();parts.skin.count=model.hands.length;
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,parts.skin.indexBuffer);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(model.hands),gl.STATIC_DRAW);
 for(const part of Object.values(suit))part.upload(r);
 for(const piece of [hair.cap,hair.curls,...Object.values(extras)])piece.upload(r);
 return {hair,extras,suit,parts,face:r.texture(r.kendrickPhoto,2048)};
}
function draw(r,a,model){
 if(!r.kendrickPhoto)return;
 const m=r.kendrick||(r.kendrick=create(r)),{rim,lens,metal,stones,pick}=m.extras;
 const cloth=m.suit;
 const piece=(id,color,mode,gloss)=>r.draw(cloth[id].mesh,model,[...color,1],r.white,mode,gloss);
 r.draw(m.parts.pants,model,[.133,.128,.145,1],r.white,26,.046);
 r.draw(m.parts.skin,model,[.584,.335,.221,1],r.white,28,.044);
 piece('neck',[.584,.335,.221],28,.02);
 piece('jacket',[.127,.124,.139],24,.051);
 piece('satin',[.127,.118,.131],25,.36);
 piece('seams',[.072,.069,.081],24,.074);
 piece('shirt',[1.10,1.09,1.075],27,.05);
 piece('bow',[.084,.078,.092],25,.31);
 piece('buttons',[.067,.064,.071],25,.37);
 piece('silver',[.77,.755,.73],18,.75);
 piece('jewels',[1.08,1.046,.99],18,.50);
 piece('sole',[.064,.061,.064],24,.12);
 piece('oxford',[.067,.059,.058],29,.78);
 piece('laces',[.093,.078,.074],25,.16);
 r.draw(r.portraitMeshes.kendrick,model,[1,1,1,1],m.face,21,.03);
 for(const piece of [m.hair.cap,m.hair.curls,m.extras.beard])r.draw(piece.mesh,model,[1,1,1,1],m.face,22,.07);
 r.draw(pick.mesh,model,[.063,.054,.052,1],r.white,17,.4);
 r.draw(rim.mesh,model,[.73,.55,.368,1],r.white,18,.62);
 r.draw(metal.mesh,model,[.72,.74,.77,1],r.white,18,.75);
 r.draw(stones.mesh,model,[1.15,1.18,1.21,1],r.white,18,.8);
 r.draw(lens.mesh,model,[.68,.74,.77,.075],r.white,23,.5);
}
root.RoyaleKendrick={draw,load,fragment,material,lighting,haircut,accessories,tailor,body};
})(window);
