/* Church of Love, realism pass 1: geometry and micro-detail.
   Self-contained and reversible: nothing in the chapel script changes. Original meshes are only hidden (never moved,
   resized or removed), so tap targets, labels and seats keep working; remove this file or use ?rl=0 to get them back.
   Everything is built first and swapped in at the end, so an error leaves the original chapel untouched.
   Added/merged meshes never take part in raycasts. Uses its own seeded random stream, never the chapel's. */
(function(){
'use strict';
if(!window.__realism)return;
const T=window.THREE,NO=()=>{},warn=(...a)=>console.warn('[p1]',...a);
const Z_FRONT=-20,Z_BACK=46,HALF=18,WALL_H=31,NAVE_L=66;
let sd=4711;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
const near=(a,b,e)=>Math.abs(a-b)<(e||1e-3);

// ------------------------------------------------------------------ mesh builder
function Buf(){this.P=[];this.N=[];this.U=[];this.C=[];this.I=[];}
Buf.prototype={
  n(){return this.P.length/3;},
  v(x,y,z,a,b,c,u,w,k){this.P.push(x,y,z);this.N.push(a,b,c);this.U.push(u,w);this.C.push(k,k,k);return this.P.length/3-1;},
  q(a,b,c,d){this.I.push(a,b,c,a,c,d);},
  geo(color){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.N,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.U,2));if(color)g.setAttribute('color',new T.Float32BufferAttribute(this.C,3));g.setIndex(this.I);g.computeBoundingSphere();g.computeBoundingBox();return g;},
  // append any BufferGeometry through a matrix
  add(g,m,k){const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,o=this.n(),v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(m),flip=m.determinant()<0;
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);this.P.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();this.N.push(v.x,v.y,v.z);
      if(u)this.U.push(u.getX(i),u.getY(i));else this.U.push(0,0);k=k==null?1:k;this.C.push(k,k,k);}
    const ix=g.index,c=ix?ix.count:p.count;for(let i=0;i<c;i+=3){const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,d=ix?ix.getX(i+2):i+2;if(flip)this.I.push(o+a,o+d,o+b);else this.I.push(o+a,o+b,o+d);}return this;}
};
// swap journal: every change made when a feature goes live is recorded, so it can be taken back whole
function Journal(){this.u=[];}
Journal.prototype={
  set(o,k,v){const had=Object.prototype.hasOwnProperty.call(o,k),old=o[k];this.u.push(()=>{if(had)o[k]=old;else delete o[k];});o[k]=v;},
  hide(o){this.set(o,'visible',false);},
  add(p,...c){c.forEach(m=>{this.u.push(()=>p.remove(m));p.add(m);});},
  mat(m,props){this.u.push(()=>{m.needsUpdate=true;});Object.keys(props).forEach(k=>this.set(m,k,props[k]));m.needsUpdate=true;},
  undo(){while(this.u.length)this.u.pop()();}
};
const mesh=(g,m,cast,recv)=>{const o=new T.Mesh(g,m);o.castShadow=!!cast;o.receiveShadow=recv!==false;o.raycast=NO;o.userData.p1=1;return o;};

// ------------------------------------------------------------------ softened solids: face-weighted normals, one chamfer
// The chamfer vertices carry the flat face normals, so the edge shades as a round arris at the cost of one strip.
function softBox(w,h,d,b,uvm,bx){const B=new Buf(),H=[w/2,h/2,d/2];b=Math.min(b,H[0]*.8,H[1]*.8,H[2]*.8);const K=[bx||b,b,b];      // bx: narrower chamfer at the two x ends
  const F=[];                                                     // F[axis][sign] -> 4 vertex ids by (su,sv)
  const uv=(a,x,y,z)=>uvm?(a===0?[y,1-z]:a===1?[x,1-z]:[x,y]):(a===0?[z/d+.5,y/h+.5]:a===1?[x/w+.5,z/d+.5]:[x/w+.5,y/h+.5]);
  for(let a=0;a<3;a++){F[a]={};const u=(a+1)%3,v=(a+2)%3;[-1,1].forEach(s=>{const id={};[-1,1].forEach(su=>[-1,1].forEach(sv=>{const p=[0,0,0],n=[0,0,0];p[a]=s*H[a];p[u]=su*(H[u]-K[u]);p[v]=sv*(H[v]-K[v]);n[a]=s;
      const t=uv(a,...p);id[su+','+sv]=B.v(...p,...n,t[0],t[1],1);}));F[a][s]=id;const A=id['-1,-1'],C=id['1,-1'],D=id['1,1'],E=id['-1,1'];if(s>0)B.q(A,C,D,E);else B.q(A,E,D,C);});}
  const at=(a,s,S)=>F[a][s][S[(a+1)%3]+','+S[(a+2)%3]];
  const tri=(i,j,k,S)=>{const P=B.P,ax=P[j*3]-P[i*3],ay=P[j*3+1]-P[i*3+1],az=P[j*3+2]-P[i*3+2],bx=P[k*3]-P[i*3],by=P[k*3+1]-P[i*3+1],bz=P[k*3+2]-P[i*3+2];
    const o=(ay*bz-az*by)*S[0]+(az*bx-ax*bz)*S[1]+(ax*by-ay*bx)*S[2];if(o>0)B.I.push(i,j,k);else B.I.push(i,k,j);};
  for(let a=0;a<3;a++){const u=(a+1)%3,v=(a+2)%3;[-1,1].forEach(su=>[-1,1].forEach(sv=>{const S0=[0,0,0],S1=[0,0,0],O=[0,0,0];S0[a]=-1;S1[a]=1;S0[u]=S1[u]=O[u]=su;S0[v]=S1[v]=O[v]=sv;
      const p=at(u,su,S0),q=at(u,su,S1),r=at(v,sv,S1),t=at(v,sv,S0);tri(p,q,r,O);tri(p,r,t,O);}));}
  [-1,1].forEach(x=>[-1,1].forEach(y=>[-1,1].forEach(z=>{const S=[x,y,z];tri(at(0,x,S),at(1,y,S),at(2,z,S),S);})));
  return B.geo();}
// reads back the size of the chapel's own boxes and bevelled boards and returns the soft version of the same size
function soften(g){const p=g.parameters;if(!p)return null;
  if(g.type==='BoxGeometry'&&p.widthSegments===1&&p.heightSegments===1&&p.depthSegments===1){const m=Math.min(p.width,p.height,p.depth);return softBox(p.width,p.height,p.depth,Math.min(.018,m*.22),false);}
  if(g.type==='ExtrudeGeometry'&&p.shapes&&p.shapes.curves&&!p.shapes.holes.length&&p.shapes.curves.length===4&&p.shapes.curves.every(c=>c.type==='LineCurve')&&p.options.bevelEnabled&&near(p.options.bevelSize,p.options.bevelThickness)){
    const b=p.options.bevelSize,P=p.shapes.getPoints();const xs=P.map(q=>q.x),ys=P.map(q=>q.y),w=Math.max(...xs)*2+2*b,h=Math.max(...ys)*2+2*b;
    g.computeBoundingBox();const B=g.boundingBox;if(!near(B.max.x-B.min.x,w,.002)||!near(B.max.y-B.min.y,h,.002)||!near(B.max.z+B.min.z,0,.002))return null;
    return softBox(w,h,B.max.z-B.min.z,b,true);}
  return null;}
