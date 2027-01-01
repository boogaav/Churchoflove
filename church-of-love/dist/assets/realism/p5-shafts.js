/* Church of Love, realism pass 5: window shafts and depth haze.
   Shafts: the chapel already has two crossed sheets per window. They keep their geometry and draw call but get a shader
   that fades a sheet as it turns edge-on (it used to show as a bright line), near the eye and near the floor, with slow
   dust. Depth: the scene's own fog gets indoor distances while you are in the chapel, so it costs nothing extra.
   Windows, dome and flames ignore fog and stay clear. The garden is shallower than the 25 m where haze would start. */
(function(){
'use strict';
const T=window.THREE;if(!T||!window.__realism)return;
const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,fog:false,uniforms:{uT:{value:0},uK:{value:.12}},
  vertexShader:`varying vec2 vU;varying vec3 vW;varying vec3 vN;
void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uT,uK;varying vec2 vU;varying vec3 vW;varying vec3 vN;
void main(){vec3 v=cameraPosition-vW;float d=length(v);float f=abs(dot(normalize(vN),v/d));
 float across=sin(3.14159*clamp(vU.x,0.0,1.0));across*=across;
 float tall=1.0-step(.05,abs(normalize(vN).y)),ray=.5+.5*sin(vU.x*21.0+1.7*sin(vU.x*8.0));        // a few uneven beams along the sun direction
 across*=mix(1.0,.35+.65*smoothstep(.15,.85,ray),tall);
 float along=smoothstep(0.0,.28,vU.y)*mix(.55,1.0,vU.y)*smoothstep(1.0,.93,vU.y);
 float dust=.88+.12*sin(vW.x*.9+vW.z*1.3+uT*.18)*sin(vW.y*1.1-uT*.13);
 gl_FragColor=vec4(vec3(1.0,.87,.64)*across*along*dust*smoothstep(.06,.55,f)*smoothstep(1.5,7.0,d)*uK,1.0);}`});
const AIR=new T.Color('#d9c7a4'),NEAR=16,FAR=520;      // indoors about 3% at the altar, seen from your pew
window.__realism.register('p5',{cost:1,
  init(ctx){
    const S=ctx.scene;this.fog=S.fog;this.old=S.fog&&{c:S.fog.color.clone(),n:S.fog.near,f:S.fog.far};this.at=null;this.t0=performance.now();
    S.traverse(o=>{const m=o.material;if(o.isMesh&&m&&m.isMeshBasicMaterial&&m.blending===T.AdditiveBlending&&m.map&&Math.abs(m.opacity-.11)<1e-6&&!o.frustumCulled&&o.geometry.index)this.mesh=o;});
    if(!this.mesh||!this.fog)throw new Error('window haze or fog not found');
    this.mat0=this.mesh.material;this.mesh.geometry.computeVertexNormals();this.mesh.material=mat;
  },
  frame(ctx){
    if(!ctx.reduce)mat.uniforms.uT.value=(performance.now()-this.t0)/1000;
    const z=ctx.camera.position.z,on=z>-60&&z<100;if(on===this.at)return;this.at=on;                         // side rooms and garden keep their own air
    const f=this.fog;f.color.copy(on?AIR:this.old.c);f.near=on?NEAR:this.old.n;f.far=on?FAR:this.old.f;
  },
  degrade(){this.mesh.material=this.mat0;}
});
})();
