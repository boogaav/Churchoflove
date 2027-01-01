#!/usr/bin/env node
/* Regression check: realism passes vs the untouched chapel. node regress.cjs [--rl 1] [--device desktop|mobile]
   1 chapel script and every non-realism asset byte-identical to the build 106 ZIP commit
   2 per view: camera, projection, label positions, world matrices of every original object
   3 same taps, navigation, garden, room, candle flows give the same app state and UI
   ?rl=9 loads the wrapper with no passes, so both sides expose the same hooks. */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const ROOT=path.resolve(__dirname,'../../dist'),BASE=arg('base','650b783'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
let fails=0;const check=(n,ok,extra)=>{console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  '+(extra||'')));if(!ok)fails++;};
const git=a=>execFileSync('git',a,{cwd:ROOT,maxBuffer:1<<28});
{const strip=b=>b.toString('latin1').replace(/(<script src="\.\/assets\/realism\/[^"]+"><\/script>|<!-- realism pass \d: \w+ -->)\n/g,'');
 check('index.html identical apart from realism <script> tags',sha(strip(git(['show',BASE+':church-of-love/dist/index.html'])))===sha(strip(fs.readFileSync(ROOT+'/index.html'))));
 const d=git(['diff','--name-only',BASE,'--','.']).toString().trim().split('\n').filter(f=>f&&!/dist\/(index\.html|assets\/realism\/)/.test(f));check('no other dist file changed',!d.length,d.join(', '));}
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const VIEWS=['','front','side','left','father','group','wall','bay','altar','aisle','ceiling','garden',''];
async function run(b,rl,mob,port){
  const c=await b.newContext({viewport:mob?{width:390,height:844}:{width:1280,height:800},deviceScaleFactor:1,hasTouch:mob,isMobile:mob,reducedMotion:'reduce'}),p=await c.newPage(),out={errs:[],views:{},flow:[]};
  p.on('pageerror',e=>out.errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load|ERR_/.test(m.text()))out.errs.push(m.text().slice(0,300));if(/\[realism\]/.test(m.text()))out.errs.push(m.text());});
  await p.route(u=>u.hostname!=='localhost',r=>r.abort());
  await p.addInitScript(()=>{let q=[],id=0,vt=1000,sd=1;performance.now=()=>vt;Math.random=()=>(sd=(sd*16807)%2147483647)/2147483647;
    window.requestAnimationFrame=f=>{q.push(f);return ++id;};window.__step=dt=>{vt+=dt||16.67;const r=q;q=[];r.forEach(f=>f(vt));};try{localStorage.setItem('church.analytics','denied');}catch(e){}});
  await p.goto('http://localhost:'+port+'/?gov=0&audit=1&tier=high'+(rl==null?'':'&rl='+rl),{waitUntil:'load',timeout:100000});await p.waitForFunction(()=>document.getElementById('loading').hidden,null,{timeout:120000});
  // small canvas for speed is not used: resizing would change framing. Only two frames are drawn per view.
  let k=0;for(const v of VIEWS){await p.evaluate(h=>{location.hash=h;},v);await p.waitForTimeout(40);
    out.views[(v||'seat')+k++]=await p.evaluate(()=>{__step();__step();const x=__realism.ctx(),r=n=>+n.toFixed(4);let h=0;const vis=[];
      x.original.forEach((o,i)=>{o.updateWorldMatrix(false,false);for(const e of o.matrixWorld.elements)h=(Math.imul(h,31)+Math.round(e*1e3))|0;});
      return {cam:x.camera.matrixWorld.elements.map(r),proj:x.camera.projectionMatrix.elements.map(r),n:x.original.length,world:h,
        labels:[...document.querySelectorAll('#labels>*')].map(e=>e.style.display+e.style.transform),state:__pew.state()};});}
  const snap=()=>p.evaluate(()=>{__step(900);__step();const g=__pew.garden.state();delete g.plants;
    return {s:__pew.state(),g:{mode:g.mode,sel:g.sel,pray:g.pray,cam:g.look},booth:__pew.booth(),toast:document.getElementById('toast').textContent,app:document.getElementById('app').className,
      open:[...document.querySelectorAll('[id^=sheet-],[id$=UI],#room,dialog')].filter(e=>!e.hidden&&(e.open||getComputedStyle(e).display!=='none'&&e.offsetParent)).map(e=>e.id)};});
  const box=await p.locator('#scene').boundingBox();
  for(const [x,y] of [[.3,.62],[.55,.66],[.6,.55],[.5,.4],[.8,.7]]){await p.mouse.click(box.x+x*box.width,box.y+y*box.height);out.flow.push(await snap());await p.keyboard.press('Escape');await p.evaluate(()=>{const s=document.getElementById('scrim');s&&!s.hidden&&s.click();const d=document.getElementById('liveFather');d&&d.open&&d.close();});}
  await p.mouse.move(box.x+40,box.y+300);await p.mouse.down();await p.mouse.move(box.x+120,box.y+330,{steps:4});await p.mouse.up();out.flow.push(await snap());
  for(const f of ["__pew.garden.enter()","__pew.garden.focus(2)","__pew.garden.pray()","__pew.garden.prayEnd()","__pew.garden.exit()","document.querySelector('[data-room]')&&document.querySelector('[data-room]').click()","document.getElementById('rBack').click()"]){await p.evaluate(f);out.flow.push(await snap());}
  await c.close();return out;}
(async()=>{const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
  await new Promise(k=>srv.listen(0,k));const port=srv.address().port,mk=()=>chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const devs=arg('device','desktop,mobile').split(',');
  await Promise.all(devs.map(async d=>{const bs=await Promise.all([mk(),mk()]);const [a,z]=await Promise.all([run(bs[0],'9',d==='mobile',port),run(bs[1],arg('rl',null),d==='mobile',port)]);bs.forEach(b=>b.close());
    const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
    for(const k of ['cam','proj','n','world','labels','state']){const bad=Object.keys(a.views).filter(v=>!eq(a.views[v][k],z.views[v][k]));check(d+' views: '+k+' ('+Object.keys(a.views).length+')',!bad.length,bad.join());}
    const bad=a.flow.map((f,i)=>eq(f,z.flow[i])?null:i+': '+JSON.stringify(f).slice(0,500)+' != '+JSON.stringify(z.flow[i]).slice(0,500)).filter(Boolean);check(d+' interaction flow ('+a.flow.length+' steps)',!bad.length,bad.join('\n'));
    if(process.argv.includes('--verbose'))console.log(a.flow.map(f=>[f.s.camMode,f.g.mode,f.g.sel,f.g.pray,f.toast,f.open.join('+')].join(' / ')).join('\n'));const modes=new Set(a.flow.map(f=>f.g.mode));check(d+' flow really reached garden and room',modes.has('garden')&&modes.has('room'),[...modes].join());
    check(d+' no new errors',!z.errs.filter(e=>!a.errs.includes(e)).length,z.errs.join('\n'));}));
  srv.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
