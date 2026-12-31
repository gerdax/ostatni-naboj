'use strict';
(function(root){
// The millimetre sections use the same bind pose and indexed patches as
// the other hard-shell suit. Only the black glove fingers have soft weights.
const {Shell,gloves}=root.RoyaleStormtrooper;
const {sin,cos,abs,PI}=Math,tau=2*PI;
const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t));
const enamel=0,gunmetal=1,leather=2,cloth=3,steel=4,rubber=5,glove=6,red=7,blue=8,green=9,ivory=10;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),unit=a=>{const d=Math.hypot(...a);return a.map(x=>x/d)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Smooth vertical quilting. Round ridges sit above deeply pressed seams.
function quilt(count){
 return ([x,y,z],a)=>{
  const seam=(.5+.5*cos(count*a))**4;
  return [x+(1.2-3.1*seam)*sin(a),y,z+(1.2-3.1*seam)*cos(a)];
 };
}
const shade=count=>(u,v)=>.97-.32*(.5+.5*cos(count*tau*u))**4-.07*cos(tau*v);
function torso(){
 const m=new Shell();
 m.map=([x,y,z])=>[x*.001,1.5-y*.001,z*.001];
 // Under-suit, neck seal and separate woven tabards underneath the cuirass.
 m.loft([[-47,85,87,20],[2,100,103,7],[64,185,121,0],[118,202,133,0],[217,190,141,0],[311,173,136,0],[481,157,118,0],[545,164,119,0],[600,174,118,0],[666,138,98,0],[704,60,78,0],[713,1,1,0]],leather,144,quilt(36),shade(36));
 for(let d=-33;d<=10;d+=11)m.loft([[d,93,97,11],[d+4,96,101,11],[d+9,94,98,11]],rubber,48);
 for(const side of [-1,1]){
  m.patch(38,28,(u,v)=>{
   const a=.48+.22*(1-v)+u*1.52;
   const wid=205-40*v+10*v**4,dep=152-24*v+6*sin(PI*v);
   const fold=3.1*cos(u*18+v*1.9)+1.5*cos(u*26-v*3);
   return [side*(wid+fold)*sin(a),88+v*499,(dep+fold)*cos(a)];
  },cloth,(u,v)=>.90+.06*cos(u*18+v*1.9)-.18*ease((.04-u)*25),side);
 }
 // Nested curved plates, with recessed channels cut from collar to lower rim.
 const breast=(a,v,relief)=>{
  const front=Math.max(0,cos(a)),q=sin(a),t=sin(v*PI*.5);
  const x=(110+118*t+relief)*q;
  const z=(111+62*t+relief)*cos(a)+7;
  return [x,-6+v*(81+103*front**2)+11*q*q-14*sin(v*PI)-relief*(1-v),z];
 };
 m.patch(100,20,(u,v)=>breast(tau*u,v,0),rubber,.68,1,true);
 for(const side of [-1,1]){
  for(const [a,b,mat] of [[0,.225,enamel],[.225,.49,gunmetal],[.49,.746,enamel],[.746,1.07,gunmetal],[1.07,1.52,enamel],[1.52,PI,enamel]]){
   m.patch(14,26,(u,v)=>{
    const bevel=Math.min(ease(u*10),ease((1-u)*10),ease(v*14),ease((1-v)*14));
    return breast(side*(a+(b-a)*u),v,1.1+4.4*bevel);
   },mat,(u,v)=>.83+.17*ease(13*Math.min(u,1-u))-.24*(1-ease(v*4)),side);
  }
  const edge=Array.from({length:17},(_,i)=>[...breast(side*1.55*i/16,1,2),3.7]);
  m.tube(edge,enamel,8);
 }
 m.loft([[-11,102,107,7],[-8,115,117,6],[1,117,119,6],[5,111,113,6]],enamel,64);
 // Linked chain dips gently in front of the throat.
 for(let i=-9;i<=9;i++){
  const t=i/9;
  m.patch(18,6,(u,v)=>{
   const x=(8+1.6*cos(v*tau))*cos(u*tau),y=(4+1.6*cos(v*tau))*sin(u*tau);
   return [i*11+x,32-17*t*t+y*(i%2?.42:1),152-55*t*t+1.6*sin(v*tau)+(i%2?y:0)];
  },gunmetal,.98,1,true);
 }
 // Control box: recessed face, two knurled rods, rocker switches and lenses.
 const panel=(x,y,z,w,h,d,r,mat)=>m.panel([x,y,z],w,h,d,r,mat);
 for(const side of [-1,1])m.tube([[side*86,129,145,8],[side*85,176,154,8],[side*82,222,151,8],[side*79,368,141,7],[side*71,476,124,6]],leather,10);
 panel(0,284,156,190,189,49,9,enamel);
 panel(0,284,181,173,173,9,4,gunmetal);
 panel(0,284,186,164,164,7,3,rubber);
 for(const s of [-1,1]){
  m.tube([[s*73,207,193,5],[s*73,214,193,6],[s*73,352,193,6],[s*73,360,193,4]],steel,10);
  for(const d of [220,254,312,346])panel(s*73,d,194,15,9,13,2,gunmetal);
 }
 for(let i=0;i<3;i++){
  const d=224+i*28;
  panel(-21,d,191,65,17,7,2,enamel);
  panel(-21,d,196,55,7,6,2,steel);
  panel(-36,d,200,19,4,3,1,i===1?red:ivory);
  panel(36,d,194,34,26,10,3,gunmetal);
  panel(36,d,201,26,19,8,3,[blue,red,leather][i]);
 }
 for(let i=0;i<4;i++){
  const x=-43+i*29;
  panel(x,328,193,22,39,9,3,enamel);
  panel(x,324,201,15,29,10,2,i===3?red:ivory);
  panel(x,336,206,16,6,3,1,gunmetal);
 }
 // Leather belt, turned alloy buckle and paired boxes tangent to the waist.
 m.loft([[469,164,132],[473,180,144],[481,181,146],[534,181,146],[541,178,143],[543,167,133]],rubber,64,null,1,.87);
 panel(0,505,149,118,74,20,6,enamel);
 panel(0,505,160,103,62,7,4,steel);
 panel(-18,505,164,54,49,4,2,gunmetal);
 for(const [r,z,mat] of [[28,165,rubber],[25,168,steel],[21,171,gunmetal],[17,174,steel]]){
  m.patch(40,5,(u,v)=>[15+r*cos(tau*u)*v,505+r*sin(tau*u)*v,z+2*(1-v**6)],mat,1,-1,true);
 }
 for(const s of [-1,1]){
  const old=m.map,c=cos(.66),sn=sin(.66)*s;
  m.map=([x,y,z])=>old([s*125+c*x+sn*z,y,112+c*z-sn*x]);
  panel(0,505,0,104,89,44,6,enamel);
  panel(0,505,24,95,78,6,3,gunmetal);
  panel(0,505,29,90,71,6,2,leather);
  for(const x of [-29,-3]){
   panel(s*x,492,33,22,22,6,3,enamel);
   panel(s*x,492,38,15,15,6,3,green);
  }
  for(const y of [486,503,520])for(const x of [19,34])panel(s*x,y,33,8,8,6,2,steel);
  for(let i=0;i<3;i++)panel(-s*15,516+i*7,33,47,3,4,1,gunmetal);
  m.map=old;
 }
 return m;
}
function limbs(side){
 const m=new Shell(),rig=root.RoyaleHuman.rig;
 function bone(index){
  m.bone=index+(side>0?0:6);
  const [a,b]=rig[m.bone],y=unit(sub(b,a)),x=unit(cross([0,0,1],y)),z=cross(y,x);
  m.map=([u,v,w])=>a.map((p,i)=>p+.001*(x[i]*u+y[i]*v+z[i]*w));
 }
 function flex(d,r,mat=leather){
  m.loft(Array.from({length:9},(_,i)=>[d-r*cos(i*PI/8),r*sin(i*PI/8)+.1,r*sin(i*PI/8)+.1]),mat,28);
 }
 bone(1);
 flex(16,77);
 m.loft([[0,71,71],[92,70,72],[181,58,57],[256,45,46]],leather,72,quilt(18),shade(18));
 // The undercut at the armpit lets each pauldron turn with the upper arm.
 const bell=([x,y,z],a,v)=>[x+side*(16+12*v),y-v*(38*clamp(-side*sin(a))+13*cos(a)**2),z];
 m.loft([[-69,3,7],[-63,38,47],[-43,66,73],[2,85,92],[64,84,93],[106,78,87],[116,76,86],[118,69,79],[112,67,75]],enamel,54,bell,(u,v)=>.93-.21*ease((v-.78)*5));
 m.patch(50,5,(u,v)=>{
  const a=u*tau;
  return bell([(77+1.6*sin(v*PI))*sin(a),103+8*v,(87+1.6*sin(v*PI))*cos(a)],a,.67+.08*v);
 },gunmetal,.83,1,true);
 flex(249,49);
 bone(2);
 flex(3,47);
 m.loft([[0,44,44],[30,53,51],[76,54,51],[210,42,38],[269,33,31]],leather,32);
 m.loft([[24,46,46],[21,61,60],[31,65,63],[76,62,60],[140,55,53],[228,44,43],[251,41,40],[257,34,32]],glove,96,quilt(22),shade(22));
 for(const [d,r] of [[22,65],[238,45]])m.loft([[d-3,r-4,r-5],[d,r,r-1],[d+7,r,r-1],[d+10,r-4,r-5]],leather,40);
 flex(263,35,glove);
 bone(3);
 flex(5,34,glove);
 bone(4);
 flex(5,92);
 m.loft([[-9,87,86],[64,92,101],[145,89,93],[306,72,79],[419,58,61],[436,54,55]],leather,96,quilt(24),shade(24));
 // Split robe panels follow the thighs, leaving the inside of the stride open.
 m.patch(28,26,(u,v)=>{
  const a=-.42+u*2.88+.67*v*v,r=105-11*v+3.4*cos(18*u-v*3);
  return [side*(r*sin(a)+v*8),-10+v*(413+57*sin(PI*u)),(r+9)*cos(a)-12*v];
 },cloth,(u,v)=>.94+.08*cos(18*u-v*3)-.19*ease((.04-u)*25),side);
 flex(421,62);
 bone(5);
 flex(0,63);
 m.loft([[-15,53,57,0],[37,62,67,0],[121,67,75,-6],[234,57,63,-7],[336,44,51,0],[407,42,46,0],[447,38,42,0]],leather,38);
 // Separate floating knee cup, central ridge and bevelled shin wings.
 m.loft([[-64,13,7,53],[-47,52,15,54],[-5,69,21,59],[35,63,18,64],[63,41,9,65],[73,6,3,65]],enamel,36,
  ([x,y,z])=>[x,y+12*(x/70)**2,z-28*(x/70)**2],.97,.75);
 for(const s of [-1,1]){
  m.patch(20,30,(u,v)=>{
   const a=u*1.41,d=28+v*343+22*u+10*sin(PI*u);
   const r=73-25*v+8*sin(1.38*PI*v);
   return [s*r*sin(a),d,(r+7)*cos(a)+11*(1-u)**5+2.5*sin(PI*u)-5*sin(v*PI)];
  },enamel,(u,v)=>.93-.16*ease((u-.92)*15),s);
 }
 m.patch(10,30,(u,v)=>{
  const t=u*2-1;
  return [t*(9-2*v),27+v*347,89-25*v+8*sin(1.38*PI*v)-5*sin(PI*v)+3.6*(1-t*t)];
 },gunmetal,.88);
 bone(6);
 const map=m.map;
 m.map=([x,y,z])=>map([x,(y+2*z)/Math.sqrt(5),(z-2*y)/Math.sqrt(5)]);
 m.loft([[-67,34,39,0],[-45,42,48,0],[-2,47,63,10],[13,50,91,36],[23,53,115,58],[32,56,131,69],[48,56,134,70],[52,54,131,70]],leather,44,
  ([x,y,z])=>[x*(1+.06*cos(z*.025)),y+5*ease((z-151)/50),z],.97,.76);
 m.loft([[46,54,132,70],[50,58,136,70],[59,58,136,70],[62,56,134,70],[62,.1,.1,70]],rubber,40,
  ([x,y,z])=>[x,y-6*ease((z-161)/38),z],1,.76);
 return m;
}
// Fixed topology. UVs follow the weave, even when a fold travels down the
// cloth. Do not retain pose state on the renderer shared by multiple actors.
const cols=88,rows=40,stride=cols+1;
function cape(){
 const size=stride*(rows+1),p=new Float32Array(size*3),n=new Float32Array(size*3);
 const uv=new Float32Array(size*2),ix=new Uint16Array(cols*rows*6);
 let k=0;
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const t=j*stride+i;
  uv[2*t]=i/cols;uv[2*t+1]=j/rows;
  if(i<cols&&j<rows){
   ix.set([t,t+1,t+stride,t+1,t+stride+1,t+stride],k);k+=6;
  }
 }
 return {p,n,uv,ix};
}
function drape(mesh,a){
 const {p,n}=mesh,g=a.gait||{x:0,z:a.walk?3:0,phase:(a.walk||0)/tau};
 const speed=Math.hypot(g.x,g.z),walk=ease(speed/2.5),run=ease((speed-2.5)/3.5);
 const air=ease(g.air||0),land=g.land||0,drive=walk*(1-air),side=g.x/(speed||1);
 const phase=tau*g.phase,draft=walk*(.29+.17*run)*(1-.58*side*side);
 const flight=air*(.19+.11*(g.tuck||0)-.055*(g.push||0));
 const floor=.022-(a.offset||0),step=3*stride;
 for(let j=0;j<=rows;j++){
  const v=j/rows,spread=ease(v/.105),bend=v*v*(2-v);
  const trail=phase-3.85*v,roll=drive*sin(trail);
  const sway=bend*((.053+.027*run)*roll-.176*side*walk);
  const bow=bend*(draft+flight+.10*land+.063*drive*sin(2*phase-5.8*v));
  const width=.135+.152*spread+.197*v+.032*walk*bend;
  for(let i=0;i<=cols;i++){
   const u=2*i/cols-1,t=3*(j*stride+i),edge=u*u;
   const folds=(u*4.85+.11*sin(8*u+.3)+.09*sin(3.2*v+u*6)+.109*roll*v)*tau;
   const ridge=(cos(folds)+.22*cos(2*folds+.7))*(.007+.012*v)*(.25+.75*spread);
   const x=(u+.105*sin(PI*u))*width+sway;
   let y=1.493-1.433*v-edge*(.025+.047*spread)*(1-v)+v**6*(.010*cos(3.5*PI*u)+.011*edge);
   let z=-.126-.074*spread-.127*v+edge*(.109+.04*v)+ridge-bow-.090*bend*u*roll+.022*drive*bend*sin(trail*2+5*u);
   // Accommodate the actual trailing shin/heel on either side, including
   // backward and diagonal movement. A broad falloff spreads the contact.
   if(j>11&&a.legs)for(const leg of a.legs){
    const {knee,ankle,hip}=leg,b=y>knee[1]?hip:knee,c=b===hip?knee:ankle;
    const f=clamp((b[1]-y)/Math.max(.001,b[1]-c[1]));
    const dx=x-(b[0]+(c[0]-b[0])*f)*(.26/.24);
    const rear=b[2]+(c[2]-b[2])*f-.122;
    const push=Math.max(0,z-rear);
    z-=push*(1-ease((abs(dx)-.064)/.23))*ease((y-ankle[1]+.28)/.23);
   }
   // Lift the train as it swings out. Preserve segment length below
   // the yoke by integrating each strip instead of stretching it in Z.
   if(j>5){
    const k=t-step,dx=x-p[k],dz=z-p[k+2],len=(1.433-.072*edge)/rows;
    const drop=Math.sqrt(Math.max(.26*len*len,len*len+.000044-dx*dx-dz*dz));
    y=p[k+1]-drop+.0007*edge;
   }
   p[t]=x;p[t+1]=y;p[t+2]=z;
  }
 }
 for(let i=0;i<=cols;i++){
  const lift=Math.max(0,floor-p[3*(rows*stride+i)+1]);
  if(lift)for(let j=6;j<=rows;j++){
   const k=3*(j*stride+i),v=(j-5)/(rows-5);
   p[k+1]+=lift*v**3;p[k+2]-=lift*.72*v*v;
  }
  // In a deep crouch the train can touch down before the very last row.
  // Let those folds settle on the floor while retaining the trailing arc.
  if(a.crouch)for(let j=6;j<=rows;j++){
   const k=3*(j*stride+i)+1;
   if(p[k]<floor+.055)p[k]=floor+.055*Math.exp((p[k]-floor-.055)/.055);
  }
 }
 // Recompute smooth normals in place for highlights on moving folds.
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const t=3*(j*stride+i),l=i?t-3:t,r=i<cols?t+3:t,b=j?t-step:t,c=j<rows?t+step:t;
  const x=p[r]-p[l],y=p[r+1]-p[l+1],z=p[r+2]-p[l+2];
  const a=p[c]-p[b],d=p[c+1]-p[b+1],e=p[c+2]-p[b+2];
  const nx=y*e-z*d,ny=z*a-x*e,nz=x*d-y*a,len=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
  n[t]=nx/len;n[t+1]=ny/len;n[t+2]=nz/len;
 }
 return mesh;
}
const lighting=`
 if(uMode>40.5&&uMode<42.5){
  bool cape=uMode>41.5;
  float kind=cape?3.:floor(vUV.x+.5),ao=cape?1.:vUV.y;
  vec3 N=dot(n,view)<0.?-n:n;
  vec3 R=reflect(-view,N);
  float sky=smoothstep(-.19,.86,R.y);
  float edge=pow(1.-clamp(dot(N,view),0.,1.),3.);
  float key=max(0.,dot(N,normalize(vec3(-.57,.79,.51))));
  float side=max(0.,dot(N,normalize(vec3(.83,.53,-.42))));
  float strip=pow(max(0.,dot(normalize(vec3(R.x,R.y*.52,R.z)),normalize(vec3(.85,.25,.49)))),42.);
  float window=pow(max(0.,dot(R,normalize(vec3(-.44,.78,.46)))),48.);
  float back=pow(max(0.,dot(R,normalize(vec3(.30,.65,-.70)))),32.);
  vec3 metal=vec3(.86,.925,1.)*(.023+.105*sky+.20*edge+.41*window+.36*strip+.33*back);
  float diffuse=.57+.48*key+.31*side;
  color=vec3(.032,.035,.041)*diffuse+metal*.82;
  if(kind==1.)color=vec3(.234,.253,.277)*diffuse+metal*.86;
  if(kind==2.||kind==6.)color=vec3(.068,.073,.082)*diffuse+metal*(kind==6.?.25:.17);
  if(kind==3.){
   vec2 uv=cape?vUV*vec2(4.,5.):vRest.xy*4.;
   float textureGrain=texture2D(uTex,uv).r;
   float hem=cape?min(min(vUV.x,1.-vUV.x),1.-vUV.y):1.;
   float seam=1.-smoothstep(.0008,.0023,abs(hem-.009));
   float sheen=pow(max(0.,1.-abs(dot(N,view))),2.);
   float folds=abs(dot(N,normalize(vec3(.71,.34,-.76))));
   color=vec3(.085,.091,.102)*(.54+.62*key+.49*side+.18*sheen+.32*folds+.31*(textureGrain-.5));
   color*=1.-.16*seam-.25*(1.-smoothstep(.002,.006,hem));
   if(cape)color*=.77+.23*smoothstep(.0,.13,vUV.y);
  }
  if(kind==4.)color=vec3(.64,.66,.68)*diffuse+metal;
  if(kind==5.)color=vec3(.036,.039,.045)*diffuse+.064*metal;
  if(kind==7.)color=vec3(.90,.047,.028)+metal*.32;
  if(kind==8.)color=vec3(.049,.52,.89)+metal*.42;
  if(kind==9.)color=vec3(.028,.87,.19)+metal*.34;
  if(kind==10.)color=vec3(.82,.83,.80)*diffuse+metal*.53;
  color*=ao;
 }
`;
function draw(r,a,model){
 const gl=r.gl;
 if(!r.vaderSuit){
  const cloth=cape(),mesh=r.mesh(cloth);
  mesh.indexBuffer=gl.createBuffer();mesh.count=cloth.ix.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,cloth.ix,gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
   gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[i]);gl.bufferData(gl.ARRAY_BUFFER,cloth.p.byteLength,gl.DYNAMIC_DRAW);
  }
  r.vaderSuit={parts:[torso(),limbs(1),limbs(-1),gloves()].map(m=>m.upload(r)),cloth,mesh};
 }
 const {parts,cloth,mesh}=r.vaderSuit,tex=r.cotton||r.fabric;
 for(const part of parts)r.draw(part,model,[1,1,1,1],tex,41,.52);
 drape(cloth,a);
 for(let i=0;i<2;i++){
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[i]);gl.bufferSubData(gl.ARRAY_BUFFER,0,i?cloth.n:cloth.p);
 }
 r.draw(mesh,model,[1,1,1,1],tex,42,.06);
}
root.RoyaleVader={draw,lighting,torso,limbs,cape,drape,cols,rows};
})(window);
