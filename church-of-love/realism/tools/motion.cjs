#!/usr/bin/env node
/* Shimmer, governor and start-up check. node motion.cjs [--rl 1] [--base 0]
   Shimmer: pans the camera in tiny steps; flicker = |frame - mean(previous,next)|, so smooth motion cancels and popping stays.
   Governor: fakes 40 ms frames and checks that passes degrade, without errors, and that the draw load does not grow. */
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];},ROOT=path.resolve(__dirname,'../../dist');
const PAN={altar:['altar',[-.1,1.7,-1,-.35,2.75,-17,60]],pews:['aisle',[0,1.75,7.5,-5.2,.75,1.2,50]],window:['left',[-3,1.6,26,-17.6,12.2,12.4,60]],garden:['garden',null]};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
async function run(rl,gov){const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'reduce'}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/\[realism\]|\[p\d\]/.test(m.text()))errs.push(m.text());});
  await p.route(u=>u.hostname!=='localhost',r=>r.abort());
  await p.addInitScript(()=>{const real=performance.now.bind(performance);window.__real=real;let q=[],id=0,vt=1000,sd=1;performance.now=()=>vt;Math.random=()=>(sd=(sd*16807)%2147483647)/2147483647;window.requestAnimationFrame=f=>{q.push(f);return ++id;};
    window.__step=dt=>{vt+=dt||16.67;const r=q;q=[];r.forEach(f=>f(vt));};
    const oc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,a){return oc.call(this,t,/webgl/.test(t)?{...a,preserveDrawingBuffer:true}:a);};});
  await p.goto('http://localhost:'+srv.address().port+'/?tier=high&rl='+rl+(gov?'':'&gov=0'),{waitUntil:'load',timeout:100000});await p.waitForFunction(()=>document.getElementById('loading').hidden,null,{timeout:120000});await p.waitForTimeout(500);
  let out;
  if(gov){out=await p.evaluate(()=>{const s=document.getElementById('scene');location.hash='aisle';__step();const before=__pew.draw();
      // shrink the drawing buffer so a few hundred frames stay quick; this test never looks at pixels
      const r=__realism.ctx().renderer;r.setPixelRatio(.05);for(let i=0;i<460;i++)__step(40);return {before,after:__pew.draw(),status:__realism.status(),log:__realism.log};});}
  else{out={};await p.evaluate(()=>{__step();const r=window.__realism;r&&r.settle&&r.ctx()&&r.settle();});for(const v in PAN){out[v]=await p.evaluate(async([h,q])=>{location.hash=h;await new Promise(k=>setTimeout(k,50));const s=document.getElementById('scene'),W=390,H=844,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d',{willReadFrequently:true}),F=[];
      for(let i=0;i<9;i++){const k=(i-4)*.0009;if(q){window.__camPose=[q[0]+k*4,q[1],q[2],q[3]+k*20,q[4]+k*8,q[5],q[6]];}else window.__camPose=[k*4,1.7,camZ(),k*20,1.05+k*8,camZ()+14.5,60];__step();if(!i)__step();g.drawImage(s,0,0,W,H);F.push(g.getImageData(0,0,W,H).data);}
      function camZ(){return (window.__gz=window.__gz||__realism.ctx().camera.position.z);}
      let sum=0,n=0,pop=0;for(let i=1;i<8;i++)for(let j=0;j<F[0].length;j+=4){const a=F[i-1],b=F[i],c=F[i+1],l=x=>x[j]*.3+x[j+1]*.59+x[j+2]*.11,e=Math.abs(l(b)-(l(a)+l(c))/2);sum+=e;n++;if(e>16)pop++;}
      return {flicker:+(sum/n).toFixed(3),popPct:+(100*pop/n).toFixed(3)};},PAN[v]);}}
  out.errs=errs;await b.close();return out;}
srv.listen(0,async()=>{const rl=arg('rl','1');const [a,z,g]=await Promise.all([run(arg('base','9'),false),run(rl,false),run(rl,true)]);
  for(const v in PAN)console.log(v.padEnd(7),'flicker',a[v].flicker,'->',z[v].flicker,'  popping px %',a[v].popPct,'->',z[v].popPct);
  console.log('governor',JSON.stringify(g));console.log('errors',JSON.stringify(z.errs));srv.close();});
