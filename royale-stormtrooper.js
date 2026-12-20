'use strict';
(function(root){
const tau=Math.PI*2, sin=Math.sin, cos=Math.cos, abs=Math.abs;
const add=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]), sub=(a,b)=>add(a,b,-1);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
const gaussian=(x,c,r)=>Math.exp(-(((x-c)/r)**2)),signedPow=(x,k)=>Math.sign(x)*abs(x)**k;
const WHITE=0,SEAL=1,LENS=2,GRAPHITE=3,BLUE=4,STEEL=5,CLOTH=6,IVORY=7;
// Cubic interpolation through measured sections. Keep the end tangents
// one-sided so thin rolled edges do not fold back on themselves.
function curve(rows,t){
 const x=clamp(t)*(rows.length-1),i=Math.min(rows.length-2,Math.floor(x)),f=x-i;
 const a=rows[i],b=rows[i+1],p=rows[Math.max(0,i-1)],q=rows[Math.min(rows.length-1,i+2)];
 return a.map((v,k)=>{
  const d=b[k]-v,l=v-p[k],r=q[k]-b[k];
  const m=d*l>0?2*d*l/(d+l):0,n=d*r>0?2*d*r/(d+r):0;
  return mix(v,b[k],f*f*(3-2*f))+f*(1-f)*((1-f)*m-f*n);
 });
}
// Each rigid part uses a single bone. UV stores the material and baked
// cavity shading. Fine surface texture is sampled separately in rest space.
class Shell {
 constructor(){this.p=[];this.n=[];this.uv=[];this.ix=[];this.j=[];this.w=[];this.bone=0;this.map=p=>p}
 patch(cols,rows,fn,mat=WHITE,ao=1,sign=1,loop=false){
  const first=this.p.length/3,step=cols+1,points=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)points.push(this.map(fn(i/cols,j/rows)));
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const k=j*step+i,l=k+first;
   const du=sub(points[i===cols?(loop?k-cols+1:k):k+1],points[i===0?(loop?k+cols-1:k):k-1]);
   const dv=sub(points[j===rows?k:k+step],points[j===0?k:k-step]);
   const normal=sign>0?cross(dv,du):cross(du,dv);
   this.p.push(...points[k]);this.n.push(...unit(normal));
   this.uv.push(mat,typeof ao==='function'?ao(i/cols,j/rows):ao);
   this.j.push(this.bone,0,0,0);this.w.push(1,0,0,0);
   if(i<cols&&j<rows)this.ix.push(l,l+step,l+1,l+1,l+step,l+step+1);
  }
 }
 // The local Y axis points down the limb. Sections give length, lateral
 // radius, depth and optional offsets along Z and X.
 loft(rows,mat=WHITE,cols=32,warp=null,ao=1,k=1,sign=1){
  this.patch(cols,(rows.length-1)*3,(u,v)=>{
   const a=tau*u,[d,w,h,z=0,x=0]=curve(rows,v);
   const p=[x+w*signedPow(sin(a),k),d,z+h*signedPow(cos(a),k)];
   return warp?warp(p,a,v):p;
  },mat,ao,sign,true);
 }
 tube(rows,mat=WHITE,cols=12,ao=1){
  const steps=(rows.length-1)*4,path=Array.from({length:steps+1},(_,i)=>curve(rows,i/steps));
  let e;
  const frames=path.map((c,i)=>{
   const dir=unit(sub(path[Math.min(i+1,steps)].slice(0,3),path[Math.max(0,i-1)].slice(0,3)));
   if(!e)e=abs(dir[2])<.9?[0,0,1]:[0,1,0];
   e=unit(add(e,dir,-dot(dir,e)));return [e,cross(dir,e)];
  });
  this.patch(cols,steps,(u,v)=>{
   const i=Math.round(v*steps),[e,f]=frames[i],c=path[i];
   return add(add(c.slice(0,3),e,c[3]*cos(u*tau)),f,c[3]*sin(u*tau));
  },mat,ao,1,true);
 }
 // A faceplate with an actual bevel. The back is sunk into its support.
 panel(center,w,h,d,r,mat=WHITE,angle=0,ao=1){
  const map=this.map,ca=cos(angle),sa=sin(angle);
  this.map=([x,z,y])=>map(add(center,[ca*x+sa*z,y,-sa*x+ca*z]));
  const a=w/2,b=h/2,t=Math.min(r,a*.6,b*.6);
  this.loft([[-d*.5,a-t,b-t],[-d*.42,a,b],[d*.5-t,a,b],[d*.5,a-t,b-t],[d*.5,.02*a,.02*b]],mat,24,null,
   (u,v)=>ao*(.76+.24*clamp(v*1.7)),.24,-1);
  this.map=map;
 }
 upload(r){
  if(this.p.length/3>65535)throw Error('Armour exceeds WebGL 1 index limit');
  const gl=r.gl,m=r.mesh(this);
  m.indexBuffer=gl.createBuffer();m.count=this.ix.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(this.ix),gl.STATIC_DRAW);
  return m;
 }
}
function helmet(){
 const m=new Shell();
 // Coordinates follow the supplied helmet, with Y measured from the crown.
 // The dome is narrower than the flared lower cheek tubes.
 m.map=([x,y,z])=>[x*.00291,1.817-y*.00289,.012+z*.00291];
 const dome=(a,v)=>{
  const t=.002+(Math.PI/2-.002)*v;
  const radius=Math.pow(sin(t),.83);
  return [41.3*radius*sin(a),35.4*(1-Math.pow(cos(t),1.25)),(47.2*cos(a)-1)*radius];
 };
 m.patch(88,28,(u,v)=>dome(tau*u,v),WHITE,(u,v)=>1-.045*v**8,1,true);
 // Rows encode the width, front and rear depth and the bridge prominence.
 const rings=[
  [32,40.5,44,-46,1],[37,40,43.7,-47,1],[43,39.6,42.4,-47,1.9],
  [49,39.6,42,-46.5,4.4],[55,40.2,43.6,-46.8,7.7],[61,40,44.5,-47,10.6],
  [67,40,44.8,-47.6,12.4],[73,42,45.4,-48,11],[79,44,47.5,-48,7.4],
  [85,45.5,49,-47,5.3],[91,45.5,48.5,-43,5.2],[97,42,48,-34,5.6],
  [103,35,47,-21,6],[108,27,45,2,6],[112,18,42,21,6],[114,6,36,32,1]
 ];
 const section=y=>{
  let i=0;while(i<rings.length-2&&y>rings[i+1][0])i++;
  return curve(rings,(i+(y-rings[i][0])/(rings[i+1][0]-rings[i][0]))/(rings.length-1));
 };
 function surface(a,y,off=0){
  const [,r,f,b,nose]=section(y),s=sin(a),c=cos(a),x=r*s;
  const ax=abs(x),bridge=gaussian(x,0,8.5+.23*Math.max(0,y-48));
  const cheek=gaussian(ax,28,8.5)*gaussian(y,63,12);
  const lens=gaussian(ax,21,13)*gaussian(y,45,8);
  const z=c>0?f*c+nose*bridge*c-5*cheek*c-2.8*lens*c:b*(-c);
  return [x+s*off,y,z+c*off];
 }
 const face=(x,y,d=0)=>{
  const p=surface(Math.asin(Math.max(-.999,Math.min(.999,x/section(y)[1]))),y);
  return [x,y,p[2]+d];
 };
 m.patch(128,88,(u,v)=>surface(tau*u,32+82*v),WHITE,(u,v)=>{
  const a=tau*u,y=32+82*v,x=abs(40*sin(a));
  return .98-.135*gaussian(y,38,5)-.085*gaussian(y,85,8)
    -(cos(a)>0?.25*gaussian(x,20,15)*gaussian(y,46,9)+.15*gaussian(x,31,9)*gaussian(y,64,14):0);
 },1,true);
 // Moulded brow trim and the raised return of the cap.
 for(const [h,r,mat] of [[34.2,1.25,WHITE],[36.3,1.45,SEAL]]){
  m.patch(94,8,(u,v)=>{
   const a=(u-.5)*Math.PI*1.23,b=v*Math.PI;
   return [(40.9+r*sin(b))*sin(a),h+(mat===SEAL?3.05:1.55)*(v*2-1)+1.2*sin(a)**2,(47.2+r*sin(b))*cos(a)-.7];
  },mat,1);
 }
 for(const s of [-1,1]){
  // The lens lower rim slopes down towards the temples. The white
  // eyelid is stepped back from a dark flexible gasket.
  const contour=[[.35,37,39.6],[5.3,37,42],[13,36.8,45.3],[21.5,37.2,50.4],[27.5,37.8,52.4],[31.6,38,50],[34.6,39.1,43],[34.7,40.6,41.2]];
  const eye=(u,v,expand,d)=>{
   const [x,t,b]=curve(contour,u),y=mix(t,b,v);
   return face(s*(x+(u*2-1)*expand),y+(v*2-1)*expand,d);
  };
  m.patch(42,14,(u,v)=>eye(u,v,2.4,1.15),IVORY,(u,v)=>.73+.24*abs(v*2-1),s);
  m.patch(42,14,(u,v)=>eye(u,v,.94,1.65),SEAL,.84,s);
  m.patch(42,16,(u,v)=>eye(u,v,0,2.1+.92*sin(Math.PI*u)*sin(Math.PI*v)),LENS,1,s);
  const lip=Array.from({length:11},(_,i)=>[...eye(i/10,1,2.15,1.65),1.18-.6*abs(i/5-1)]);
  m.tube(lip,WHITE,9,.97);
  // Recesses under the lenses, with vertical pinstripes.
  function tear(u,v,extra,d){
   const [y,a,b]=curve([[49,33.2,33.8],[54,29.3,34.2],[59,29,33.6],[64,29.7,33.3],[68,31,32.2]],v);
   return face(s*(mix(a,b,u)+extra*(u*2-1)),y+extra*(v*2-1),d);
  }
  m.patch(10,18,(u,v)=>tear(u,v,.63,.95),SEAL,1,s);
  m.patch(10,18,(u,v)=>tear(u,v,0,1.46),GRAPHITE,.95,s);
  for(let i=0;i<4;i++)m.patch(2,8,(u,v)=>tear(.12+i*.22+u*.077,.25+.58*v,0,1.88),SEAL,1,s);
  // Temple traps and rear vents wrap around the dome.
  for(const [a0,a1,y0,y1,count] of [[1.05,1.52,20,32,0],[2.25,2.99,17,31,11]]){
   const trap=(u,v,e)=>{
    const y=mix(y0,y1,v),a=s*mix(a0+.061*(1-v),a1-.045*(1-v),u);
    const t=Math.acos(Math.max(0,1-y/35.4)**.8);
    return add(dome(a,t/(Math.PI/2)),[sin(a),0,cos(a)],e);
   };
   m.patch(28,10,(u,v)=>trap(u,v,.44),SEAL,1,s);
   m.patch(28,10,(u,v)=>trap(.043+.914*u,.082+.836*v,.75),GRAPHITE,1,s);
   for(let i=0;i<count;i++)m.patch(2,6,(u,v)=>trap(.105+i*.076+.019*u,.23+.60*v,1.05),SEAL,1,s);
  }
  // From the ear to the aerator, a continuous curved cheek tube.
  const rail=[[30,68,-24,2],[36,70,-17,7],[39,72,-7,9],[40,78,6,10.1],[39,82,18,10.7],[35.8,86,30,11.55],[30,89,39,12.3],[23,94,44,11.3],[19,98,46,8.6]];
  const mirror=rows=>rows.map(([x,...rest])=>[s*x,...rest]);
  m.tube(mirror(rail),WHITE,28,(u,v)=>.95+.045*sin(v*4));
  for(let i=0;i<13;i++){
   const t=.377+i*.0355;
   m.patch(3,8,(u,v)=>{
    const [x,y,z,r]=curve(rail,t+.015*u+.012*sin(Math.PI*v)),a=-.78+.73*v;
    const c=curve(rail,t+.01),d=curve(rail,t-.01),theta=Math.atan2(d[0]-c[0],c[2]-d[2]);
    return [s*(x+(r+.43)*cos(a)*cos(theta)),y+(r+.43)*sin(a),z+(r+.43)*cos(a)*sin(theta)];
   },BLUE,1,s);
  }
  // Stepped ear disc, grey switch panel and slotted screws.
  const sidePart=(path,mat,cols=26)=>m.tube(mirror(path),mat,cols);
  sidePart([[38,55,-1,12],[41,55,-1,13],[42,55,-1,12.6],[42.4,55,-1,1]],SEAL);
  sidePart([[41.9,55,-1,12.4],[44,55,-1,12.4],[44.8,55,-1,10.5],[45,55,-1,.1]],WHITE);
  sidePart([[44.8,55,-1,7.4],[45.8,55,-1,7.2],[46,55,-1,.2]],GRAPHITE);
  for(let i=-1;i<=1;i++)m.tube([[46.2*s,50,i*2.7-1,.73],[46.2*s,60,i*2.7-1,.73]],i===1?SEAL:IVORY,7);
  m.tube(mirror([[39.8,39,0,3],[40.6,45,0,4.3],[41.4,67,-1,5],[42,78,-3,5.7],[43,86,-7,3.8]]),WHITE,14);
  for(const y of [42,68,81])sidePart([[43,y,-1,1.2],[46,y,-1,1.26],[46.3,y,-1,.1]],STEEL,10);
  // Aerators project out of deeply recessed, white-rimmed sockets.
  const nozzle=(rows,mat,cols=30)=>m.patch(cols,3*(rows.length-1),(u,v)=>{
   const [z,r]=curve(rows,v);
   return [s*(18.4+(z-56)*.10+r*sin(tau*u)),98+(z-56)*.11+r*cos(tau*u),z];
  },mat,1,-s,true);
  nozzle([[42,12.3],[50,13.1],[55,12.15],[57,10.1],[56,8.98],[52,8.1]],WHITE);
  nozzle([[52,9],[55.2,9],[55.6,5.2],[55.7,.3]],GRAPHITE);
  nozzle([[54.5,6.1],[57,6.4],[59,5.6],[61,5.4],[61.3,.12]],SEAL);
  nozzle([[60.8,5.6],[61.6,5.55],[61.7,4.3]],STEEL);
  nozzle([[61.45,4.35],[61.76,4.21],[61.78,.11]],SEAL);
  for(let i=-3;i<=3;i++){
   const h=Math.sqrt(15-i*i);
   m.tube([[s*(19+i),98.65-h,62,.13],[s*(19+i),98.65+h,62,.13]],STEEL,5,.65);
  }
 }
 // The mouth is an angular upward arch. Individual grille openings are
 // separated by narrow ribs, with a white lip above and below the cut.
 const frown=x=>63.8+.51*(Math.sqrt(4+x*x)-2)+1.15*gaussian(abs(x),19,5);
 const slit=(x,v,d)=>face(x,frown(x)+v*(3.25-2.9*(abs(x)/27)**1.56),d);
 m.patch(76,8,(u,v)=>slit(54*u-27,2*v-1,1.1),GRAPHITE,.88);
 for(let i=-5;i<=5;i++){
  const x=i*4.12;
  m.patch(6,6,(u,v)=>slit(x+(u-.5)*3.24+(v-.5)*Math.sign(i)*.83,v*1.78-.89,1.68),SEAL,.8);
 }
 for(const side of [-1,1]){
  const lip=Array.from({length:19},(_,i)=>[...slit(3*i-27,1.32*side,1.32),.34+.84*sin(Math.PI*i/18)]);
  m.tube(lip,WHITE,9);
 }
 // Chin vocoder with a scalloped outline and polished black ribs.
 for(let i=-3;i<=3;i++){
  const x=i*2.23,y=87+abs(i)*2.7+(abs(i)===1?-.7:0);
  m.tube([[x,y,51.2,1.1],[x,y+1.6,55.8,1.55],[x,102,56.9,1.61],[x,107,54,1.49],[x,110,49,1.26]],SEAL,10);
 }
 m.patch(75,6,(u,v)=>surface(tau*u,98+6*cos(tau*u)+3*v,1.25),SEAL,.8,1,true);
 return m;
}
function torso(){
 const m=new Shell();
 m.map=([x,y,z])=>[x*.001,-y*.001,z*.001];
 // Black ribbed neck seal and fabric under the arm openings.
 m.loft([[-1570,76,77,8],[-1470,86,86,8],[-1440,179,93,6],[-1380,201,109,4],[-1260,166,108,6],[-1120,147,97,5],[-953,164,101,0],[-879,143,96,0],[-828,81,92,4],[-791,62,69,7],[-778,21,30,7]],CLOTH,42);
 for(let i=0;i<6;i++){
  const y=-1533+i*11;
  m.loft([[y,84,86,7],[y+4,87,89,7],[y+9,85,87,7]],SEAL,32);
 }
 // Chest shell, narrower around the armholes with a sculpted breast ridge
 // and an arched lower return above the separate abdominal plate.
 const shell=[[-1474,94,86,9],[-1473,114,97,8],[-1454,135,110,7],[-1400,149,126,9],[-1342,164,147,12],[-1297,176,154,14],[-1259,181,145,11],[-1206,178,129,8],[-1182,179,130,9],[-1176,177,128,9],[-1176,164,118,9]];
 const shape=([x,y,z],a,v)=>{
  const front=clamp(cos(a)*2),side=abs(sin(a));
  const line=1303+29*side,fold=gaussian(-y,line,23);
  y+=31*side**2*clamp((v-.52)*3.9)-17*(1-side)*clamp((v-.52)*3.9);
  z+=front*(11*fold*gaussian(abs(x),93,66)-6*gaussian(x,0,24)*gaussian(y,-1335,77));
  return [x,y,z];
 };
 m.loft(shell,WHITE,72,shape,(u,v)=>.985-.2*gaussian(v,.016,.088)-.12*gaussian(v,.965,.045)-.05*gaussian(v,.66,.054),.91);
 // Shoulder bridges have parallel raised ribs spanning front to back.
 for(const s of [-1,1]){
  const strap=(u,v,d)=>{
   const a=mix(-1.06,1.14,v);
   return [s*(117+42*u+9*sin(a)), -1385-(89+d)*cos(a)+u*9,(112+d)*sin(a)+6];
  };
  m.patch(10,30,(u,v)=>strap(u,v,0),IVORY,.96,-s);
  for(let i=0;i<13;i++)m.patch(6,5,(u,v)=>strap(.04+.92*u,.02+i*.074+.045*v,3.8*sin(v*Math.PI)+1),WHITE,1,-s);
 }
 m.loft([[-1220,165,116,7],[-1167,171,122,6],[-1093,157,117,6],[-1020,157,113,6],[-953,171,109,5],[-934,159,102,5]],IVORY,56,null,(u,v)=>.97-.27*gaussian(v,.17,.095)-.13*gaussian(v,.805,.087),.87);
 for(const s of [-1,1]){
  for(let i=0;i<3;i++){
   const a=s*(.47+i*.202),x=159*sin(a),z=119*cos(a)+6;
   m.panel([x,-1096,z],23,125,13,4,WHITE,a,.96);
  }
  m.panel([s*125,-1118,72],39,130,18,4,WHITE,s*.85);
 }
 // Two separate raised switch banks, including the small blue buttons.
 m.panel([0,-1099,126],106,128,15,4,IVORY);
 m.panel([17,-1100,136],66,116,12,4,WHITE);
 m.panel([-32,-1100,136],26,116,12,4,WHITE);
 m.panel([27,-1107,143],29,64,5,2,IVORY);
 for(let i=0;i<4;i++)for(const x of [-32,1]){
  const y=-1138+24*i;
  m.tube([[x,y,141,7],[x,y,146,7],[x,y,147,5],[x,y,147.2,.3]],i===3||i===2&&x>0?BLUE:GRAPHITE,12);
 }
 for(let i=0;i<5;i++)m.tube([[16+i*5,-1135,146,1.1],[16+i*5,-1082,146,1.1]],WHITE,5);
 // Segmented belt. The two longer drop boxes hang below the last slots.
 m.loft([[-1030,165,126,7],[-1026,173,133,7],[-962,177,132,7],[-954,170,126,7]],IVORY,48,null,(u,v)=>.87+.09*sin(Math.PI*v),.88);
 for(let i=-3;i<=3;i++){
  const a=i*.303;
  m.panel([173*sin(a),-991,137*cos(a)+7],45,73,30,5,WHITE,a,.995);
 }
 for(const s of [-1,1]){
  const a=s*1.14;
  m.panel([s*164,-944,65],51,124,37,5,IVORY,a);
  m.panel([s*168,-933,66],47,102,42,4,WHITE,a);
  m.panel([s*158,-995,83],23,53,26,4,WHITE,a);
 }
 // Pelvis shell, tapered toward the saddle, and rear kidney plate.
 m.loft([[-972,151,108,10],[-949,151,111,12],[-915,118,108,14],[-870,85,102,14],[-823,65,84,12],[-798,54,67,13],[-790,35,46,15],[-793,15,18,15]],WHITE,44,
  ([x,y,z],a,v)=>[x,y+11*sin(a)**2,z+5*gaussian(x,0,22)*clamp(cos(a))],(u,v)=>.99-.14*gaussian(v,.10,.12),.86);
 for(const s of [-1,1]){
  m.tube([[s*141,-950,62,10],[s*114,-921,80,10],[s*86,-876,91,9],[s*66,-822,75,8],[s*48,-795,59,6]],CLOTH,12);
 }
 m.loft([[-956,162,100,-13],[-932,168,104,-14],[-874,155,100,-11],[-847,118,86,-10],[-843,102,76,-10]],IVORY,42,null,.96);
 // Inset back box with the characteristic circular and twin rectangular reliefs.
 m.panel([0,-1321,-126],237,186,38,10,IVORY,Math.PI);
 m.panel([0,-1321,-143],213,160,20,7,WHITE,Math.PI);
 for(const [z,r,mat] of [[-156,59,IVORY],[-161,51,WHITE],[-164,36,GRAPHITE],[-166,32,IVORY]]){
  m.tube([[40,-1320,z+6,r],[40,-1320,z,r],[40,-1320,z-2,r-3],[40,-1320,z-2,.3]],mat,30);
 }
 for(let i=0;i<5;i++){
  const a=i*tau/5;
  m.tube([[40+44*sin(a),-1320+44*cos(a),-160,3],[40+44*sin(a),-1320+44*cos(a),-164,3.2]],STEEL,8);
 }
 for(const x of [-76,-39]){
  m.panel([x,-1320,-155],27,113,16,5,IVORY,Math.PI);
  m.panel([x,-1320,-162],17,99,10,4,WHITE,Math.PI);
 }
 // Rear cylindrical belt canister with end caps and retaining clips.
 m.tube([[-96,-998,-132,34],[96,-998,-132,34]],GRAPHITE,28);
 for(const s of [-1,1]){
  m.tube([[79*s,-998,-132,36],[104*s,-998,-132,36],[108*s,-998,-132,33],[108*s,-998,-132,.2]],WHITE,24);
  m.panel([s*62,-1001,-156],17,78,18,3,STEEL,Math.PI);
 }
 m.panel([0,-1003,-163],98,41,12,3,WHITE,Math.PI);
 return m;
}
// Orthogonal coordinates along the game's bind rig, in millimetres. Each
// plate ends short of the hinge, with a round fabric joint under both cuffs.
function limbs(side){
 const m=new Shell(),rig=root.RoyaleHuman.rig,base=side===1?0:6;
 function bone(index){
  m.bone=base+index;
  const [a,b]=rig[m.bone],y=unit(sub(b,a)),x=unit(cross([0,0,1],y)),z=cross(y,x);
  m.map=([u,v,w])=>add(add(add(a,x,u*.001),y,v*.001),z,w*.001);
 }
 const cuff=(y,w,h,depth=7,mat=WHITE)=>m.loft([[y,w-4,h-4],[y+1,w,h],[y+depth-2,w,h],[y+depth,w-3,h-3]],mat,32,null,(u,v)=>.85+.15*sin(v*Math.PI));
 const flex=(y,r,r2=r)=>m.loft([[-1,.1],[-.82,.52],[-.46,.91],[0,1],[.46,.91],[.82,.52],[1,.1]].map(([d,w])=>[y+d*r*1.14,w*r,w*r2]),CLOTH,26,null,(u,v)=>.92+.08*cos(65*v));
 bone(1);
 flex(12,75,78);
 m.loft([[-2,56,60],[64,64,61],[140,55,53],[231,46,46],[263,39,39]],CLOTH,28);
 // The inner shoulder is cut away over the black gusset. The top curves
 // around the shoulder rather than capping the bicep with a flat cylinder.
 const bell=([x,y,z],a,v)=>{
  const inner=clamp(-side*sin(a));
  return [x+side*(14+11*v)+side*inner*34*clamp(v*2),y-(40*inner**2+12*abs(cos(a)))*v,z];
 };
 m.loft([[-74,6,6],[-67,38,38],[-46,67,72],[-6,82,89],[58,82,90],[107,79,84],[129,78,79],[132,75,76],[129,70,72]],WHITE,40,bell,(u,v)=>.995-.1*gaussian(v,.985,.05));
 m.loft([[75,54,55],[90,66,68],[125,66,66],[190,59,61],[220,55,57],[225,54,55],[224,45,46]],WHITE,34,null,(u,v)=>.986-.24*gaussian(v,.295,.12),.93);
 cuff(215,56,58);
 flex(253,45,46);
 bone(2);
 flex(3,44,44);
 m.loft([[0,40,41],[60,47,45],[216,34,32],[268,32,31]],CLOTH,24);
 m.loft([[30,45,44],[29,55,55],[36,61,60],[72,62,60],[153,54,52],[222,45,44],[246,43,42],[248,39,39],[245,34,34]],WHITE,36,([x,y,z],a,v)=>[x,y+13*cos(a)*clamp(1-v*3),z],(u,v)=>.99-.14*gaussian(v,.96,.08),.89);
 cuff(239,44,43);
 // Raised longitudinal strip and the small ladder of indentations.
 for(let i=0;i<10;i++){
  const y=65+i*15,r=61-.10*(y-65);
  m.panel([side*(r-1),y,0],21,8,4,1.3,IVORY,side*Math.PI/2,.84);
 }
 flex(260,34,32);
 bone(3);
 flex(11,32,32);
 // The hand plate stops before finger curl begins in the vertex shader.
 m.panel([side*26,46,0],58,53,16,5,WHITE,side*Math.PI/2);
 bone(4);
 flex(12,88,84);
 m.loft([[-7,78,81],[80,85,87],[270,67,70],[412,56,56],[433,56,56]],CLOTH,26);
 const thigh=([x,y,z],a,v)=>[x,y+clamp(1-v*3)*(27-35*side*sin(a))+clamp(3*v-2)*14*(1-cos(a)),z];
 m.loft([[2,77,76],[0,88,87],[13,94,94],[81,94,99],[179,89,90],[311,77,78],[367,72,73],[374,71,72],[374,65,66]],WHITE,40,thigh,(u,v)=>.986-.15*gaussian(v,.07,.095)-.12*gaussian(v,.99,.043),.93);
 for(const s of [-1,1]){
  const strip=[[60,99],[105,100],[197,89],[310,78],[372,73]];
  m.patch(8,24,(u,v)=>{
   const [y,z]=curve(strip,v);
   return [(u-.5)*18,y,s*(z+3.1*sin(Math.PI*u)-.8)];
  },WHITE,(u,v)=>.87+.13*sin(Math.PI*u),s);
 }
 if(side<0){
  cuff(336,81,84,54,IVORY);
  for(let i=-2;i<=2;i++){
   const a=i*.56;
   m.panel([81*sin(a),365,84*cos(a)],44,61,22,4,WHITE,a);
  }
 }
 flex(428,59,58);
 bone(5);
 flex(0,59,59);
 m.loft([[4,51,50],[65,55,55],[258,42,44],[423,33,36]],CLOTH,22);
 const calf=([x,y,z],a,v)=>[x,y-24*clamp(1-2*v)*cos(a)+13*clamp(v*3-2)*cos(a),z-7*sin(Math.PI*v)];
 m.loft([[46,58,62],[43,67,72],[51,70,74],[96,71,78],[166,68,76],[273,55,62],[374,45,50],[394,45,49],[396,41,46],[392,37,43]],WHITE,38,calf,(u,v)=>.986-.17*gaussian(v,.05,.058)-.135*gaussian(v,.974,.038),.88);
 for(const s of [-1,1]){
  m.patch(10,32,(u,v)=>{
   const [y,z]=curve([[44,73],[98,77],[163,76],[273,62],[388,49]],v);
   return [(u-.5)*(s>0?23:16),y,s*(z+3.3*sin(Math.PI*u)) - 7*sin(Math.PI*(.18+.58*v))];
  },WHITE,(u,v)=>.85+.15*sin(Math.PI*u),s);
 }
 if(side>0){
  m.loft([[-42,15,8,60],[-31,48,13,61],[-13,63,19,62],[24,67,20,65],[57,54,15,69],[72,24,7,70],[73,6,4,70]],WHITE,28,
   ([x,y,z],a,v)=>[x,y+20*(abs(x)/65)**1.5,z-21*(x/65)**2],(u,v)=>.94+.06*sin(Math.PI*v),.64);
 }
 // Ankle and toe share the foot bone. At rest the rig's toe points down
 // 26.6 degrees, so build the boot in a level frame over the heel.
 bone(6);
 const map=m.map;
 m.map=([x,y,z])=>map([x,(y+z*2)/Math.sqrt(5),(z-y*2)/Math.sqrt(5)]);
 m.loft([[-82,35,39,3],[-59,42,46,0],[-13,44,52,1],[3,47,68,13],[15,51,102,43],[29,54,125,65],[45,56,134,70],[51,55,133,70],[53,52,130,70]],WHITE,38,
  ([x,y,z],a,v)=>[x*(1+.055*cos(a)),y+4*gaussian(z,190,42),z],(u,v)=>.98-.17*gaussian(v,.18,.1)-.12*gaussian(v,.97,.06),.78);
 m.loft([[48,53,132,70],[51,56,135,70],[59,56,136,70],[62,54,134,70],[62,.1,.1,70]],SEAL,36,([x,y,z])=>[x,y-4*clamp((z-165)/35),z],1,.78);
 return m;
}
function gloves(){
 // Reuse the game's anatomical fingers, thumb and grip weights.
 const h=root.RoyaleHuman,m=new Shell(),unpack=(s,T=Float32Array)=>new T(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer);
 const p=unpack(h.variants.sport.p),n=unpack(h.variants.sport.n),j=unpack(h.joints),w=unpack(h.weights);
 const ids=new Map();
 function vertex(i){
  if(ids.has(i))return ids.get(i);
  const k=m.p.length/3;ids.set(i,k);
  m.p.push(...p.slice(i*3,i*3+3));m.n.push(...n.slice(i*3,i*3+3));
  m.uv.push(CLOTH,1);m.j.push(...j.slice(i*4,i*4+4));m.w.push(...w.slice(i*4,i*4+4));
  return k;
 }
 for(const source of Object.values(h.indices)){
  const ix=unpack(source,Uint16Array);
  for(let i=0;i<ix.length;i+=3){
   const f=ix.slice(i,i+3);
   if(f.some(k=>j[k*4]===3||j[k*4]===9||abs(p[k*3])>.438&&p[k*3+2]>.153))m.ix.push(...Array.from(f,vertex));
  }
 }
 return m;
}
// A soft sky, cool horizon and rectangular highlights reflected in the ABS.
// The fine relief and small abrasions stay fixed to the moulded plastic.
const lighting=`
 if(uMode>39.5&&uMode<40.5){
  float kind=floor(vUV.x+.5),ao=vUV.y;
  vec3 p=vRest,uvn=abs(vRestNormal);
  uvn*=uvn;uvn/=max(dot(uvn,vec3(1.)),.001);
  vec3 tex=texture2D(uTex,p.xy*3.1).rgb*uvn.z+texture2D(uTex,p.zy*3.1).rgb*uvn.x+texture2D(uTex,p.xz*3.1).rgb*uvn.y;
  vec3 N=normalize(n+(tex.rgb-.5)*.021);
  vec3 R=reflect(-view,N);
  float sky=.5+.5*N.y;
  float key=max(0.,dot(N,normalize(vec3(-.59,.66,.48))));
  float fill=max(0.,dot(N,normalize(vec3(.64,.37,-.63))));
  float fres=pow(1.-clamp(dot(N,view),0.,1.),3.);
  float strip=pow(max(0.,dot(normalize(vec3(R.x,R.y*.52,R.z)),normalize(vec3(.85,.25,.49)))),38.);
  float window=pow(max(0.,dot(R,normalize(vec3(-.44,.78,.46)))),62.);
  float glint=pow(max(0.,dot(R,normalize(vec3(.30,.65,-.70)))),36.);
  float shine=(.21*window+.13*strip+.19*glint+.060*fres)*(.70+.6*tex.g);
  vec3 illumination=vec3(.535,.541,.564)+vec3(.228,.239,.253)*sky+vec3(.197,.19,.175)*key+.126*fill;
  vec3 shell=vec3(1.,.995,.976)*(.99+.034*(tex.r-.5)-.082*max(0.,.42-tex.b));
  color=illumination*shell+shine;
  if(kind==1.)color=vec3(.022,.024,.030)+illumination*.026+shine*.31;
  if(kind==2.)color=vec3(.010,.016,.024)+(.012+.048*smoothstep(-.30,.65,R.y))*vec3(.6,.81,1.)+shine*.55+.014*fres;
  if(kind==3.)color=vec3(.47,.52,.57)*illumination+.32*shine;
  if(kind==4.)color=vec3(.082,.162,.29)*illumination+.17*shine;
  if(kind==5.)color=vec3(.61,.65,.68)*illumination+shine*1.72;
  if(kind==6.)color=vec3(.045,.048,.057)*(.25+.96*illumination)+.021*(tex.r-.5)+.013*fres+.12*shine;
  if(kind==7.)color*=vec3(.91,.922,.936);
  color*=ao;
 }
`;
function finish(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const g=canvas.getContext('2d'),im=g.createImageData(512,512);
 let seed=501;
 const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 for(let i=0;i<im.data.length;i+=4){
  const n=(rnd()+rnd()-1)*67;
  im.data.set([128+n,98+60*rnd(),126+34*rnd(),255],i);
 }
 g.putImageData(im,0,0);
 for(let i=0;i<185;i++){
  const x=rnd()*512,y=rnd()*512,a=rnd()*tau,len=2+29*rnd()**3;
  g.beginPath();g.moveTo(x,y);g.lineTo(x+len*cos(a),y+len*sin(a));g.lineWidth=.25+rnd()*.8;
  g.strokeStyle=i%4?'rgba(26,37,42,.35)':'rgba(241,245,251,.55)';g.stroke();
 }
 return canvas;
}
function draw(r,model){
 if(!r.stormtrooper){
  const parts={helmet:helmet(),torso:torso(),left:limbs(1),right:limbs(-1),gloves:gloves()};
  r.stormtrooper={texture:r.texture(finish(),512),parts:Object.fromEntries(Object.entries(parts).map(([name,s])=>[name,s.upload(r)]))};
 }
 const m=r.stormtrooper;
 for(const part of Object.values(m.parts))r.draw(part,model,[1,1,1,1],m.texture,40,.45);
}
root.RoyaleStormtrooper={draw,lighting,helmet,torso,limbs,gloves,Shell};
})(window);