// smooth normals across shallow angles, keep real arrises; then share identical vertices
function crease(g,deg){const s=g.index?g.toNonIndexed():g,p=s.attributes.position,u=s.attributes.uv,n=p.count,fn=new Float32Array(n*3),map=new Map(),cos=Math.cos(deg*Math.PI/180),key=i=>Math.round(p.getX(i)*5e3)+'_'+Math.round(p.getY(i)*5e3)+'_'+Math.round(p.getZ(i)*5e3);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<n;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);b.cross(c);for(let k=0;k<3;k++){fn[(i+k)*3]=b.x;fn[(i+k)*3+1]=b.y;fn[(i+k)*3+2]=b.z;const K=key(i+k);let L=map.get(K);if(!L)map.set(K,L=[]);L.push(i+k);}}
  const B=new Buf(),weld=new Map(),out=new Int32Array(n);
  map.forEach((L,K)=>L.forEach(i=>{const x=fn[i*3],y=fn[i*3+1],z=fn[i*3+2],l=Math.hypot(x,y,z)||1;let X=0,Y=0,Z=0;
    L.forEach(j=>{const q=fn[j*3],r=fn[j*3+1],t=fn[j*3+2],m=Math.hypot(q,r,t)||1;if((x*q+y*r+z*t)/(l*m)>=cos){X+=q;Y+=r;Z+=t;}});
    const m=Math.hypot(X,Y,Z)||1;X/=m;Y/=m;Z/=m;const U=u?u.getX(i):0,V=u?u.getY(i):0,W=K+'|'+Math.round(X*40)+','+Math.round(Y*40)+','+Math.round(Z*40)+'|'+Math.round(U*200)+','+Math.round(V*200);
    let id=weld.get(W);if(id===undefined){id=B.v(p.getX(i),p.getY(i),p.getZ(i),X,Y,Z,U,V,1);weld.set(W,id);}out[i]=id;}));
  for(let i=0;i<n;i+=3)if(out[i]!==out[i+1]&&out[i+1]!==out[i+2]&&out[i]!==out[i+2])B.I.push(out[i],out[i+1],out[i+2]);
  return B.geo();}
function reExtrude(g,bs,cs){const p=g.parameters;return new T.ExtrudeGeometry(p.shapes,Object.assign({},p.options,{bevelSegments:Math.min(bs,p.options.bevelSegments||bs),curveSegments:cs}));}

// ------------------------------------------------------------------ relief maps
function normalTex(w,h,height,k){const H=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)H[y*w+x]=height(x+.5,y+.5);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h),D=im.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=(H[y*w+(x+1)%w]-H[y*w+(x+w-1)%w])*k/2,dy=(H[((y+1)%h)*w+x]-H[((y+h-1)%h)*w+x])*k/2,X=-dx,Y=dy,l=Math.hypot(X,Y,1),i=(y*w+x)*4;D[i]=127.5+127.5*X/l;D[i+1]=127.5+127.5*Y/l;D[i+2]=127.5+127.5/l;D[i+3]=255;}
  g.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;}
const ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);};
// same coursing as the chapel's own wall drawings: blocks bw x bh, half-bond, joint m px on each side
function ashlar(w,h,bw,bh,m,soft,tilt){const R=new Map(),rnd=(r,c)=>{const k=r+','+c;let v=R.get(k);if(!v)R.set(k,v=[rn()-.5,rn()-.5,rn()]);return v;};
  const N=new Float32Array(w*h);for(let i=0;i<w*h;i++)N[i]=rn();
  const g=Math.round(w/16),G=new Float32Array(g*g);for(let i=0;i<g*g;i++)G[i]=rn();                                 // smooth tiling noise, one cell per 16 px
  const low=(x,y)=>{const X=x/w*g,Y=y/h*g,i=Math.floor(X),j=Math.floor(Y),u=ss(0,1,X-i),v=ss(0,1,Y-j),q=(a,b)=>G[((b+g)%g)*g+(a+g)%g];return (q(i,j)*(1-u)+q(i+1,j)*u)*(1-v)+(q(i,j+1)*(1-u)+q(i+1,j+1)*u)*v;};
  return (x,y)=>{const r=Math.floor(y/bh),off=r%2?bw/2:0,X=((x+off)%w+w)%w,c=Math.floor(X/bw),fx=X-c*bw,fy=y-r*bh,hh=Math.min(bh,h-r*bh),t=rnd(r,c),l=low(x,y);
    const e=Math.min(fx,bw-fx,fy,hh-fy)-m;if(e<=0)return 0;const k=ss(0,soft*(.6+l),e);
    return k+((t[0]*(fx/bw-.5)+t[1]*(fy/hh-.5))*tilt+l*.5+low(x*2.37+31,y*2.37+7)*.22+N[((y|0)*w+(x|0))%(w*h)]*.05)*k;};}

// ------------------------------------------------------------------ profiled board running along x (pews)
function bar(B,o){ // {x0,x1,cy,cz,h,d,r:[front-top,front-bottom,back-bottom,back-top],seg,rot,div,cap,uo,tone(x,ty,tz,edge)}
  const r=Array.isArray(o.r)?o.r:[o.r,o.r,o.r,o.r],s=o.seg||2,pr=[],H=o.h/2,D=o.d/2;
  [[-1,1,0],[-1,-1,1],[1,-1,2],[1,1,3]].forEach(([sz,sy,k])=>{const R=r[k],a0={0:Math.PI/2,1:Math.PI,2:Math.PI*1.5,3:0}[k];   // angle from +z toward +y, turning counter-clockwise
    for(let i=0;i<=s;i++){const a=a0+i/s*Math.PI/2,c=Math.cos(a),q=Math.sin(a);pr.push({z:sz*(D-R)+c*R,y:sy*(H-R)+q*R,nz:c,ny:q,e:i>0&&i<s||s===1?1:0,k});}});
  const cr=Math.cos(o.rot||0),sr=Math.sin(o.rot||0),T2=(y,z)=>[y*cr-z*sr,y*sr+z*cr],div=o.div||1,M=pr.length;let per=o.uo||0;const V=pr.map((p,i)=>{if(i)per+=Math.hypot(p.y-pr[i-1].y,p.z-pr[i-1].z);return per;});const close=per+Math.hypot(pr[0].y-pr[M-1].y,pr[0].z-pr[M-1].z);
  const o0=B.n();for(let j=0;j<=div;j++){const x=o.x0+(o.x1-o.x0)*j/div;for(let i=0;i<=M;i++){const p=pr[i%M],[y,z]=T2(p.y,p.z),[ny,nz]=T2(p.ny,p.nz);
      B.v(x,o.cy+y,o.cz+z,0,ny,nz,x+(o.ux||0),i===M?close:V[i],o.tone?o.tone(x,p):1);}}
  for(let j=0;j<div;j++)for(let i=0;i<M;i++){const a=o0+j*(M+1)+i,b=a+M+1;B.q(a,b,b+1,a+1);}
  if(o.cap)[[o.x0,-1],[o.x1,1]].forEach(([x,sx])=>{const f=B.n();pr.forEach(p=>{const [y,z]=T2(p.y,p.z);B.v(x,o.cy+y,o.cz+z,sx,0,0,p.y+.3,p.z*.3,(o.capTone||.8));});for(let i=1;i<M-1;i++)sx>0?B.I.push(f,f+i+1,f+i):B.I.push(f,f+i,f+i+1);});}

// ------------------------------------------------------------------ flat outline swept through a stack of (offset, depth) rings
function cleanPts(shape,cs){const P=shape.extractPoints(cs).shape.map(p=>[p.x,p.y]),o=[];P.forEach(p=>{const q=o[o.length-1];if(!q||Math.hypot(p[0]-q[0],p[1]-q[1])>1e-4)o.push(p);});
  const a=o[0],b=o[o.length-1];if(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-4)o.pop();let A=0;o.forEach((p,i)=>{const q=o[(i+1)%o.length];A+=p[0]*q[1]-q[0]*p[1];});if(A<0)o.reverse();return o;}
function outline(pts){const n=pts.length,E=pts.map((p,i)=>{const q=pts[(i+1)%n],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy);return [dy/l,-dx/l];});
  return pts.map((p,i)=>{const a=E[(i+n-1)%n],b=E[i],d=a[0]*b[0]+a[1]*b[1],k=1/Math.max(.35,1+d),m=[(a[0]+b[0])*k,(a[1]+b[1])*k],l=Math.hypot(a[0]+b[0],a[1]+b[1])||1,av=[(a[0]+b[0])/l,(a[1]+b[1])/l];
    return {p,m,nIn:d>.72?av:a,nOut:d>.72?av:b};});}
