/* Church of Love, realism pass 3: reflections.
   The finished chapel is photographed once into a small cubemap, one face every few frames after the scene is already
   on screen, so loading never stalls; the reflections then fade in. Brass and
   polished oak reflect that real room instead of only the painted sky: blurred by their own roughness, and corrected
   for position so a window's reflection sits under that window. Cost per pixel: one texture read, on those surfaces.
   Tried and left out after review: stained glass (lit from behind, a sheen only bleached the artwork), boards and marble
   (invisible at a level that does not turn the floor into a mirror). */
(function(){
'use strict';
const T=window.THREE;if(!T||!window.__realism)return;
const SIZE=128,LODS=6;
// room boxes used for the position correction (chapel units): nave and sanctuary
const BOX_MIN=new T.Vector3(-18,0,-34),BOX_MAX=new T.Vector3(18,31,46);
const EYE=new T.Vector3(0,4.5,-2);
const patched=[],rfT={value:null},rfOn={value:0};let off=false,blank=null,room=null,cams=null,n=0;
function face(ctx,i){const r=ctx.renderer,au=r.shadowMap.autoUpdate,was=r.getRenderTarget();
  try{r.shadowMap.autoUpdate=false;room.texture.generateMipmaps=i===5;                      // the frame before already drew the shadows
    r.setRenderTarget(room,i);r.render(ctx.scene,cams.children[i]);
  }finally{r.shadowMap.autoUpdate=au;r.setRenderTarget(was);}}
const VERT=`
{vec4 w=vec4(position,1.0);
#ifdef USE_INSTANCING
 w=instanceMatrix*w;
#endif
 w=modelMatrix*w;vRfP=w.xyz;}`;
const PARS=`uniform samplerCube rfT;uniform vec3 rfO,rfA,rfB;uniform float rfK,rfOn;varying vec3 vRfP;
vec3 rfSample(vec3 r,float rough){
 vec3 s=sign(r)*max(abs(r),vec3(1e-4));vec3 t=max((rfA-vRfP)/s,(rfB-vRfP)/s);      // where the ray leaves the room
 float d=max(min(t.x,min(t.y,t.z)),0.0);vec3 q=vRfP+r*d-rfO;float l=rough*(1.7-.7*rough)*${LODS.toFixed(1)};
#ifdef TEXTURE_LOD_EXT
 return textureCubeLodEXT(rfT,q,l).rgb;
#else
 return textureCube(rfT,q,l).rgb;
#endif
}
`;
function hook(m,k,edit){
  const prev=m.onBeforeCompile,pk=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey')?m.customProgramCacheKey:null,tag=edit.tag;
  const U={rfT,rfO:{value:EYE},rfA:{value:BOX_MIN},rfB:{value:BOX_MAX},rfK:{value:k},rfOn};
  m.onBeforeCompile=(sh,r)=>{if(prev)prev.call(m,sh,r);if(off)return;Object.assign(sh.uniforms,U);
    sh.vertexShader='varying vec3 vRfP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+VERT);
    sh.fragmentShader=edit(sh.fragmentShader).replace('void main() {',PARS+'void main() {');};
  m.customProgramCacheKey=()=>(pk?pk.call(m):'')+(off?'':'|rf'+tag);
  m.needsUpdate=true;patched.push(m);
}
// lit surfaces: metals swap most of the painted sky for the room, polished surfaces add the room on top
const metal=f=>f.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
 {vec3 wn=inverseTransformDirection(normal,viewMatrix);                                     // undersides see the base they stand on, not the bright floor
  radiance=mix(radiance,rfSample(inverseTransformDirection(reflect(-geometry.viewDir,normal),viewMatrix),roughnessFactor)*1.35*mix(.3,1.0,smoothstep(-.7,.1,wn.y)),rfK*rfOn);}`);metal.tag='m';
const polish=f=>f.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
 {vec3 wn=inverseTransformDirection(normal,viewMatrix),c=rfSample(inverseTransformDirection(reflect(-geometry.viewDir,normal),viewMatrix),roughnessFactor);
  // only the windows and lit walls show as a sheen: dull parts would just veil the grain. Upright faces mostly see the next pew
  radiance+=c*smoothstep(.42,.85,dot(c,vec3(.3,.59,.11)))*(.12+.88*smoothstep(.15,.8,wn.y))*rfK*rfOn;}`);polish.tag='p';

window.__realism.register('p3',{cost:3,
  init(ctx){
    const r=ctx.renderer,S=ctx.scene,low=ctx.tier==='low',mats=new Map(),v=new T.Vector3();
    S.updateMatrixWorld(true);
    S.traverse(o=>{if(!o.isMesh)return;let h=false,cam=false;for(let p=o;p;p=p.parent){if(!p.visible)h=true;if(p===ctx.camera)cam=true;}if(h||cam)return;
      o.getWorldPosition(v);if(v.z<-60||v.z>120)return;                                   // chapel only: not the side rooms, the garden or the hand
      [].concat(o.material).forEach(m=>{if(m&&!mats.has(m))mats.set(m,v.z);});});
    const want=[];
    mats.forEach((z,m)=>{
      if(m.isMeshStandardMaterial){const hex=m.color.getHexString();
        if(m.metalness>=.8)want.push([m,.45,metal]);
        else if(low)return;
        else if(/^p1:pewOak/.test(m.name)||(m.map&&m.map.image&&m.map.image.width===512&&m.map.image.height===128))want.push([m,hex==='c49a6c'||m.name==='p1:pewOakDark'?.45:.35,polish]);
      }
    });
    if(!want.length)throw new Error('no reflective surfaces found');
    const opt={format:T.RGBAFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter},was=r.getRenderTarget();
    blank=new T.WebGLCubeRenderTarget(4,opt);room=new T.WebGLCubeRenderTarget(SIZE,opt);       // never sample the cube while it is being drawn
    for(let i=0;i<6;i++){r.setRenderTarget(blank,i);r.clear();}r.setRenderTarget(was);rfT.value=blank.texture;
    cams=new T.CubeCamera(.3,120,room);cams.position.copy(EYE);cams.updateMatrixWorld(true);
    want.forEach(w=>hook(...w));
    this.count=want.length;
  },
  frame(ctx){
    if(off||rfOn.value>=1)return;
    const z=ctx.camera.position.z;if(z<-60||z>60)return;                                     // the chapel may be hidden from the other rooms
    n++;
    if(n<8)return;
    if(n<=23){if((n-8)%3===0)face(ctx,(n-8)/3);if(n===23)rfT.value=room.texture;return;}
    rfOn.value=ctx.reduce?1:Math.min(1,rfOn.value+.05);
  },
  settle(ctx){if(off||rfOn.value>=1)return;for(let i=0;i<6;i++)face(ctx,i);rfT.value=room.texture;rfOn.value=1;},   // review tools: skip the wait
  degrade(){off=true;patched.forEach(m=>{m.needsUpdate=true;});[blank,room].forEach(t=>t&&t.dispose());}
});
})();
