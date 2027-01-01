/* Church of Love: realism layer loader.
   Loaded after three-r128 and before the chapel script, which stays byte-identical. It captures the chapel's own
   renderer and runs each registered pass once, just before the first frame of the finished chapel scene.
   URL switches for review: ?rl=0 (none)  ?rl=1 or ?rl=13 (only those passes)  ?tier=low|high  ?gov=0 (no governor) */
(function(){
  'use strict';
  const T=window.THREE;if(!T)return;
  const q=new URLSearchParams(location.search),only=q.get('rl');
  const coarse=matchMedia('(pointer: coarse)').matches,cores=navigator.hardwareConcurrency||4,mem=navigator.deviceMemory||4;
  const tier=/^(low|high)$/.test(q.get('tier')||'')?q.get('tier'):((coarse&&(cores<=6||mem<=4))||cores<=2?'low':'high');
  const passes=[],log=[];let ctx=null,started=false;
  const R=window.__realism={log,tier,
    register(id,pass){if(only!==null&&!only.includes(id.slice(1)))return;passes.push(Object.assign({id,on:true},pass));},
    status:()=>({tier,started,passes:passes.map(p=>({id:p.id,on:p.on,ok:!!p.ok,degraded:!!p.degraded}))}),
    settle(){passes.forEach(p=>{if(p.on&&p.ok&&p.settle)p.settle(ctx);});},     // review tools only: finish gradual start-up work now
    ctx:()=>ctx};
  if(only==='0')return;

  function start(renderer,scene,camera){
    started=true;ctx={THREE:T,scene,camera,renderer,tier,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,shared:{}};
    if(q.has('audit')){ctx.original=[];scene.traverse(o=>ctx.original.push(o));}   // regression tool only
    passes.sort((a,b)=>a.id<b.id?-1:1).forEach(p=>{const t0=performance.now();
      try{p.init(ctx);p.ok=true;log.push(p.id+' ready in '+Math.round(performance.now()-t0)+' ms');}
      catch(e){p.on=false;log.push(p.id+' skipped: '+(e&&e.message));console.warn('[realism] '+p.id+' skipped',e);}});
  }
  // Governor: when frames stay slow, shed optional passes from the most to the least expensive. It never turns
  // anything back on, so quality cannot oscillate.
  const gov={on:q.get('gov')!=='0',last:0,n:0,sum:0,skip:90};
  function govern(now){
    const dt=now-gov.last;gov.last=now;
    if(!gov.on||dt>250||document.hidden)return;            // tab switches and one-off stalls do not count
    if(gov.skip>0){gov.skip--;return;}
    gov.sum+=dt;if(++gov.n<90)return;
    const avg=gov.sum/gov.n;gov.n=0;gov.sum=0;
    if(avg<=20)return;                                      // below ~50 fps: give something back
    const p=passes.filter(p=>p.on&&p.ok&&p.degrade&&!p.degraded).sort((a,b)=>(b.cost||0)-(a.cost||0))[0];
    if(!p){gov.on=false;return;}
    p.degraded=true;gov.skip=30;
    try{p.degrade(ctx);log.push(p.id+' degraded at '+avg.toFixed(1)+' ms');}catch(e){log.push(p.id+' degrade failed: '+e.message);}
  }
  const Base=T.WebGLRenderer;
  function Wrapped(params){
    const r=new Base(params),render=r.render.bind(r);
    r.render=function(scene,camera){
      // the chapel parents its camera to its scene; PMREM and other helper renders do not
      if(!scene||camera.parent!==scene)return render(scene,camera);
      if(!started)start(r,scene,camera);
      govern(performance.now());
      for(const p of passes)if(p.on&&p.ok&&p.frame)try{p.frame(ctx);}catch(e){p.on=false;log.push(p.id+' stopped: '+e.message);}
      const post=ctx.shared.post;                            // set by the post-processing passes, if loaded
      if(post&&post.active())post.render(render,scene,camera);else render(scene,camera);
    };
    return r;
  }
  Wrapped.prototype=Base.prototype;T.WebGLRenderer=Wrapped;
})();