// rings: [{o:offset,z:depth,nz:how much the normal faces +z (0..1),k:tone}], emitted as quads per edge; place(x,y,z)->world
function sweep(B,pts,rings,place,uv,fill){const L=outline(pts),n=L.length;
  for(let r=0;r<rings.length-1;r++){const A=rings[r],C=rings[r+1];for(let i=0;i<n;i++){const a=L[i],b=L[(i+1)%n],mk=(q,nn,R,end)=>{const nz=end==='b'&&R.nzB!=null?R.nzB:R.nz,t=Math.sqrt(Math.max(0,1-nz*nz))*(R.inv?-1:1),x=q.p[0]+q.m[0]*R.o,y=q.p[1]+q.m[1]*R.o,w=place(x,y,R.z),m=place(nn[0]*t,nn[1]*t,nz,1),U=uv(x,y,R.z);return B.v(...w,...m,U[0],U[1],typeof R.k==='function'?R.k(x,y):R.k);};
      const v0=mk(a,a.nOut,A,'a'),v1=mk(b,b.nIn,A,'a'),v2=mk(b,b.nIn,C,'b'),v3=mk(a,a.nOut,C,'b');if(place.flip)B.q(v0,v3,v2,v1);else B.q(v0,v1,v2,v3);}}
  if(fill)[fill].flat().forEach(f=>{const R=rings[f.ring],P2=L.map(q=>new T.Vector2(q.p[0]+q.m[0]*R.o,q.p[1]+q.m[1]*R.o)),o=B.n();P2.forEach(q=>{const U=uv(q.x,q.y,R.z);B.v(...place(q.x,q.y,R.z),...place(0,0,f.s,1),U[0],U[1],typeof f.k==='function'?f.k(q.x,q.y):f.k);});
    T.ShapeUtils.triangulateShape(P2,[]).forEach(t=>{const c=(f.s>0)!==!!place.flip;c?B.I.push(o+t[0],o+t[1],o+t[2]):B.I.push(o+t[0],o+t[2],o+t[1]);});});}

