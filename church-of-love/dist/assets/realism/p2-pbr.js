/* Church of Love, realism pass 2: PBR materials.
   Everything is generated at load (no downloaded assets, so nothing to license). Two tools:
   - mapped surfaces (oak, boards, marble, paving) get a normal/roughness map read off their own painted texture, so the
     relief follows the grain and joints that are already drawn;
   - plain surfaces (stone, brass, wax, linen, painted timber) get one box-projected detail texture in object space:
     RG slope, B roughness, A tone. One extra texture read per pixel, and mipmaps fade it out with distance.
   Only material properties change. Originals are recorded and can be restored. */
(function(){
'use strict';
const T=window.THREE;if(!T||!window.__realism)return;
let sd=4021;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;       // own stream, never the chapel's
let off=false;const undo=[],own=[],set=(o,k,v)=>{const had=Object.prototype.hasOwnProperty.call(o,k),old=o[k];undo.push(()=>{if(had)o[k]=old;else delete o[k];});o[k]=v;};
const wrap=(t,a)=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=a||4;t.needsUpdate=true;return t;};

// ---- tileable noise and detail textures ----
function noise(n,cx,cy){const L=new Float32Array(cx*cy);for(let i=0;i<L.length;i++)L[i]=rn();const o=new Float32Array(n*n),s=t=>t*t*(3-2*t);
  for(let y=0;y<n;y++){const v=y/n*cy,j=v|0,fy=s(v-j),j1=(j+1)%cy;for(let x=0;x<n;x++){const u=x/n*cx,i=u|0,fx=s(u-i),i1=(i+1)%cx;
    const a=L[j*cx+i],b=L[j*cx+i1],c=L[j1*cx+i],d=L[j1*cx+i1];o[y*n+x]=a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy;}}return o;}
function detail(n,fn){const H=new Float32Array(n*n),R=new Float32Array(n*n),A=new Float32Array(n*n);fn(H,R,A,n);
  const avg=F=>{let s=0;for(let i=0;i<F.length;i++)s+=F[i];s/=F.length;for(let i=0;i<F.length;i++)F[i]-=s;};avg(R);avg(A);               // centred: the mean look never shifts
  const d=new Uint8Array(n*n*4),b=v=>Math.max(0,Math.min(255,Math.round(127.5+127.5*v)));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,dx=H[y*n+(x+1)%n]-H[y*n+(x+n-1)%n],dy=H[((y+1)%n)*n+x]-H[((y+n-1)%n)*n+x];d[i*4]=b(dx);d[i*4+1]=b(dy);d[i*4+2]=b(R[i]);d[i*4+3]=b(A[i]);}
  return wrap(new T.DataTexture(d,n,n,T.RGBAFormat));}
const makers={
  stone:()=>detail(256,(H,R,A,n)=>{const a=noise(n,7,7),b=noise(n,23,23),c=noise(n,80,80),p=noise(n,110,110);
    for(let i=0;i<H.length;i++){const pit=Math.max(0,p[i]-.8)*3;H[i]=b[i]*.18+c[i]*.5-pit*.8;R[i]=(b[i]-.5)*.6+pit*.5;A[i]=(a[i]-.5)*.9+(b[i]-.5)*.5+(c[i]-.5)*.3-pit*.5;}}),
  wood:()=>detail(256,(H,R,A,n)=>{const a=noise(n,60,3),b=noise(n,120,5),c=noise(n,9,2);                                                     // fibres run along v (up)
    for(let i=0;i<H.length;i++){H[i]=a[i]*.5+b[i]*.5;R[i]=(a[i]-.5)*.7-(c[i]-.5)*.5;A[i]=(a[i]-.5)*.7+(b[i]-.5)*.4+(c[i]-.5)*.7;}}),
  linen:()=>detail(128,(H,R,A,n)=>{const a=noise(n,32,4),b=noise(n,4,32),q=32;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,u=x/n*q,v=y/n*q,over=((u|0)+(v|0))%2;
      const w=Math.sin((u%1)*Math.PI),z=Math.sin((v%1)*Math.PI);H[i]=.5*(over?w:z)+.15*(a[i]+b[i]);R[i]=0;A[i]=(a[i]+b[i]-1)*.5+(over?w:z)*.3;}}),
  brass:()=>detail(128,(H,R,A,n)=>{const a=noise(n,5,5),b=noise(n,14,14),c=noise(n,6,60);
    for(let i=0;i<H.length;i++){H[i]=a[i]*.35+b[i]*.12+c[i]*.06;R[i]=(a[i]-.5)*1.1+(b[i]-.5)*.6+(c[i]-.5)*.3;A[i]=(a[i]-.5)*.7+(b[i]-.5)*.4;}}),
  wax:()=>detail(128,(H,R,A,n)=>{const a=noise(n,6,3),b=noise(n,20,8);for(let i=0;i<H.length;i++){H[i]=a[i]*.5+b[i]*.15;R[i]=(a[i]-.5)*.6;A[i]=(a[i]-.5)*.5;}})
};
const tex={},get=k=>tex[k]||(tex[k]=makers[k]());

