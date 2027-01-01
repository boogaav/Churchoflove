#!/usr/bin/env node
/* Matching review captures + scene metrics.
   node capture.cjs --out DIR [--rl 0|1|12..] [--tier high|low] [--views altar,pews,...] [--device desktop,mobile]
                    [--fmt png|jpg] [--time N frames] [--jobs 4] [--ui]
   Frames are stepped by hand (requestAnimationFrame is gated), so software GL only draws what is captured.
   ms is software-GL time per frame: useful for before/after ratios on the same machine, never as device FPS. */
const {spawn}=require('child_process'),http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
if(process.argv.includes('--help')||!arg('out')){console.log(fs.readFileSync(__filename,'utf8').split('*/')[0]);process.exit(0);}
const ROOT=path.resolve(__dirname,'../../dist'),OUT=path.resolve(arg('out'));
// name: [hash, camera pose or null for the app's own locked framing]
const VIEWS={seat:['',null],altar:['altar',null],front:['front',null],
  altarclose:['altar',[2.2,2.3,-9.6,.1,1.75,-15,44]],
  pews:['aisle',[0,1.75,7.5,-5.2,.75,1.2,50]],pewclose:['aisle',[-.35,1.2,-3.6,-1.9,.7,-5.2,45]],
  choir:['front',[3.4,2.7,-12.6,-2.9,1.9,-24,52]],
  window:['left',null],windowclose:['left',[-10.5,9,8,-18,9.5,3,40]],wall:['wall',null],
  garden:['garden',null],gardenclose:['garden',null,'focus'],
  rack:['aisle',[-13.2,2,3,-17.1,1.35,3,45]]};
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const views=arg('views',Object.keys(VIEWS).filter(v=>v!=='rack').join(',')).split(','),devs=arg('device','desktop,mobile').split(','),JOBS=+arg('jobs',4);
if(!process.argv.includes('--worker')){      // parent: deal views to workers, then merge their metrics
  fs.mkdirSync(OUT,{recursive:true});const per=Math.max(1,Math.floor(JOBS/devs.length)),runs=[];
  devs.forEach(d=>{for(let k=0;k<per;k++){const vs=views.filter((_,i)=>i%per===k);if(vs.length)runs.push([d,vs,k]);}});
  const keep=process.argv.slice(2);
  Promise.all(runs.map(([d,vs,k])=>new Promise(ok=>{const part='part-'+d+k+'.json';
    const c=spawn(process.execPath,[__filename,...keep,'--worker','--part',part],{stdio:'inherit',env:{...process.env,CAP_DEV:d,CAP_VIEWS:vs.join(',')}});
    c.on('exit',code=>ok([part,code]));}))).then(rs=>{const all={rl:arg('rl','all'),tier:arg('tier','high'),views:{}};let bad=0;
      rs.forEach(([f,code])=>{const q=path.join(OUT,f);if(code||!fs.existsSync(q)){bad=1;return;}const j=JSON.parse(fs.readFileSync(q));fs.unlinkSync(q);
        for(const d in j.views){const t=all.views[d]=all.views[d]||{errors:[]};const e=t.errors.concat(j.views[d].errors);Object.assign(t,j.views[d]);t.errors=e;}});
      const mf=path.join(OUT,'metrics.json');if(arg('views')&&fs.existsSync(mf)){const old=JSON.parse(fs.readFileSync(mf));for(const d in old.views)all.views[d]=Object.assign(old.views[d],all.views[d]||{});}
      fs.writeFileSync(mf,JSON.stringify(all,null,1));process.exit(bad);});
}else (async()=>{
  const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
    if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
  await new Promise(k=>srv.listen(0,k));
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const res={rl:arg('rl','all'),tier:arg('tier','high'),views:{}},frames=+arg('time',0);
  for(const dev of [process.env.CAP_DEV]){
    const mob=dev==='mobile',c=await b.newContext({viewport:mob?{width:390,height:844}:{width:1280,height:800},deviceScaleFactor:mob?2:1,hasTouch:mob,isMobile:mob,reducedMotion:'reduce'});
    const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push('pageerror: '+e.message));
    p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/Failed to load resource|ERR_|GPU stall|GL Driver/.test(m.text()))errs.push(m.type()+': '+m.text().slice(0,300));});
    await p.route(u=>u.hostname!=='localhost',r=>r.abort());
    await p.addInitScript(()=>{let q=[],id=0,vt=1000,sd=1;performance.now=()=>vt;Math.random=()=>(sd=(sd*16807)%2147483647)/2147483647;   // stepped clock + fixed seed: identical frames every run
      window.requestAnimationFrame=f=>{q.push(f);return ++id;};
      const gl={c:0,t:0},P=WebGL2RenderingContext.prototype;window.__gl=gl;      // real draws, shadow passes included (r128 info.render omits them)
      for(const [n,ci,ii] of [['drawArrays',2,-1],['drawElements',1,-1],['drawArraysInstanced',2,3],['drawElementsInstanced',1,4]]){const f=P[n];P[n]=function(...a){gl.c++;if(a[0]===4)gl.t+=a[ci]/3*(ii<0?1:a[ii]);return f.apply(this,a);};}
      window.__step=(dt)=>{vt+=dt||1000/60;gl.c=gl.t=0;const r=q;q=[];r.forEach(f=>f(performance.now()));};});
    const step=n=>p.evaluate(n=>{for(let i=0;i<n;i++)__step();const g=document.getElementById('scene').getContext('webgl2');const x=new Uint8Array(4);g&&g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,x);},n);
    const qs='?gov=0&tier='+res.tier+(arg('rl')!=null?'&rl='+arg('rl'):'');
    await p.goto('http://localhost:'+srv.address().port+'/'+qs,{waitUntil:'load',timeout:100000});
    // the chapel column is a 430 px phone frame on desktop; that framing is part of the locked layout
    await p.waitForFunction(()=>document.getElementById('loading').hidden,null,{timeout:180000});await p.waitForTimeout(800);
    if(!process.argv.includes('--ui'))await p.addStyleTag({content:'#app>*:not(#scene),body>*:not(#app){visibility:hidden!important}#app>*:not(#scene) *{visibility:hidden!important}'});
    await step(1);await p.evaluate(()=>window.__realism&&__realism.settle&&__realism.ctx()&&__realism.settle());
    for(const v of process.env.CAP_VIEWS.split(',')){const [hash,pose,act]=VIEWS[v];
      await p.evaluate(([h,q])=>{window.__camPose=null;location.hash=h;window.__camPose=q;},[hash,pose]);
      if(!pose){await p.evaluate(()=>{document.getElementById('app').style.height='90%';});await p.waitForTimeout(120);await p.evaluate(()=>{document.getElementById('app').style.height='';});await p.waitForTimeout(120);}   // a posed view leaves its lens behind; a resize makes the app set its own again
      await step(2);
      if(act==='focus'){await p.evaluate(()=>__pew.garden.focus(0));await p.evaluate(()=>{for(let i=0;i<4;i++)__step(900);});}
      const m=await p.evaluate(()=>({...__pew.draw(),glCalls:__gl.c,glTriangles:Math.round(__gl.t)}));m.ms=null;
      if(frames){await step(1);const t=Date.now();await step(frames);m.ms=+((Date.now()-t)/frames).toFixed(0);}
      await step(1);
      const ext=arg('fmt','png');
      await p.locator('#scene').screenshot({path:path.join(OUT,dev+'-'+v+'.'+ext),...(ext==='jpg'?{type:'jpeg',quality:86}:{}),timeout:120000});
      if(act==='focus')await p.evaluate(()=>__pew.garden.focus(-1));
      (res.views[dev]=res.views[dev]||{})[v]=m;console.log(dev,v,JSON.stringify(m));}
    res.views[dev].errors=errs;res.views[dev].realism=await p.evaluate(()=>window.__realism&&{...__realism.status(),log:__realism.log});
    if(errs.length)console.log('ERRORS',dev,errs);
    await c.close();}
  await b.close();srv.close();fs.writeFileSync(path.join(OUT,arg('part')),JSON.stringify(res,null,1));
})().catch(e=>{console.error(e);process.exit(1);});