// ==================================================================================================== pews
function buildPews(ctx){const S=ctx.scene,G=S.children.filter(o=>o.isGroup&&near(Math.abs(o.position.x),5.6)&&near(o.position.y,0)&&o.children.length===13&&o.children.every(c=>c.isMesh));
  if(G.length!==30){warn('pews: expected 30, found '+G.length);return null;}
  const c0=G[0].children,seat=c0[0],bk2=c0[2],end=c0[5],kneel=c0.find(c=>c.geometry.type==='BoxGeometry'),decal=c0.find(c=>c.geometry.type==='PlaneGeometry'),pan=c0.find(c=>c.material===bk2.material&&c.geometry.type==='ExtrudeGeometry'&&near(c.rotation.y%Math.PI,-Math.PI/2)&&c.position.x<-4);
  if(!kneel||!decal||!pan)throw new Error('pew parts');
  const sh=end.geometry.parameters.shapes,ps=pan.geometry.parameters.shapes,L=9.2,HAND=1.1;
  function make(hi){const A=new Buf(),B=new Buf(),j=.007;                                                       // A: sunlit oak, B: darker oak
    const under=p=>p.ny<-.5?.8:1;
    if(hi){
      bar(A,{x0:-4.6,x1:4.6,cy:.51,cz:-.145,h:.1,d:.37,r:[.032,.022,j,j],seg:2,uo:.1,ux:.13,tone:(x,p)=>p.k===3||p.k===2&&p.ny>-.9?.62:under(p)*(p.k===0?1.07:1)});
      bar(A,{x0:-4.6,x1:4.6,cy:.51,cz:.165,h:.1,d:.25,r:[j,j,.02,.02],seg:1,uo:.47,ux:.61,tone:(x,p)=>p.k===0||p.k===1?.62:under(p)});
      const c=Math.cos(.09),s=Math.sin(.09);[[.11,.47,.3],[-.11,.81,.77]].forEach(([dy,uo,ux],i)=>bar(A,{x0:-4.6,x1:4.6,cy:.86+dy*c,cz:.36+dy*s,h:.22,d:.07,r:i?[j,.02,.02,j]:[.02,j,j,.02],seg:1,rot:.09,uo,ux,tone:(x,p)=>(i?(p.k===0||p.k===3):(p.k===1||p.k===2))?.6:1}));
    }else{
      bar(A,{x0:-4.6,x1:4.6,cy:.51,cz:-.02,h:.1,d:.62,r:.026,seg:1,uo:.1,ux:.13,tone:(x,p)=>under(p)});
      bar(A,{x0:-4.6,x1:4.6,cy:.86,cz:.36,h:.44,d:.07,r:.02,seg:1,rot:.09,uo:.47,ux:.3});
    }
    bar(B,{x0:-4.6,x1:4.6,cy:.58,cz:.4,h:.308,d:.07,r:.018,seg:1,uo:.2,ux:.4,tone:(x,p)=>p.ny<-.5?.75:.97});
    bar(B,{x0:-4.65,x1:4.65,cy:1.11,cz:.4,h:.07,d:.15,r:[.026,.022,.022,.026],seg:hi?3:1,cap:1,capTone:.7,uo:.6,ux:.2,tone:(x,p)=>p.ny<-.5?.8:p.ny>.3?HAND:1});   // hands rest here
    bar(B,{x0:-4.5,x1:4.5,cy:.95,cz:.53,h:.03,d:.17,r:.009,seg:1,cap:1,uo:.9,ux:.8,tone:(x,p)=>p.ny<-.5?.75:1});
    // end boards: grain runs up the board, as a joiner would cut it; the handled edge is a little paler, the foot darker
    const foot=y=>.74+.26*ss(.0,.34,y),pts=cleanPts(sh,hi?7:4),edge=(x,y)=>foot(y)*(1.03+.13*ss(.82,1.12,y)+.05*ss(-.1,-.42,x)),uv=(x,y,z)=>[y+.17,x+z*.9+.31],b=.02,k=Math.SQRT1_2;
    const rg=hi?[{o:0,z:-.045,nz:-1,k:(x,y)=>foot(y)},{o:b*k,z:-.025-b*k,nz:-k,k:edge},{o:b,z:-.025,nz:0,k:edge},{o:b,z:.025,nz:0,k:edge},{o:b*k,z:.025+b*k,nz:k,k:edge},{o:0,z:.045,nz:1,k:(x,y)=>foot(y)}]
      :[{o:0,z:-.045,nz:-1,k:(x,y)=>foot(y)},{o:b,z:-.025,nz:0,k:edge},{o:b,z:.025,nz:0,k:edge},{o:0,z:.045,nz:1,k:(x,y)=>foot(y)}];
    // chapel's rotation.y = +90deg: shape x -> -z, depth -> +x
    const plc=(X,m)=>{const f=(x,y,z,n)=>m>0?(n?[z,y,-x]:[X+z,y,-x+.05]):(n?[-z,y,x]:[X-z,y,x+.05]);return f;};
    [-L/2,L/2].forEach((X,i)=>sweep(A,pts,rg,plc(X,1),(x,y,z)=>{const t=uv(x,y,z);return [t[0]+i*.37,t[1]+i*.53];},[{ring:0,s:-1,k:(x,y)=>foot(y)},{ring:rg.length-1,s:1,k:(x,y)=>foot(y)}]));
    // blind lancet: same outer size and projection as before, now a moulded frame round a sunk field
    const pp=cleanPts(ps,hi?7:4),pr=[{o:.012,z:.04,nz:0,k:.6},{o:.012,z:.057,nz:0,k:.95},{o:0,z:.067,nz:1,k:1.08},{o:-.024,z:.067,nz:1,nzB:1,k:1.05},{o:-.04,z:.0485,nz:.35,inv:1,nzB:.5,k:.62}];
    if(hi)pr.push({o:-.06,z:.0475,nz:1,k:.95});
    [-L/2,L/2].forEach(X=>[-1,1].forEach(s=>sweep(B,pp,pr,plc(X,s),(x,y,z)=>[y+.5+s*.2,x+.5+z],[{ring:pr.length-1,s:1,k:hi?.95:.85}])));
    if(hi)[-L/2,L/2].forEach(X=>[-1,1].forEach(s=>{const P=(y,z,o)=>[X+s*o,y,z],quad=(y,z,h,w,o,k,nn)=>{const a=B.v(...P(y-h,z-w,o),s,0,0,y,z,k),b2=B.v(...P(y-h,z+w,o),s,0,0,y,z+w,k),c=B.v(...P(y+h,z+w,o),s,0,0,y+h,z+w,k),d=B.v(...P(y+h,z-w,o),s,0,0,y+h,z,k);s<0?B.q(a,b2,c,d):B.q(a,d,c,b2);};
      // wedged through-tenon of the seat, and the shadow line round it
      quad(.51,-.262,.041,.062,.0458,.4);
      {const t=softBox(.02,.066,.108,.005,true),m=new T.Matrix4().makeTranslation(X+s*.0415,.51,-.262);B.add(t,m,.78);quad(.51,-.262,.034,.0045,.0519,.3);}
      // oak pins through the end board into the two back boards
      [[.64,.4],[.9,.372]].forEach(([y,z])=>{const o=B.n(),n=8,R=.0125;for(let q=0;q<n;q++){const a=q/n*6.2832;B.v(...P(y+Math.sin(a)*R*1.35,z+Math.cos(a)*R*1.35,.0456),s,0,0,0,0,.3);}for(let q=0;q<n;q++){const a=q/n*6.2832;B.v(...P(y+Math.sin(a)*R,z+Math.cos(a)*R,.0485),s*.8,Math.sin(a)*.6,Math.cos(a)*.6,y+Math.sin(a)*R,z+Math.cos(a)*R,.85);}
        for(let q=0;q<n;q++){const a=o+q,b2=o+(q+1)%n,c=b2+n,d=a+n;s>0?B.q(a,d,c,b2):B.q(a,b2,c,d);}for(let q=1;q<n-1;q++)s>0?B.I.push(o+n,o+n+q+1,o+n+q):B.I.push(o+n,o+n+q,o+n+q+1);});}));
    return [A.geo(true),B.geo(true)];}
  const clone=(m,name)=>{const c=m.clone();c.onBeforeCompile=m.onBeforeCompile;if(Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey'))c.customProgramCacheKey=m.customProgramCacheKey;c.vertexColors=true;c.name=name;return c;};
  const mA=clone(seat.material,'p1:pewOak'),mB=clone(bk2.material,'p1:pewOakDark'),mK=clone(kneel.material,'p1:kneeler');
  // The chapel's oak texture has small ring-shaped knots that read as ripples on long rails. Average it along the grain:
  // long fibres survive, rings dissolve. The original texture is not touched.
  {const o=mA.map,im=o.image,w=im.width,h=im.height,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
    for(let i=0;i<24;i++){const x=Math.round((i-12)*3.5);g.globalAlpha=1/(i+1);g.drawImage(im,x,0);g.drawImage(im,x<0?x+w:x-w,0);}
    const t=new T.CanvasTexture(c);t.wrapS=o.wrapS;t.wrapT=o.wrapT;t.repeat.copy(o.repeat);t.offset.copy(o.offset);t.anisotropy=o.anisotropy;if(mB.map===o)mB.map=t;mA.map=t;}
  const K=new Buf();bar(K,{x0:-4.5,x1:4.5,cy:.15,cz:-.62,h:.1,d:.24,r:[.04,.012,.012,.04],seg:3,cap:1,tone:(x,p)=>p.ny>.5?1.06:p.ny<-.5?.7:.92});
  const HI=make(true),LO=make(false),root=new T.Group();root.name='p1-pews';const sph=new T.Sphere(new T.Vector3(0,.6,14.6),33);
  const inst=(g,m,cast)=>{const o=new T.InstancedMesh(g,m,30);g.boundingSphere=sph;o.castShadow=cast;o.receiveShadow=true;o.raycast=NO;o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(90).fill(1),3);root.add(o);return o;};
  const near2=[inst(HI[0],mA,true),inst(HI[1],mB,true)],far2=[inst(LO[0],mA,true),inst(LO[1],mB,true)],kn=inst(K.geo(true),mK,true);
  const dg=decal.geometry.clone();dg.applyMatrix4(decal.updateMatrix()||decal.matrix);const dm=decal.material.clone();dm.name='p1:pewAO';const dc=inst(dg,dm,false);dc.instanceColor=null;dc.renderOrder=1;dc.receiveShadow=false;
  const tint=G.map(()=>[1+(rn()-.5)*.1,1+(rn()-.5)*.03]),fr=new T.Frustum(),M=new T.Matrix4(),bx=new T.Box3();let last='';
  const all=[...near2,...far2,kn,dc];
  const put=(o,i,g,t)=>{M.makeTranslation(g.position.x,g.position.y,g.position.z);o.setMatrixAt(i,M);if(o.instanceColor)o.instanceColor.setXYZ(i,t[0],t[0]*t[1],t[0]*t[1]*t[1]);};
  return {root,apply(J){G.forEach(g=>g.children.forEach(c=>J.hide(c)));J.add(S,root);},
    frame(cam,VP,lod){fr.setFromProjectionMatrix(VP);let sig='';const R=lod*(ctx.tier==='low'?5:10);
      G.forEach(g=>{bx.min.set(g.position.x-4.7,0,g.position.z-1.5);bx.max.set(g.position.x+6.9,1.35,g.position.z+.8);const vis=g.visible&&fr.intersectsBox(bx);   // box includes the shadow the sun throws from a pew just out of frame
       const dx=Math.max(0,Math.abs(cam.x-g.position.x)-4.7),dz=cam.z-g.position.z;sig+=!vis?0:Math.hypot(dx,dz,Math.max(0,cam.y-1.2))<R?2:1;});
      if(sig===last)return;last=sig;let a=0,b=0,n=0;G.forEach((g,i)=>{const s=sig[i];if(s==='0')return;if(s==='2'){near2.forEach(o=>put(o,a,g,tint[i]));a++;}else{far2.forEach(o=>put(o,b,g,tint[i]));b++;}put(kn,n,g,tint[i]);put(dc,n,g,tint[i]);n++;});
      near2.forEach(o=>o.count=a);far2.forEach(o=>o.count=b);kn.count=dc.count=n;all.forEach(o=>{o.visible=o.count>0;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;});}};}

// ==================================================================================================== static merge with softened edges
const sig=m=>[m.type,m.color&&m.color.getHexString(),m.roughness,m.metalness,m.map&&m.map.uuid,m.bumpMap&&m.bumpMap.uuid,m.normalMap&&m.normalMap.uuid,m.roughnessMap&&m.roughnessMap.uuid,m.envMapIntensity,m.emissive&&m.emissive.getHexString(),m.emissiveIntensity,m.side,m.transparent,m.opacity,m.alphaTest,m.depthWrite,m.flatShading,m.vertexColors,m.fog,m.toneMapped,m.userData.ff?1:0,m.userData.apse?1:0,m.polygonOffset].join('|')+m.customProgramCacheKey();
function collect(root,ok){const L=[];(function w(o){if(!o.visible)return;if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.material&&!Array.isArray(o.material)&&o.material.visible&&o.material.isMeshStandardMaterial&&(!ok||ok(o)))L.push(o);if(!ok||ok(o)!==null)o.children.forEach(w);})(root);return L;}
// draws a group's still parts as one mesh per distinct material; optionally swaps sharp boxes for soft ones of the same size
function mergeStatic(root,list,parent,special){const by=new Map(),inv=new T.Matrix4(),M=new T.Matrix4(),cache=new Map();parent=parent||root;parent.updateWorldMatrix(true,false);inv.copy(parent.matrixWorld).invert();
  list.forEach(o=>{o.updateWorldMatrix(true,false);const k=sig(o.material)+'|'+o.castShadow+o.receiveShadow+o.renderOrder;let e=by.get(k);if(!e)by.set(k,e={b:new Buf(),m:o.material,c:o.castShadow,r:o.receiveShadow,ro:o.renderOrder});
    let g=cache.get(o.geometry.uuid);if(!g){g=special&&special(o)||soften(o.geometry)||o.geometry;cache.set(o.geometry.uuid,g);}e.b.add(g,M.multiplyMatrices(inv,o.matrixWorld));});
  const out=[];by.forEach(e=>{const m=mesh(e.b.geo(),e.m,e.c,e.r);m.renderOrder=e.ro;out.push(m);});
  return {out,apply(J){list.forEach(o=>J.hide(o));J.add(parent,...out);}};}

