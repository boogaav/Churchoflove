/* Church of Love, realism pass 4: selective bloom.
   Only real flames glow. Instead of blurring the whole frame, each flame carries its own glow kernel, all drawn in one
   instanced call: stained glass can never bloom, antialiasing is untouched and there is no extra full-screen work.
   The flames themselves were being dulled to olive by tone mapping; they get one shared candle-flame shader. */
(function(){
'use strict';
const T=window.THREE;if(!T||!window.__realism)return;
const MAX=160,isFlame=o=>o.isMesh&&o.material&&o.material.isMeshBasicMaterial&&o.geometry.type==='SphereGeometry'&&/^ffc[cf]/.test(o.material.color.getHexString())&&o.geometry.parameters.radius<.09;
const flameMat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,fog:false,
  vertexShader:`varying float vH;varying float vE;
void main(){vec3 d=normalize(position);float up=max(d.y,0.0);vec3 p=position;p.xz*=.86*(1.0-.62*up*up);p.y*=d.y>0.0?1.25:.8;
 vec4 mv=modelViewMatrix*vec4(p,1.0);vH=d.y*.5+.5;vE=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vH;varying float vE;
void main(){float core=smoothstep(.25,.95,vE)*(1.0-.35*smoothstep(.6,1.0,vH));
 vec3 c=mix(vec3(1.0,.56,.16),vec3(1.0,.78,.58),core);c=mix(vec3(.55,.42,.42),c,smoothstep(.02,.3,vH));
 gl_FragColor=vec4(c,smoothstep(.0,.42,vE));}`});
const glowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,fog:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec4 aP;attribute float aK;varying vec2 vQ;varying float vK;
void main(){vQ=position.xy*2.0;vK=aK;vec4 mv=viewMatrix*vec4(aP.xyz,1.0);float r=min(.30*aP.w,-mv.z*.075);      // never more than a few percent of the frame
 mv.xyz+=normalize(-mv.xyz)*.12*aP.w;mv.xy+=vQ*r;gl_Position=aK>0.0?projectionMatrix*mv:vec4(2.0,2.0,2.0,1.0);}`,
  fragmentShader:`varying vec2 vQ;varying float vK;
void main(){float d=dot(vQ,vQ);if(d>1.0)discard;float e=1.0-d;float g=(.14*exp(-d*14.0)+.13*exp(-d*3.2))*e*e;gl_FragColor=vec4(vec3(1.0,.66,.30)*g*vK,1.0);}`});
window.__realism.register('p4',{cost:1,
  init(ctx){
    this.list=[];this.known=new Set();this.parents=new Set();this.n=0;
    const g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);g.setIndex(q.index);g.setAttribute('position',q.attributes.position);
    this.aP=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4);this.aK=new T.InstancedBufferAttribute(new Float32Array(MAX),1);this.aK.setUsage(T.DynamicDrawUsage);
    g.setAttribute('aP',this.aP);g.setAttribute('aK',this.aK);g.instanceCount=0;
    this.glow=new T.Mesh(g,glowMat);this.glow.name='p4:glow';this.glow.frustumCulled=false;this.glow.renderOrder=3;this.glow.matrixAutoUpdate=false;
    ctx.scene.updateMatrixWorld(true);ctx.scene.traverse(o=>{if(isFlame(o))this.add(o);});
    if(!this.list.length)throw new Error('no flames found');
    ctx.scene.add(this.glow);
  },
  add(o){if(this.known.has(o))return;this.known.add(o);o.material=flameMat;o.updateWorldMatrix(true,false);this.parents.add(o.parent);
    let i=this.list.findIndex(f=>!f.o.parent);if(i<0)i=this.list.length;else this.known.delete(this.list[i].o);    // reuse the slot of a removed candle
    if(i>=MAX)return;
    const e=o.matrixWorld.elements,s=Math.hypot(e[0],e[1],e[2])*o.geometry.parameters.radius/.055;
    this.aP.setXYZW(i,e[12],e[13],e[14],s);this.aP.needsUpdate=true;this.list[i]={o,base:o.userData.base||o.scale.y||1};this.glow.geometry.instanceCount=Math.max(this.glow.geometry.instanceCount,i+1);},
  frame(){
    if(++this.n%6===0)this.parents.forEach(p=>p.children.forEach(c=>{if(isFlame(c))this.add(c);}));                // candles lit later
    if(!this.glow.visible)return;
    this.list.forEach((f,i)=>{let on=!!f.o.parent;for(let p=f.o;on&&p;p=p.parent)on=p.visible;
      this.aK.array[i]=on?Math.max(0,1+(f.o.scale.y/f.base-1)*1.6):0;});
    this.aK.needsUpdate=true;
  },
  degrade(){this.glow.visible=false;}                                                                 // new candles still get their flame
});
})();
