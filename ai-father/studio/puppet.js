/* Close-up Father Gabriel. Runs inside the chapel page, takes the place of the small figure on the stage and reuses its
   materials, so colour and light match the app. Nothing in the app is changed.
   pose: {mouth 0..1, blink 0..1, brow -1..1, open 0..1 (hands clasped..open), nod, turn, tilt, lean, breath} */
window.makeGabriel=function(ctx){
  const T=ctx.THREE;let old=null;
  ctx.scene.traverse(x=>{if(!old&&x.userData&&x.userData.head&&Math.abs(x.position.x-2.75)<.01&&Math.abs(x.scale.x-1.08)<.01)old=x;});
  if(!old)throw new Error('Father Gabriel not found in the scene');
  const M={};old.traverse(x=>{if(x.isMesh&&x.material.color&&x.material.isMeshStandardMaterial)M[x.material.color.getHexString()]=x.material;});
  const cass=M['17151a'],skin=M.f0c7a6,white=M.f6f2ea,dark=M['2a1c14'],spark=M.ffffff,blush=M.eba79e,brow=M.e9e2d6,tache=M.d9d2c7,hair=M.f1ece2;
  const tone=(m,c,r)=>{const k=m.clone();k.onBeforeCompile=m.onBeforeCompile;k.customProgramCacheKey=m.customProgramCacheKey;k.userData=m.userData;k.color.set(c);if(r)k.roughness=r;return k;};
  const inside=tone(dark,'#4a1a18',.9),tongue=tone(blush,'#d9776f',.8),button=tone(cass,'#2b2730',.45),line=tone(skin,'#c98f6c',.9);
  old.children.forEach(c=>{if(!(c.material&&c.material.transparent))c.visible=false;});   // keep only the contact shadow
  const G=new T.Group();old.add(G);
  const S=new T.SphereGeometry(1,48,36);
  const add=(p,g,m,x,y,z,sx,sy,sz,rx,ry,rz)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx==null?1:sx,sy==null?(sx==null?1:sx):sy,sz==null?(sx==null?1:sx):sz);o.rotation.set(rx||0,ry||0,rz||0);o.castShadow=o.receiveShadow=true;p.add(o);return o;};
  // cassock: one smooth profile with soft folds towards the hem
  const prof=new T.SplineCurve([[.37,0],[.375,.03],[.345,.2],[.3,.4],[.262,.56],[.222,.68],[.165,.765],[.095,.805],[.06,.812]].map(p=>new T.Vector2(...p))).getPoints(70);
  const robe=new T.LatheGeometry(prof,120);{const p=robe.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=Math.pow(Math.max(0,1-y/.55),1.4),s=1+.045*k*Math.sin(a*11+Math.sin(y*9)*.6);p.setXYZ(i,x*s,y,z*s*.9);}robe.computeVertexNormals();}
  const body=new T.Group();G.add(body);add(body,robe,cass,0,0,0);
  const zAt=y=>{let q=prof[0];for(const p of prof)if(Math.abs(p.y-y)<Math.abs(q.y-y))q=p;return -q.x*.9;};
  for(let i=0;i<7;i++){const y=.735-i*.062;add(body,S,button,0,y,zAt(y)-.001,.0095,.0095,.006);}
  const ring=new T.TorusGeometry(1,.17,16,64);add(body,ring,white,0,.803,0,.088,.082,.1,Math.PI/2);
  add(body,new T.BoxGeometry(.04,.03,.012,4,4,2),white,0,.797,-.089,1,1,1,-.12);
  // arms: sleeves are rebuilt between shoulder and hand for each pose, so they never come apart
  const arm=s=>{const g=new T.Group();body.add(g);const sl=add(g,new T.BufferGeometry(),cass,0,0,0),cuff=add(g,ring,white,0,0,0,.041,.041,.05),hand=new T.Group();g.add(hand);
    add(hand,S,skin,0,0,0,.043,.032,.05);                                                     // palm
    for(let i=0;i<4;i++){const x=(-.027+i*.018),l=[.028,.034,.033,.026][i];add(hand,S,skin,x,-.002,-.044,.0112,.0115,l);}   // fingers
    add(hand,S,skin,-s*.04,.013,-.018,.0125,.0125,.03,0,s*.55,0);                            // thumb
    return {s,sl,cuff,hand};};
  const arms=[arm(-1),arm(1)],v=(x,y,z)=>new T.Vector3(x,y,z),UP=v(0,0,1);
  function poseArm(a,o){const s=a.s,A=v(s*.13,.715,-.005),E=v(s*(.275+.05*o),.535,-.13-.02*o),H=v(s*.03,.492,-.318).lerp(v(s*.215,.565,-.325),o);
    const c=new T.CatmullRomCurve3([A,E,H.clone().lerp(E,.16)],false,'centripetal'),N=26,K=28,f=c.computeFrenetFrames(N),P=[],I=[];
    for(let i=0;i<=N;i++){const t=i/N,q=c.getPointAt(t),r=(.08-.014*t+.008*Math.sin(t*Math.PI))*Math.sqrt(Math.min(1,.02+t/.3));for(let j=0;j<=K;j++){const w=j/K*6.28318,cx=Math.cos(w)*r,cy=Math.sin(w)*r;P.push(q.x+f.normals[i].x*cx+f.binormals[i].x*cy,q.y+f.normals[i].y*cx+f.binormals[i].y*cy,q.z+f.normals[i].z*cx+f.binormals[i].z*cy);if(i<N&&j<K){const b=i*(K+1)+j;I.push(b,b+K+1,b+1,b+1,b+K+1,b+K+2);}}}
    a.sl.geometry.dispose();const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
    const C=cass;a.sl.material=C.side===T.DoubleSide?C:(a.sl.userData.m||(a.sl.userData.m=(()=>{const k=tone(C,'#17151a');k.side=T.DoubleSide;return k;})()));a.sl.geometry=g;
    const end=c.getPointAt(1),d=H.clone().sub(E).normalize();a.cuff.position.copy(end);a.cuff.quaternion.setFromUnitVectors(UP,d);
    a.hand.position.copy(H);a.hand.rotation.set(0,0,0);
    a.hand.rotation.set(.12+.45*o,s*(1.02-1.2*o),s*(.95*(1-o))+(s*-2.6)*o*0);}
  // head
  const R=.24,h=R*.92,head=new T.Group();head.position.y=.8;body.add(head);
  add(head,S,skin,0,h,0,R,R*.95,R*.97);
  const eyes=[],brows=[],sparks=[];
  [-1,1].forEach(s=>{eyes.push(add(head,S,dark,s*R*.34,h,-R*.925,R*.125,R*.175,R*.06));sparks.push(add(head,S,spark,s*R*.34-R*.04,h+R*.075,-R*.983,R*.038,R*.042,R*.014));
    add(head,S,skin,s*R*.45,h-R*.25,-R*.57,R*.3,R*.24,R*.27);
    add(head,S,blush,s*R*.49,h-R*.245,-R*.818,R*.15,R*.1,R*.026,0,s*.22,0);
    add(head,S,skin,s*R*.97,h-R*.05,0,R*.14,R*.2,R*.12);
    brows.push(add(head,S,brow,s*R*.36,h+R*.34,-R*.87,R*.15,R*.042,R*.05,0,s*.3,-s*.16));
    add(head,S,hair,s*R*.9,h+R*.04,R*.14,R*.3,R*.44,R*.46);});
  add(head,S,skin,0,h-R*.1,-R*.97,R*.075,R*.065,R*.065);
  add(head,new T.TorusGeometry(1,.17,24,80,Math.PI*.9),hair,0,h-R*.02,0,R*.99,R*.99,R*.99,Math.PI/2,0,Math.PI*.05);
  add(head,new T.SphereGeometry(1,64,24,0,Math.PI*2,0,.75),hair,0,h,0,R*1.022,R*.998,R*.992,.75);
  const mus=new T.Group();head.add(mus);add(mus,S,tache,0,h-R*.168,-R*.975,R*.07,R*.045,R*.04);
  [-1,1].forEach(s=>{add(mus,S,tache,s*R*.15,h-R*.182,-R*.955,R*.155,R*.05,R*.055,0,s*.25,s*.22);add(mus,S,tache,s*R*.285,h-R*.135,-R*.9,R*.065,R*.034,R*.04,0,s*.5,s*.7);});
  // mouth: the app's own smile line when closed, a smiling half-moon when open
  const smile=add(head,new T.TorusGeometry(1,.14,14,40,Math.PI),dark,0,h-R*.3,-R*.935,R*.165,R*.13,R*.14,0,0,Math.PI);
  const half=new T.Shape();half.moveTo(-1,0);half.quadraticCurveTo(0,-.16,1,0);half.bezierCurveTo(.95,-1.25,-.95,-1.25,-1,0);
  const moon=new T.ExtrudeGeometry(half,{depth:.08,bevelEnabled:true,bevelSize:.07,bevelThickness:.05,bevelSegments:4,curveSegments:32});
  const mouth=add(head,moon,inside,0,h-R*.285,-R*.945,R*.15,R*.15,R*.1,.1,0,0),tng=add(head,S,tongue,0,0,0,1);mouth.castShadow=tng.castShadow=false;
  return {group:G,set(p){
    const o=Math.max(0,Math.min(1,p.mouth||0)),b=p.blink||0;
    mouth.visible=tng.visible=o>.07;smile.visible=!mouth.visible;
    mouth.scale.set(R*(.15-.025*o),R*(.045+.2*o),R*.1);
    tng.position.set(0,h-R*(.285+.045+.15*o),-R*.958);tng.scale.set(R*.07,R*(.012+.045*o),R*.02);tng.visible=o>.3;
    mus.position.y=R*.018*o;mus.rotation.z=.012*Math.sin((p.t||0)*9)*o;
    eyes.forEach((e,i)=>{e.scale.y=R*(.175*(1-b)+.018*b);e.position.y=h-R*.035*b;sparks[i].visible=b<.5;});
    brows.forEach((e,i)=>{const s=i?1:-1;e.position.y=h+R*(.34+.07*(p.brow||0));e.rotation.z=-s*(.16+.12*(p.brow||0));});
    head.rotation.set(p.nod||0,p.turn||0,p.tilt||0);body.rotation.set(p.lean||0,(p.turn||0)*.25,0);body.scale.y=1+.006*(p.breath||0);
    arms.forEach(a=>poseArm(a,p.open||0));}};
};