// ==================================================================================================== side-aisle window bays
function buildBays(ctx){const S=ctx.scene,G=S.children.filter(o=>o.isGroup&&near(Math.abs(o.position.x),17.98)&&near(o.position.y,4)&&o.children.length>12);
  if(G.length!==16){warn('bays: expected 16, found '+G.length);return null;}
  const src=G[0];src.updateMatrixWorld(true);const inv=src.matrixWorld.clone().invert(),M=new T.Matrix4(),L=[];src.traverse(o=>{if(o.isMesh)L.push(o);});
  const glass=L.filter(o=>o.material.isMeshBasicMaterial&&o.material.map&&o.material.map.image.height===1280);if(glass.length!==2)throw new Error('side lancets');
  const make=hi=>{const by=new Map();L.forEach(o=>{let g=o.geometry;const t=g.type,basic=o.material.isMeshBasicMaterial;
      if(!basic){const s=soften(g);if(s)g=s;else if(t==='ExtrudeGeometry')g=crease(reExtrude(g,hi?2:1,hi?14:9),50);
        else if(t==='TubeGeometry'&&!hi){const p=g.parameters;g=new T.TubeGeometry(p.path,72,p.radius,5,p.closed);}
        else if(t==='SphereGeometry'&&!hi)g=new T.SphereGeometry(g.parameters.radius,8,6);}
      let e=by.get(o.material);if(!e)by.set(o.material,e={b:new Buf(),c:o.castShadow,r:o.receiveShadow});e.b.add(g,M.multiplyMatrices(inv,o.matrixWorld));});
    return [...by].map(([m,e])=>({g:e.b.geo(),m,c:e.c,r:e.r}));};
  const HI=ctx.tier==='low'?null:make(true),LO=make(false);
  // leadwork: the cames follow the drawing of the lancet glass (same construction points as its canvas), standing 12 mm proud
  const env=L.find(o=>o.material.envMap),leadM=new T.MeshStandardMaterial({color:'#34363a',roughness:.48,metalness:.55,envMap:env?env.material.envMap:null,envMapIntensity:.9});leadM.name='p1:lead';
  const ironM=new T.MeshStandardMaterial({color:'#3d342b',roughness:.62,metalness:.35,envMap:leadM.envMap,envMapIntensity:.6});ironM.name='p1:ferramenta';
  const C=new Buf(),I=new Buf(),w=256,h=1280,cx=w/2;
  glass.forEach(gm=>{const bb=gm.geometry.boundingBox||(gm.geometry.computeBoundingBox(),gm.geometry.boundingBox),X=x=>bb.min.x+x/w*(bb.max.x-bb.min.x),Y=y=>bb.min.y+(1-y/h)*(bb.max.y-bb.min.y),z0=gm.position.z+.003;const ys=[];for(let y=h-96;y>-60;y-=172)ys.push(y);
    // half width of the pointed opening at a height, so nothing runs on over the stone of the arch
    const lw=bb.max.x-bb.min.x,mx=(bb.max.x+bb.min.x)/2,half=Yw=>{const a=bb.max.y-lw*.85,b=bb.max.y-lw*.12,c=bb.max.y;if(Yw<=a)return lw/2;if(Yw>=c)return 0;let lo=0,hi=1;for(let i=0;i<18;i++){const t=(lo+hi)/2,y=(1-t)*(1-t)*a+2*t*(1-t)*b+t*t*c;if(y<Yw)lo=t;else hi=t;}return lw/2*(1-lo*lo);};
    const inside=p=>Math.abs(X(p[0])-mx)<half(Y(p[1]))-.01;
    // the drawing paints each motif over the one below it: a came stops where the next motif up covers it
    const petal=q=>{let lo=0,hi=1;if(q<=-34||q>=46)return 0;for(let i=0;i<16;i++){const t=(lo+hi)/2,u=1-t;if(-34*u*u*u-102*u*u*t+102*u*t*t+46*t*t*t<q)lo=t;else hi=t;}const u=1-lo;return 102*u*u*lo+120*u*lo*lo;};
    let layer=0,skip=null;const keep=p=>{if(!inside(p)||skip&&skip(p))return false;const y=ys[layer+1];if(y===undefined)return true;const dx=Math.abs(p[0]-cx),dy=Math.abs(p[1]-y);return (layer+1)%2===0?dx/(w*.4)+dy/100>=1:dx>=petal(dy-40);};
    const came=(pts,hw,closed)=>{if(closed)pts=[...pts,pts[0]];let q=[];const runs=[q];
      for(let i=0;i<pts.length;i++){const m=i?6:1;let whole=i&&keep(pts[i-1])&&keep(pts[i]);if(whole){q.push(pts[i]);continue;}
        for(let k=1;k<=m;k++){const p=i?[pts[i-1][0]+(pts[i][0]-pts[i-1][0])*k/m,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*k/m]:pts[0];if(keep(p))q.push(p);else if(q.length)runs.push(q=[]);}}
      const full=closed&&runs.length===1&&q.length===pts.length;if(full)q.pop();runs.forEach(l=>{if(l.length>1)strip(l,hw,full);});};
    const strip=(pts,hw,closed)=>{const n=pts.length,P=pts.map(p=>[X(p[0]),Y(p[1])]),o=C.n();P.forEach((p,i)=>{const a=P[closed?(i+n-1)%n:Math.max(0,i-1)],b=P[closed?(i+1)%n:Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
        C.v(p[0]+nx*hw,p[1]+ny*hw,z0,nx*.85,ny*.85,.5,0,i*.1,1);C.v(p[0],p[1],z0+.012,0,0,1,.5,i*.1,1);C.v(p[0]-nx*hw,p[1]-ny*hw,z0,-nx*.85,-ny*.85,.5,1,i*.1,1);});
      for(let i=0;i<(closed?n:n-1);i++){const a=o+i*3,b=o+((i+1)%n)*3;C.q(a,a+1,b+1,b);C.q(a+1,a+2,b+2,b+1);}};
    const bez=(a,b,c,d,n)=>{const r=[];for(let i=0;i<=n;i++){const t=i/n,u=1-t;r.push([u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]]);}return r;};
    ys.forEach((y,k)=>{if(y<-10)return;layer=k;
      if(k%2===0){const rx=w*.4,ry=100;came([[cx,y-ry],[cx+rx,y],[cx,y+ry],[cx-rx,y]],.015,true);came([[cx,y-ry],[cx,y+ry]],.011);came([[cx-rx,y],[cx+rx,y]],.011);came([[cx-rx/2,y-ry/2],[cx+rx/2,y+ry/2]],.011);came([[cx+rx/2,y-ry/2],[cx-rx/2,y+ry/2]],.011);}
      else{const inPetal=(p,j)=>{const c=Math.cos(j*Math.PI/2),s=Math.sin(j*Math.PI/2),X=p[0]-cx,Yp=p[1]-y;return Math.abs(Yp*c-X*s)<petal(X*c+Yp*s-40);};
        for(let i=0;i<4;i++){skip=p=>[1,2,3].some(k=>inPetal(p,(i+k)%4));const a=i*Math.PI/2,c=Math.cos(a),s=Math.sin(a),R=(px,py)=>[cx+c*40+px*c-py*s,y+s*40+px*s+py*c];came([...bez(R(-34,0),R(-34,-34),R(34,-40),R(46,0),9),...bez(R(46,0),R(34,40),R(-34,34),R(-34,0),9).slice(1)].filter(p=>Math.hypot(p[0]-cx,p[1]-y)>13),.014);}skip=null;
        came([0,1,2,3,4,5,6,7].map(i=>[cx+Math.cos(i*Math.PI/4)*13,y+Math.sin(i*Math.PI/4)*13]),.012,true);}});
    for(let k=0;k<ys.length-1;k++){const ym=(ys[k]+ys[k+1])/2;                                               // the curling green stems keep their painted lead only
      // iron saddle bar at each junction between two motifs, tied to the lead and ending inside the ruby border even when seen at a slant
      const y=Y(ym),hw=half(y)-.08;if(hw<.25)continue;const x0=mx-hw,x1=mx+hw,hh=.0105,z=z0+.022;
      const o=I.n();[[hh,z-.016],[hh,z],[-hh,z],[-hh,z-.016]].forEach(([dy,zz],i)=>{const ny=dy>0?.8:-.8,nz=i===1||i===2?.6:.2;I.v(x0,y+dy,zz,0,ny,nz,0,0,1);I.v(x1,y+dy,zz,0,ny,nz,1,0,1);});for(let i=0;i<3;i++)I.q(o+i*2,o+i*2+2,o+i*2+3,o+i*2+1);
      [.28,.72].forEach(t=>{const x=x0+(x1-x0)*t,a=I.n();[[-.008,-.03],[.008,-.03],[.008,.03],[-.008,.03]].forEach(([dx,dy])=>I.v(x+dx,y+dy,z+.003,0,0,1,0,0,1));I.q(a,a+1,a+2,a+3);});}
  });
  // the glass and the iron bars are the same in both detail levels
  const isG=p=>p.m.isMeshBasicMaterial,cg=C.geo(),ig=I.geo(),items=G.map(g=>{const mk=(l,x)=>{const r=new T.Group();l.forEach(p=>r.add(mesh(p.g,p.m,p.c,p.r)));(x||[]).forEach(m=>r.add(m));return r;};
      const both=mk(LO.filter(isG),[mesh(ig,ironM,false)]),lo=mk(LO.filter(p=>!isG(p))),hi=HI?mk(HI.filter(p=>!isG(p)),[mesh(cg,leadM,false)]):null;if(hi)hi.visible=false;return {g,both,lo,hi};});
  return {apply(J){items.forEach(i=>{i.g.children.forEach(c=>J.hide(c));J.add(i.g,i.both,i.lo);if(i.hi)J.add(i.g,i.hi);});},
    frame(cam,VP,lod){items.forEach(i=>{if(!i.hi)return;const n=Math.hypot(cam.x-i.g.position.x,cam.z-i.g.position.z,Math.max(0,cam.y-19))<15*lod;i.hi.visible=n;i.lo.visible=!n;});}};}