function addDetail(m,kind,tile,nrm,rough,tone){
  const prev=m.onBeforeCompile,pk=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey')?m.customProgramCacheKey:null;
  const U={pbT:{value:get(kind)},pbK:{value:new T.Vector4(1/tile,nrm,rough,tone)}};
  set(m,'onBeforeCompile',(sh,r)=>{if(prev)prev.call(m,sh,r);if(off)return;Object.assign(sh.uniforms,U);
    sh.vertexShader='varying vec3 vPbP;varying vec3 vPbN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPbP=position;vPbN=normal;');
    sh.fragmentShader='uniform sampler2D pbT;uniform vec4 pbK;uniform mat3 normalMatrix;varying vec3 vPbP;varying vec3 vPbN;\n'+sh.fragmentShader.replace('#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n{vec3 a=abs(vPbN);vec3 q=vPbP*pbK.x;bool ax=a.x>a.y&&a.x>a.z,ay=!ax&&a.y>a.z;vec2 uv=ax?q.zy:(ay?q.xz:q.xy);vec4 s=(texture2D(pbT,uv)-.498)*2.0;'+
      '\n vec3 d=ax?vec3(0.0,s.y,s.x):(ay?vec3(s.x,0.0,s.y):vec3(s.xy,0.0));normal=normalize(normal-normalMatrix*d*pbK.y*(gl_FrontFacing?1.0:-1.0));'+
      '\n roughnessFactor=clamp(roughnessFactor+s.z*pbK.z,0.08,1.0);diffuseColor.rgb*=1.0+s.w*pbK.w;}');});
  set(m,'customProgramCacheKey',()=>(pk?pk.call(m):'')+(off?'':'|pbr'));
}
// ---- relief read off a painted canvas ----
const derived=new Map();
function fromMap(m,o){const im=m.map&&m.map.image;if(!im||!im.getContext)return false;
  const key=im.width+'x'+im.height+(o.rough?1:0)+m.map.uuid;let e=derived.get(key);
  if(!e){const w=Math.min(o.max||512,im.width),h=Math.min(o.max*2||1024,im.height),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(im,0,0,w,h);
    const s=g.getImageData(0,0,w,h).data,L=new Float32Array(w*h),N=new Uint8Array(w*h*4),R=new Uint8Array(w*h*4);let avg=0;
    for(let i=0;i<L.length;i++){L[i]=(s[i*4]*.3+s[i*4+1]*.59+s[i*4+2]*.11)/255;avg+=L[i];}avg/=L.length;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,dx=L[y*w+(x+1)%w]-L[y*w+(x+w-1)%w],dy=L[((y+1)%h)*w+x]-L[((y+h-1)%h)*w+x];let nx=-dx*4,ny=dy*4;const l=Math.hypot(nx,ny,1);
      N[i*4]=127.5+127.5*nx/l;N[i*4+1]=127.5+127.5*ny/l;N[i*4+2]=127.5+127.5/l;N[i*4+3]=255;
      const r=Math.max(0,Math.min(1,o.base-(L[i]-avg)*o.rough));R[i*4]=R[i*4+1]=R[i*4+2]=Math.round(255*r);R[i*4+3]=255;}
    const mk=d=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.buffer),w,h),0,0);return c;};
    e={n:mk(N),r:mk(R)};derived.set(key,e);}
  const like=c=>{const t=wrap(new T.CanvasTexture(c),m.map.anisotropy);t.wrapS=m.map.wrapS;t.wrapT=m.map.wrapT;t.repeat.copy(m.map.repeat);t.offset.copy(m.map.offset);return t;};
  if(!m.normalMap){set(m,'normalMap',like(e.n));own.push(m);set(m,'normalScale',new T.Vector2(o.nrm,o.nrm));}
  if(o.rough&&!m.roughnessMap){set(m,'roughnessMap',like(e.r));set(m,'roughness',1);}
  return true;}

