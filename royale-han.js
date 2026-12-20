'use strict';
(function(root){
// The photo atlas has 627 px cells. Positions here are millimetres relative
// to the pupils. All projections are in bind space, including the wisps.
const fragment=`
vec3 hanSample(vec2 cell, vec2 p){
 vec2 uv=clamp(p,vec2(4.),vec2(623.))/627.;
 return texture2D(uHeadViews,.5*(cell+vec2(uv.x,1.-uv.y))).rgb;
}
vec3 hanPortrait(vec3 rest, bool hair){
 vec3 mm=(rest-vec3(0.,1.638,0.))*1000.;
 float x=mm.x,y=mm.y,z=mm.z,ax=abs(x);
 float fy=274.-y*1.72;
 if(y<0.)fy=274.-y*2.35;
 if(y< -44.)fy=377.4-(y+44.)*2.16;
 if(y< -67.)fy=427.-(y+67.)*1.83;
 if(y>30.)fy=222.4-(y-30.)*2.04;
 float width=2.055-.11*exp(-pow(abs(y+43.)*.045,2.));
 // At the chin the frontal crop narrows sharply. Follow the actual jaw
 // instead of projecting the photographed neck onto the lower cheek.
 width*=.78+.22*smoothstep(-110.,-68.,y);
 float fx=324.+x*width;
 // Both pinnae have their own measured optical centres. Above the ears
 // the wave flows behind the head. Below them the neck turns under the jaw.
 float ear=(1.-smoothstep(20.,36.,abs(z-48.)))*(1.-smoothstep(20.,38.,abs(y+19.)));
 float sx=291.+(z-48.)*2.055;
 float sy=284.-y*2.095;
 sx+=ear*(z-48.)*.30;
 sy+=ear*8.;
 if(y>55.)sy=168.775-(y-55.)*1.88;
 float by=273.-y*1.96;
 float bx=323.-x*2.06;
 vec3 front=hanSample(vec2(0.,1.),vec2(fx,fy));
 vec3 side=x<0.?hanSample(vec2(1.,1.),vec2(sx,sy)):hanSample(vec2(1.,0.),vec2(627.-sx+2.,sy+1.));
 vec3 back=hanSample(vec2(0.,0.),vec2(bx,by));
 float chin=1.-smoothstep(-96.,-59.,y);
 float f=smoothstep(89.+19.*chin,129.+17.*chin,z-.27*max(0.,ax-40.));
 float b=1.-smoothstep(-30.,16.,z);
 if(hair){
  f=smoothstep(52.,110.,z-.17*ax);
  b=1.-smoothstep(-30.,21.,z+.40*ax);
  // A ribbon straying beyond the photographed silhouette must keep
  // its chestnut colour instead of picking up the grey studio wall.
  vec3 dark=vec3(.183,.112,.075);
  front=mix(dark,front,smoothstep(.018,.075,front.r-front.b));
  side=mix(dark,side,smoothstep(.018,.075,side.r-side.b));
  back=mix(dark,back,smoothstep(.018,.075,back.r-back.b));
 }
 vec3 rgb=mix(mix(side,back,b),front,f);
 if(hair){
  rgb*=1.-.53*smoothstep(.47,.80,rgb.r);
  rgb*=.99+.12*vUV.y-.21*vUV.x*vUV.x;
 }else{
  float jaw=smoothstep(-119.,-52.,y);
  float lower=smoothstep(87.,153.,z);
  float nape=1.-smoothstep(-7.,28.,z);
  rgb=mix(vec3(.68,.455,.338),rgb,max(max(jaw,lower),nape));
  rgb*=1.-.10*chin*(1.-lower);
 }
 return rgb;
}
`;
const lighting=`
 if(uMode>4.5&&uMode<5.5&&uLegacyPortrait>3.5&&uLegacyPortrait<4.5&&uHasHeadViews>.5){
  vec3 key=normalize(vec3(.30,.75,.66));
  float soft=max(0.,dot(n,key)),rim=pow(1.-clamp(dot(n,view),0.,1.),3.);
  vec3 lit=base.rgb*(.776+.143*soft+.115*diffuse)+.012*rim;
  if(uMode>5.1)lit=base.rgb*(.845+.115*soft+.12*diffuse)+vec3(.032,.025,.018)*rim;
  float join=smoothstep(1.515,1.565,vRest.y);
  float chin=smoothstep(.094,.144,vRest.z);
  color=mix(color,lit,mix(join,smoothstep(1.515,1.539,vRest.y),chin));
 }
`;
const pi=Math.PI,sin=Math.sin,cos=Math.cos,abs=Math.abs;
const gaussian=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
const unit=v=>{const s=Math.hypot(...v)||1;return v.map(x=>x/s)};
const diff=(a,b)=>a.map((v,k)=>v-b[k]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Smooth, nonuniform hairline around the forehead, ear and nape. Heights
// are measured in mm. The small inset at the rim is hidden in the scalp.
const edge=[[0,1706],[.26,1709],[.50,1706],[.74,1698],[.94,1674],[1.14,1649],[1.32,1640],[1.55,1643],[1.76,1639],[1.91,1612],[2.12,1577],[2.43,1557],[2.87,1544],[pi,1541]];
function hairline(a){
 let i=1;while(i<edge.length-1&&edge[i][0]<a)i++;
 const [u,h]=edge[i-1],[v,k]=edge[i],t=(a-u)/(v-u);
 return h+(k-h)*t*t*(3-2*t);
}
function surface(a,v){
 const x=sin(a),z=cos(a),front=Math.max(0,z),back=Math.max(0,-z);
 const edge=hairline(Math.acos(Math.max(-1,Math.min(1,z))))+2.6*sin(8*a+.2)+1.4*sin(19*a+.6);
 const theta=v*Math.acos((edge-1642)/128),s=sin(theta),t=cos(theta);
 const q=a+.025*sin(8*a-6*theta)*s;
 const part=gaussian(sin(q)*s,.065,.09)*Math.max(0,t)*Math.max(0,.40+z*s);
 const roll=gaussian(theta,.72,.44)*front**2;
 const wave=(2.7*sin(9*q+5*theta)+1.2*sin(17*q-6*theta)+.8*sin(27*q+6*theta))*s;
 const rim=Math.max(0,(v-.88)/.12);
 const r=s*(1-(.155+.19*back)*rim*rim);
 const flare=gaussian(theta,1.75,.39)*back*10;
 return [sin(q)*r*(91+wave+flare+5*gaussian(theta,1.45,.29)),
         1642+128*t+roll*7+wave*.59-8*part+2*x*s,
         52+cos(q)*r*(119+wave+flare+roll*9)-6*t*t];
}
function frame(a,v){
 const p=surface(a,v),right=unit(diff(surface(a+.001,v),surface(a-.001,v)));
 let n=unit(cross(right,diff(surface(a,v+.001),surface(a,v-.001))));
 if(p[0]*n[0]+(p[1]-1642)*n[1]+(p[2]-52)*n[2]<0)n=n.map(x=>-x);
 return {p,n,right};
}
function hair(){
 const mesh={p:[],n:[],uv:[],ix:[]};
 let seed=77146;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function grid(cols,rows,sample){
  const first=mesh.p.length/3;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const {p,n,uv}=sample(i/cols,j/rows);
   mesh.p.push(p[0]*.001,p[1]*.001,p[2]*.001);mesh.n.push(...n);mesh.uv.push(...uv);
   if(i&&j){const k=first+j*(cols+1)+i;mesh.ix.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)}
  }
 }
 grid(128,36,(u,v)=>({...frame(2*pi*u,Math.max(.0001,v)),uv:[0,0]}));
 // Each lock grows from the offset part and sweeps towards a temple.
 // A second family follows the occiput and separates into curled tips.
 function lock(a0,a1,start,end,width,height,drop,phase,fine){
  const tint=random()*1.4-.7,side=Math.sign(a1)||1;
  grid(fine?1:4,fine?9:16,(s,t)=>{
   const arc=sin(pi*t),tip=t**5,across=2*s-1;
   const a=a0+(a1-a0)*(1-(1-t)**1.55)+side*.064*sin(6*t+phase)*arc;
   const v=start+(end-start)*t+.023*sin(5*t+phase)*arc;
   const {p,n,right}=frame(a,v);
   const taper=Math.min(1,.12+t*6)*(1-.98*t**3);
   const lift=height*(.18+.82*arc)*(fine?1:1-.77*across**2)+tip*(fine?4:2);
   for(let k=0;k<3;k++)p[k]+=lift*n[k]+width*across*taper*right[k];
   const back=Math.max(0,-cos(a));
   // Tuck the ends back towards the neck, with just a small outward flick.
   p[1]-=drop*tip*(1-.50*back);
   p[2]+=tip*((9+3*sin(phase))*back-2*side*sin(a));
   p[0]*=1-.042*back*tip;
   return {p,n:unit(n.map((x,k)=>x+right[k]*across*arc*(fine?.04:.28))),uv:[fine?0:across,tint]};
  });
 }
 for(const side of [-1,1])for(let i=0;i<54;i++){
  const a=pi*(i+random()*.8)/54,front=Math.max(0,cos(a)),back=Math.max(0,-cos(a));
  const origin=side*a*(1-.63*front-.27)+.065;
  lock(origin,side*a,.035+random()*.22,.79+random()*.14+.055*back,5+random()*5,2+random()*4,5+back*10,random()*pi*2,false);
 }
 for(let i=0;i<370;i++){
  const a=2*pi*random()-pi,back=Math.max(0,-cos(a)),fine=i>=72;
  const sweep=Math.sign(a)*(.18+.28*random())*(1-.72*back);
  lock(a-sweep,a,.35+random()*.35,.84+random()*.08+.055*back,fine?.13+random()*.25:3+random()*4,
       fine?2+random()*5:2+random()*3,3+random()*(7+back*10),random()*pi*2,fine);
 }
 return mesh;
}
root.RoyaleHan={fragment,lighting,hair};
})(window);
