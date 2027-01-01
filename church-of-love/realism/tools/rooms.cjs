// Captures the side rooms (confessional outside/inside, votive stand): node rooms.cjs --out DIR --rl N
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];},D=path.join(__dirname,'../../dist'),OUT=arg('out','.'),RL=arg('rl','123456');
fs.mkdirSync(OUT,{recursive:true});
const s=http.createServer((q,r)=>{const f=D+q.url.split('?')[0].replace(/\/$/,'/index.html');if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html'});fs.createReadStream(f).pipe(r);}).listen(0,async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});let errs=0;p.on('pageerror',x=>{errs++;console.log('ERR',x.message);});await p.route(u=>u.hostname!=='localhost',r=>r.abort());
    await p.addInitScript(()=>{let q=[],i=0,t=1000,sd=1;performance.now=()=>t;Math.random=()=>(sd=(sd*16807)%2147483647)/2147483647;window.requestAnimationFrame=f=>{q.push(f);return ++i;};window.__step=d=>{t+=d||16;const r=q;q=[];r.forEach(f=>f(t));};});
    await p.goto('http://localhost:'+s.address().port+'/?gov=0&tier=high&rl='+RL,{timeout:100000});await p.waitForFunction(()=>document.getElementById('loading').hidden,null,{timeout:60000});
    await p.addStyleTag({content:'#app>*:not(#scene),body>*:not(#app){visibility:hidden!important}#app>*:not(#scene) *{visibility:hidden!important}'});
    const click=x=>p.evaluate(x=>document.querySelector(x).click(),x);
    const shot=async n=>{await p.evaluate(()=>{for(let i=0;i<12;i++)__step(400);});await p.locator('#scene').screenshot({path:path.join(OUT,'room-'+n+'.png')});};
    await p.evaluate(()=>{__step();if(__realism.settle&&__realism.ctx())__realism.settle();});
    await click('[data-room]');await shot('booth-outside');await click('#rIn');await shot('booth-inside');await click('#rBack');await click('#lightBtn');await shot('votive');
    console.log('rooms rl='+RL,errs?'errors '+errs:'no errors');if(errs)process.exitCode=1;
  }finally{await b.close();s.close();}
});