// ---- which surface is what. key: colour|roughness, as the chapel script defines them ----
const STONE=(tile,nrm,tone)=>({kind:'stone',tile,nrm:nrm||.32,rough:.12,tone:tone||.1});
const WOOD={kind:'wood',tile:.9,nrm:.28,rough:.18,tone:.22},BRASS={kind:'brass',tile:1.4,nrm:.02,rough:.035,tone:.02},LINEN={kind:'linen',tile:.09,nrm:.12,rough:0,tone:.03},WAX={kind:'wax',tile:.3,nrm:.15,rough:.12,tone:.05};
const TABLE={
  // ashlar and carved stone. Nave and apse walls keep the coursing relief they may already have
  'ffffff|0.95|wall':{...STONE(1.1,.32,.1),roughness:.94},'ffffff|0.9|apse':STONE(1.1,.28,.1),
  'd1c8ba|0.7':{...STONE(2.4,.16,.07),roughness:.84},'ead3a4|0.55':{...STONE(1.2,.3,.1),roughness:.8},'c49c66|0.62':{...STONE(.8,.32,.12),roughness:.82},
  'eadfca|0.6':{...STONE(2.4,.16,.07),roughness:.82},'f6ead2|0.7':{...STONE(1.1,.3),roughness:.84},'c8ab80|0.82':STONE(.9,.45),'dccdb4|0.55':{...STONE(.9,.4),roughness:.7},'d9c6a2|0.85':STONE(.9),
  'ecd9b2|0.35':{...STONE(1.4,.2),roughness:.5},'9c6f3e|0.75':STONE(.9,.18,.09),'b0834f|0.72':{...STONE(.9,.18,.09),roughness:.78},'6a4a2c|0.88':STONE(.9,.18,.09),
  'b8956a|0.75':STONE(1.2),'ead3a4|0.6':{...STONE(1.2),roughness:.8},'f4ecdb|0.42':{...STONE(1.2,.14,.06),roughness:.46},'e3d3b2|0.5':{...STONE(1.2,.16,.08),roughness:.52},
  // timber with no painted grain
  '96775b|0.7':{...WOOD,roughness:.58},'96775b|0.6':{...WOOD,roughness:.52},'96775b|0.8':{...WOOD,roughness:.55},'b47941|0.7':{...WOOD,roughness:.52},'b47941|0.6':{...WOOD,roughness:.5},
  // brass, gilding, iron
  'c9953f|0.3':{...BRASS,roughness:.33,metalness:.93},'9a7a43|0.42':{...BRASS,roughness:.4,metalness:.92},'3a332c|0.6':{...BRASS,tone:.2,roughness:.58,metalness:.6},'2c2723|0.55':{...BRASS,tone:.2},
  // wax and linen
  'f6ecd9|0.6':{...WAX,roughness:.48},'f8efdc|0.55':{...WAX,roughness:.48},'f6ecd6|0.5':{...WAX,roughness:.48},
  'fbf6ec|0.9':{...LINEN,roughness:.92},'fbf6ec|0.85':{...LINEN,roughness:.9},
  // garden stonework
  'cfc8b6|0.92':STONE(.7,.4,.14),'efe7d4|0.9':STONE(1.2,.38,.12),'d8cdb4|0.85':STONE(1.2,.38,.12),'ebe6d9|0.9':STONE(.45,.14,.1)
};
window.__realism.register('p2',{cost:2,
  init(ctx){const S=ctx.scene,seen=new Map(),used=new Set(),low=ctx.tier==='low';
    S.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(m&&m.isMeshStandardMaterial&&!seen.has(m))seen.set(m,o);});});
    const aniso=Math.min(4,ctx.renderer.capabilities.getMaxAnisotropy());
    try{
      seen.forEach((o,m)=>{const hex=m.color.getHexString(),im=m.map&&m.map.image,sz=im?im.width+'x'+im.height:'';const z=o.getWorldPosition(new T.Vector3());
        if(Math.abs(z.z)>100&&z.z<0)return;                                                                       // confession room, candle room: lit and tuned separately
        // ---- painted surfaces ----
        if(sz==='512x2048'&&hex==='e6c193'){fromMap(m,{nrm:.28,max:512,base:.6,rough:0});used.add('floor');m.needsUpdate=true;return;}                 // nave boards
        if(sz==='512x128'){fromMap(m,{nrm:.24,base:m.name==='p1:pewOakDark'||hex==='c49a6c'?.44:.5,rough:1.1});used.add('oak');m.needsUpdate=true;return;}  // pew and ambo oak
        if(sz==='1024x1024'&&hex==='e2d5c0'){set(m,'color',new T.Color('#cfc2aa'));fromMap(m,{nrm:.08,base:.34,rough:.7});used.add('marble');m.needsUpdate=true;return;}
        if(sz==='512x1024'){if(!low)fromMap(m,{nrm:.3,base:m.roughness,rough:.8});used.add('door');m.needsUpdate=true;return;}
        if(z.z>290&&sz==='512x512'){fromMap(m,{nrm:hex==='ffffff'&&m.roughness<.95?.8:.4,base:.88,rough:.5,max:512});used.add('paving');m.needsUpdate=true;return;}
        // ---- plain surfaces ----
        let k=hex+'|'+m.roughness;if(hex==='ffffff'&&sz==='512x512'&&m.roughness>=.9)k+=m.map.repeat.x===16?'|wall':(m.map.repeat.x===12?'|apse':'');
        if(m.name==='p1:shaftDrums')k='ead3a4|0.55';
        const e=TABLE[k];if(!e)return;used.add(k);
        if(e.roughness!=null)set(m,'roughness',e.roughness);if(e.metalness!=null)set(m,'metalness',e.metalness);
        if(!low)addDetail(m,e.kind,e.tile,e.nrm,e.rough,e.tone);
        m.needsUpdate=true;});
      Object.values(tex).forEach(t=>{t.anisotropy=aniso;});
      const miss=Object.keys(TABLE).concat('floor','oak','marble','door','paving').filter(k=>!used.has(k)&&k!=='f6ecd6|0.5');   // that one only exists with pass 1
      if(miss.length)console.warn('[p2] surfaces not found: '+miss.join(', '));
    }catch(e){while(undo.length)undo.pop()();seen.forEach((o,m)=>{m.needsUpdate=true;});throw e;}
    this.mats=[...seen.keys()];
  },
  // drops the extra texture reads but keeps the base colours and leaves later passes' shader hooks in place
  degrade(){off=true;own.forEach(m=>{m.normalMap=null;});this.mats.forEach(m=>{m.needsUpdate=true;});}
});
})();