// ==================================================================================================== clustered shafts
function buildShafts(ctx){const S=ctx.scene,G=S.children.filter(o=>o.isGroup&&near(Math.abs(o.position.x),17.68)&&o.children.length===71);
  if(G.length!==16){warn('shafts: expected 16, found '+G.length);return null;}
  const src=G[0],L=src.children,cyl=L.filter(o=>o.geometry.type==='CylinderGeometry'&&o.geometry.parameters.height>20),shaftM=cyl[0].material,H=cyl[0].geometry.parameters.height;if(cyl.length!==3)throw new Error('shafts');
  // drum joints every second course of the wall, drawn once in a narrow strip: four drums, slightly different stone
  const N=512,drum=N/4,tone=[1,.955,.985,.94],cv=document.createElement('canvas');cv.width=16;cv.height=N;const c=cv.getContext('2d');
  for(let i=0;i<4;i++){const g=Math.round(255*tone[i]);c.fillStyle='rgb('+g+','+(g-1)+','+(g-4)+')';c.fillRect(0,i*drum,16,drum);}for(let i=0;i<4;i++){c.fillStyle='#a98d62';c.fillRect(0,i*drum,16,1.5);c.fillRect(0,(i+1)*drum-1.5,16,1.5);}
  const jt=new T.CanvasTexture(cv);jt.wrapS=jt.wrapT=T.RepeatWrapping;jt.anisotropy=8;const rep=H/(WALL_H/7.5*1);jt.repeat.set(1,rep);
  const jn=normalTex(16,N,(x,y)=>{const f=y%drum,e=Math.min(f,drum-f)-1;return e<=0?0:ss(0,4,e);},1.4);jn.repeat.set(1,rep);
  const jm=shaftM.clone();jm.name='p1:shaftDrums';jm.map=jt;jm.normalMap=jn;jm.normalScale=new T.Vector2(.8,.8);
  const make=hi=>{const by=[0,1,2,3,4].map(()=>new Buf()),cache=new Map();L.forEach(o=>{o.updateMatrix();const t=o.geometry.type,p=o.geometry.parameters;const fine=hi&&o.position.y<20,ck=o.geometry.uuid+fine;let g=cache.get(ck);   // the upper capitals are 24 m and more from any eye
      if(!g){g=soften(o.geometry);if(!g){if(t==='SphereGeometry'){g=new T.SphereGeometry(.17,fine?8:6,fine?6:4);g.scale(.38,1,.7);}else if(t==='TorusGeometry'&&p.radius<.1)g=new T.TorusGeometry(p.radius,p.tube,fine?5:3,fine?10:6);else g=o.geometry;}
        if(t==='BoxGeometry')g=softBox(p.width,p.height,p.depth,.035,false);cache.set(ck,g);}
      by[cyl.includes(o)?0:(o.material===shaftM?1:2)+(o.position.y>20?2:0)].add(g,o.matrix);});return by.map(b=>b.geo());};
  const capM=L.find(o=>o.material!==shaftM).material,HI=ctx.tier==='low'?null:make(true),LO=make(false);
  const items=G.map(g=>{const turn=g.position.x>0?Math.PI:0,mk=A=>{const r=new T.Group();r.rotation.y=turn;[1,2,3,4].forEach(i=>r.add(mesh(A[i],i%2?shaftM:capM,false,false)));return r;};
    const sh=mesh(LO[0],jm,true,false);sh.rotation.y=turn;const lo=mk(LO),hi=HI?mk(HI):null;if(hi)hi.visible=false;return {g,sh,lo,hi};});
  return {apply(J){items.forEach(i=>{i.g.children.forEach(c=>J.hide(c));J.add(i.g,i.sh,i.lo);if(i.hi)J.add(i.g,i.hi);});},
    frame(cam,VP,lod){items.forEach(i=>{if(!i.hi)return;const n=Math.hypot(cam.x-i.g.position.x,cam.z-i.g.position.z,Math.max(0,14-cam.y))<14*lod;i.hi.visible=n;i.lo.visible=!n;});}};}

// ==================================================================================================== stone: wall coursing, panelling, sanctuary joints, floor
function buildStone(ctx){const S=ctx.scene,walls=S.children.filter(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'&&near(o.geometry.parameters.width,NAVE_L)&&near(o.geometry.parameters.height,WALL_H));if(walls.length!==2)throw new Error('nave walls '+walls.length);
  const wm=walls[0].material,ends=S.children.filter(o=>o.isMesh&&o.geometry.type==='ShapeGeometry'&&o.material===wm),apse=S.children.find(o=>o.isMesh&&o.geometry.type==='CylinderGeometry'&&near(o.geometry.parameters.height,WALL_H)&&o.geometry.parameters.openEnded);
  if(!apse)throw new Error('apse wall');
  // relief in step with the drawn mortar: 128x64 px blocks with a 2 px joint each side (nave), 64x24 px with 1.5 px (apse)
  const wn=normalTex(512,512,ashlar(512,512,128,64,1.6,7,1.5),1.5);wn.repeat.copy(wm.map.repeat);
  const an=normalTex(512,512,ashlar(512,512,64,24,1.1,4,.8),1.1);an.repeat.copy(apse.material.map.repeat);
  // the end walls measured their drawing in metres, which shrank the blocks to 6 cm noise; give them the nave's own courses
  const eg=ends.map(o=>{const g=o.geometry.clone(),p=g.attributes.position,u=g.attributes.uv.clone();for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/NAVE_L+.5,p.getY(i)/WALL_H);g.setAttribute('uv',u);return g;});
  // wainscot: one plain slab before; now capping, skirting and stiles at 1.1 m, 14 mm proud
  const wains=S.children.filter(o=>o.isMesh&&o.geometry.type==='BoxGeometry'&&near(o.geometry.parameters.width,.14)&&near(o.geometry.parameters.height,1.3)),W=wains.map(o=>{const s=o.position.x<0?1:-1,B=new Buf(),M=new T.Matrix4();B.add(softBox(.14,1.3,NAVE_L,.01,true),M.identity());
      const X=s*(.07+.007);B.add(softBox(.05,.07,NAVE_L,.014,true),M.makeTranslation(X,.615,0));B.add(softBox(.03,.16,NAVE_L,.01,true),M.makeTranslation(X,-.57,0));B.add(softBox(.02,.07,NAVE_L,.006,true),M.makeTranslation(X,.5,0));
      const n=60,st=(()=>{const q=new Buf(),x=s*.01,o=q.n();[[-x,-.055,.2],[x,-.046,.8],[x,.046,.8],[-x,.055,.2]].forEach(([X2,z,k],i)=>[-.5,.5].forEach(y=>q.v(X2,y,z,s*k,0,(i<2?-1:1)*Math.sqrt(1-k*k),y,z,1)));for(let i=0;i<3;i++){const a=o+i*2;s>0?q.q(a,a+1,a+3,a+2):q.q(a,a+2,a+3,a+1);}return q.geo();})();for(let i=0;i<=n;i++)B.add(st,M.makeTranslation(X,0,-NAVE_L/2+.06+i*(NAVE_L-.12)/n));return B.geo();});
  // sanctuary steps: open joints across tread, nosing and riser; slab joints on the platform
  const J=new Buf(),line=(P,N,hw)=>{const o=J.n(),d=new T.Vector3();P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],t=d.subVectors(b,a).normalize().clone().cross(N[i]).normalize().multiplyScalar(hw);J.v(p.x+t.x,p.y+t.y,p.z+t.z,N[i].x,N[i].y,N[i].z,0,0,1);J.v(p.x-t.x,p.y-t.y,p.z-t.z,N[i].x,N[i].y,N[i].z,1,0,1);});for(let i=0;i<P.length-1;i++){const a=o+i*2;J.q(a,a+1,a+3,a+2);}};
  const V=(r,y,a)=>new T.Vector3(Math.sin(a)*r,y,Z_FRONT+Math.cos(a)*r),e=.0015;
  [[12.9,.25,11.5],[11.5,.5,10.1],[10.1,.75,8.6]].forEach(([r,top,inr],si)=>{const n=Math.round(Math.PI*r/1.55);for(let k=0;k<n;k++){const a=-Math.PI/2+(k+.5+(si%2?.5:0))/n*Math.PI;if(Math.abs(a)>1.52)continue;const P=[],N=[],add=(rr,y,nr,ny)=>{P.push(V(rr,y,a));N.push(new T.Vector3(Math.sin(a)*nr,ny,Math.cos(a)*nr));};
      add(inr+(si<2?.06:0),top+e,0,1);add(r-.14,top+e,0,1);for(let q=0;q<=4;q++){const t=Math.PI/2-q/4*Math.PI*.75;add(r+Math.cos(t)*(.06+e),top-.05+Math.sin(t)*(.06+e),Math.cos(t),Math.sin(t));}add(r+e,top-.11,1,0);add(r+e,top-.25,1,0);line(P,N,.0045);}});
  {const R=8.6,UP=new T.Vector3(0,1,0),seg=(x0,z0,x1,z1)=>line([new T.Vector3(x0,.75+e,Z_FRONT+z0),new T.Vector3(x1,.75+e,Z_FRONT+z1)],[UP,UP],.004);
    for(let i=0;i<48;i++){const a=-1.5+i/48*3,b=-1.5+(i+1)/48*3;seg(Math.sin(a)*R,Math.cos(a)*R,Math.sin(b)*R,Math.cos(b)*R);}
    const z0=.9,zn=7;for(let k=0;k<=5;k++){const z=z0+k*1.5,w=Math.sqrt(R*R-z*z);if(z<R)seg(-w,z,w,z);for(let x=-7.5+(k%2?.75:0);x<=7.5;x+=1.5){const z1=Math.min(z+1.5,Math.sqrt(Math.max(0,R*R-x*x)));if(z1>z+.1)seg(x,z,x,z1);}}}
  const jm=new T.MeshStandardMaterial({color:'#6d5538',roughness:.95,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:T.DoubleSide});jm.name='p1:stoneJoint';
  // joints narrower than a pixel break into dashes: fade them out by slant / distance
  jm.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{float d=length(vViewPosition);diffuseColor.a*=smoothstep(0.006,0.022,abs(dot(normalize(vNormal),vViewPosition/d))/d);}');};
  jm.customProgramCacheKey=()=>'p1joint';
  const jo=mesh(J.geo(),jm,false);jo.renderOrder=1;
  // steps, nosings and inlay lines drawn together
  const steps=S.children.filter(o=>o.isMesh&&near(o.position.z,Z_FRONT)&&near(o.position.x,0)&&o.position.y<.8&&(o.geometry.type==='CylinderGeometry'&&!o.geometry.parameters.openEnded||o.geometry.type==='TorusGeometry'&&near(o.geometry.parameters.arc,Math.PI*2)));
  const sm=steps.length===9?mergeStatic(S,steps):(warn('steps '+steps.length),null);
  // floor: the same plane cut into a light grid, with a worn paler line where people walk and a little dust under the pews and along the walls
  const floor=S.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'&&near(o.geometry.parameters.width,36)&&o.geometry.parameters.height>70);let fg=null;
  if(floor){const p=floor.geometry.parameters;fg=new T.PlaneGeometry(p.width,p.height,24,Math.round(p.height/2.4));const P=fg.attributes.position,C=new Float32Array(P.count*3);
    for(let i=0;i<P.count;i++){const x=P.getX(i),z=floor.position.z-P.getY(i),ax=Math.abs(x),pew=ss(.9,1.9,ax)*(1-ss(9.6,10.8,ax))*ss(-7,-5,z)*(1-ss(35,36.5,z))*(1-(1-ss(.6,1.6,Math.abs(z-18.6)))),wall=ss(15.5,18,ax),walk=(1-ss(.3,1.3,ax))*ss(-9,-6,z)+.7*(1-ss(.6,1.5,Math.abs(z-18.6)))*(1-ss(10,12,ax))+.5*ss(42,44,z)*(1-ss(1.5,3.5,ax));
      const k=1-.1*pew-.13*wall+.07*Math.min(1,walk)+(rn()-.5)*.025;C[i*3]=k;C[i*3+1]=k*(1+.012*walk);C[i*3+2]=k*(1+.03*walk);}
    fg.setAttribute('color',new T.BufferAttribute(C,3));}
  return {apply(J){J.mat(wm,{normalMap:wn,normalScale:new T.Vector2(.85,.85)});J.mat(apse.material,{normalMap:an,normalScale:new T.Vector2(.45,.45)});
    ends.forEach((o,i)=>J.set(o,'geometry',eg[i]));wains.forEach((o,i)=>J.set(o,'geometry',W[i]));J.add(S,jo);if(sm)sm.apply(J);if(fg){J.set(floor,'geometry',fg);J.mat(floor.material,{vertexColors:true});}}};}

// ==================================================================================================== altar, furniture, door
function buildFurniture(ctx){const S=ctx.scene,jobs=[],at=(x,y,z)=>S.children.find(o=>o.isGroup&&near(o.position.x,x,.02)&&near(o.position.y,y,.02)&&near(o.position.z,z,.02));
  const altar=at(0,.75,-15);if(!altar)throw new Error('altar');
  const roots=[altar,at(0,.75,-28.5),at(-4,.75,-27),at(-3,.75,-27),at(-2.7,.75,-13.1),at(-3.7,.75,-15),at(10.6,0,44.95),at(-17.1,0,3)].concat([[-7.8,.5,-11.9],[7.8,.5,-11.9],[-9.3,.75,-18.5],[9.3,.75,-18.5]].map(a=>at(...a)),[[-1,-5],[1,-5],[1,11],[-1,19],[1,27],[-1,35]].map(([s,z])=>at(s*17.1,0,z)),[-6,-10.5,6,10.5].map(x=>at(x,0,18.4)));
  const miss=roots.filter(r=>!r).length;if(miss)warn('furniture: '+miss+' groups not found');
  // the altar slab is square at its two ends in the original; the side cloths hang 13 mm inside that edge, so its end arris must stay under 10 mm
  const slab=o=>{if(o.geometry.type!=='ExtrudeGeometry')return null;o.geometry.computeBoundingBox();const s=o.geometry.boundingBox.getSize(new T.Vector3());return near(s.x,4,.005)&&near(s.y,.12,.005)&&near(s.z,1.45,.005)?softBox(4,.12,1.45,.016,true,.008):null;};
  roots.filter(Boolean).forEach(r=>{const l=collect(r);if(l.length>1)jobs.push(mergeStatic(r,l,r,r===altar?slab:null));});
  const door=S.userData.doorG;if(door){const l=collect(door);if(l.length>20)jobs.push(mergeStatic(door,l));}
  // wax: a softened rim and a few runs down each candle of the altar and the standing candlesticks
  const wax=new T.MeshStandardMaterial({color:'#f6ecd6',roughness:.5});wax.name='p1:wax';const extra=[];
  [altar,at(-7.8,.5,-11.9),at(7.8,.5,-11.9)].filter(Boolean).forEach(r=>{const B=new Buf(),M=new T.Matrix4();let ref=null;r.children.forEach(o=>{if(!o.isMesh||o.geometry.type!=='CylinderGeometry'||o.material.metalness>.1)return;const p=o.geometry.parameters;if(p.radiusTop>.07||p.height<.38||p.height>.72||o.position.y<1.7)return;ref=ref||o.material;
      const R=p.radiusTop,top=o.position.y+p.height/2,x=o.position.x,z=o.position.z;B.add(new T.TorusGeometry(R*.93,R*.17,4,9).rotateX(Math.PI/2),M.makeTranslation(x,top-R*.05,z));
      const n=3+(rn()*2|0),a0=rn()*6.28;for(let i=0;i<n;i++){const a=a0+i*6.283/n+(rn()-.5)*.8,len=p.height*(.14+rn()*.4),w=R*(.16+rn()*.1),g=new T.CylinderGeometry(w*.55,w,len,4,1,true);B.add(g,M.makeTranslation(x+Math.cos(a)*R*.98,top-len/2,z+Math.sin(a)*R*.98));}});
    if(B.n()){if(ref){wax.envMap=ref.envMap;wax.envMapIntensity=ref.envMapIntensity;}extra.push([r,mesh(B.geo(),wax,false,false)]);}});
  return {apply(J){jobs.forEach(j=>j.apply(J));extra.forEach(([r,m])=>J.add(r,m));}};}

// ==================================================================================================== garden
function buildGarden(ctx){const S=ctx.scene,g=S.children.find(o=>o.isGroup&&near(o.position.z,300)&&o.userData.sts);if(!g)throw new Error('garden');
  const vis=g.visible;g.visible=true;const door=g.children.find(o=>o.isGroup&&o.children.length>60),types=/^(Box|Cylinder|Cone|Torus|Sphere)Geometry$/,kerbs=[],cols=[];
  const jobs=[];try{
  // moss and trodden earth at the foot of the stones
  g.children.forEach(o=>{if(!o.isMesh||o.geometry.type!=='BoxGeometry')return;const p=o.geometry.parameters;if(near(p.width,.14)&&near(p.height,.09))kerbs.push(o);if(near(p.width,.45)&&near(p.height,.57))cols.push(o);});
  const list=collect(g,o=>o===door?null:!o.isMesh||o.userData.p1?undefined:types.test(o.geometry.type)&&!o.material.transparent&&!kerbs.includes(o)&&!o.geometry.attributes.color);
  const still=list.filter(o=>o.isMesh);jobs.push(mergeStatic(g,still,g));
  if(door){const l=collect(door);if(l.length>20)jobs.push(mergeStatic(door,l));}
  }finally{g.visible=vis;}
  const extra=[];
  // kerb: one 29 m bar a side before; now separate stones about 0.9 m long, each a hair out of line
  if(kerbs.length===2){const B=new Buf(),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler();kerbs.forEach(k=>{let z=-14.5;while(z<14.45){const l=Math.min(14.5-z,.75+rn()*.4),s=softBox(.14,.09,l-.012,.013,true);M.compose(new T.Vector3(k.position.x+(rn()-.5)*.006,k.position.y+(rn()-.7)*.008,k.position.z+z+l/2),Q.setFromEuler(E.set(0,(rn()-.5)*.006,(rn()-.5)*.03)),new T.Vector3(1,1,1));B.add(s,M);z+=l;}});extra.push(mesh(B.geo(),kerbs[0].material,true));}else warn('kerbs '+kerbs.length);
  // the clipped low hedges beside the path showed bare box faces: clothe the top and path side with the garden's own leaf spray
  const lf=g.children.find(o=>o.isInstancedMesh&&o.geometry.index&&o.geometry.index.count===36);
  if(lf&&cols.length===6){const dens=ctx.tier==='low'?40:72,L=[],M=new T.Matrix4(),Q=new T.Quaternion(),Q2=new T.Quaternion(),UP=new T.Vector3(0,1,0),n=new T.Vector3(),C=new T.Color(),pal=['#6fa348','#82b152','#64963f','#90b85c','#5a8a3d','#7aa560'];
    cols.forEach(o=>{const d=o.geometry.parameters.depth,s=o.position.x<0?1:-1,add=(x,y,z,nx,ny,nz,sh)=>L.push([o.position.x+x,o.position.y+y,o.position.z+z,nx,ny,nz,sh]);
      const a=Math.round(d*.48*dens),b=Math.round(d*.56*dens),e=Math.round(.5*.56*dens);
      for(let i=0;i<a;i++){const x=(rn()-.5)*.48;add(x,.285+rn()*.02,(rn()-.5)*d,x*1.4,1,(rn()-.5)*.4,1);}
      for(let i=0;i<b;i++){const y=(rn()-.5)*.56;add(s*(.225+rn()*.02),y,(rn()-.5)*d,s,.45,(rn()-.5)*.7,.62+.38*(y+.28)/.56);}
      [-1,1].forEach(q=>{for(let i=0;i<e;i++){const y=(rn()-.5)*.56;add((rn()-.5)*.46,y,q*(d/2+.005),(rn()-.5)*.6,.45,q,.62+.38*(y+.28)/.56);}});});
    const I=new T.InstancedMesh(lf.geometry.clone(),lf.material,L.length);I.raycast=NO;I.receiveShadow=true;
    L.forEach((p,i)=>{n.set(p[3],p[4],p[5]).normalize();Q.setFromUnitVectors(UP,n).multiply(Q2.setFromAxisAngle(UP,rn()*6.283));const s=.16+rn()*.12;M.compose(new T.Vector3(p[0],p[1],p[2]),Q,new T.Vector3(s,s,s));I.setMatrixAt(i,M);I.setColorAt(i,C.set(pal[rn()*6|0]).multiplyScalar(p[6]*(.82+rn()*.22)));});
    I.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.3,11),14);extra.push(I);}else warn('hedges '+cols.length);
  return {apply(J){jobs.forEach(j=>j.apply(J));if(kerbs.length===2)kerbs.forEach(k=>J.hide(k));J.add(g,...extra);}};}

// ====================================================================================================
const parts=[],built=[];let lod=1;const P0=new T.Vector3(),VP=new T.Matrix4(),IV=new T.Matrix4();
const look=ctx=>{const c=ctx.camera;c.updateMatrix();P0.copy(c.position);IV.copy(c.matrix).invert();VP.multiplyMatrices(c.projectionMatrix,IV);};
window.__realism.register('p1',{cost:1,
  init(ctx){ctx.scene.updateMatrixWorld(true);
    // each feature stands alone: if one does not recognise the scene it is left exactly as it was
    [buildPews,buildBays,buildShafts,buildStone,buildFurniture,buildGarden].forEach(f=>{const t=performance.now();try{const r=f(ctx);if(r)built.push([f.name,r]);}catch(e){warn(f.name+' skipped: '+e.message,e);}
      (this.times=this.times||{})[f.name]=Math.round(performance.now()-t);});
    // going live is all or nothing per feature: on any error its journal is unwound and the original shows again
    look(ctx);built.forEach(([name,r])=>{const J=new Journal();try{r.apply(J);if(r.frame)r.frame(P0,VP,lod);parts.push({name,r,J});}catch(e){J.undo();warn(name+' rolled back: '+e.message,e);}});},
  frame(ctx){look(ctx);for(let i=parts.length-1;i>=0;i--){const p=parts[i];if(p.r.frame)try{p.r.frame(P0,VP,lod);}catch(e){parts.splice(i,1);p.J.undo();warn(p.name+' rolled back: '+e.message,e);}}},
  degrade(){lod=.4;}
});
})();
