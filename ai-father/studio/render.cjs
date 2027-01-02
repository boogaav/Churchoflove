#!/usr/bin/env node
/* Renders a reel inside the Church of Love chapel.
   node render.cjs --app APP_DIST --reel reels/01.json --out reel.mp4 [--audio voice.wav] [--jobs 4]
   node render.cjs --app APP_DIST --reel reels/01.json --out stills/ --stills 1,5.5,9     (review frames only)
   APP_DIST is a folder with the app's index.html. Needs playwright and ffmpeg. Runs offline. */
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os'),{spawn,execFileSync}=require('child_process'),{chromium}=require('playwright');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const APP=path.resolve(arg('app','')),reel=JSON.parse(fs.readFileSync(arg('reel'))),OUT=path.resolve(arg('out')),FPS=reel.fps||24,W=1080,H=1920,JOBS=+arg('jobs',4);
if(!fs.existsSync(path.join(APP,'index.html')))throw new Error('--app must point to a folder with index.html');
// ---- timeline: every line gets its words spread over its speaking time ----
let t=reel.lead||.5;const lines=reel.lines.map(l=>{const ws=l.text.split(' '),len=w=>w.replace(/\W/g,'').length+1.6+(/[,.?!]$/.test(w)?4:0),sum=ws.reduce((a,w)=>a+len(w),0);
  const a=l.at==null?t:l.at,d=l.dur;let x=a;const words=ws.map(w=>{const s=x;x+=len(w)/sum*d;return {w,s,e:x-(/[,.?!]$/.test(w)?4/sum*d:0)};});t=a+d+(l.pause==null?.5:l.pause);return {...l,a,b:a+d,words};});
const DUR=reel.duration||t+(reel.tail||1);
let env=null;if(arg('audio')){const b=execFileSync('ffmpeg',['-v','error','-i',arg('audio'),'-ac','1','-ar','12000','-f','s16le','-'],{maxBuffer:1<<28});const n=12000/FPS,N=Math.floor(b.length/2/n);env=[];for(let i=0;i<N;i++){let s=0;for(let j=0;j<n;j++){const v=b.readInt16LE(2*Math.floor(i*n+j))/32768;s+=v*v;}env.push(Math.sqrt(s/n));}const top=[...env].sort((x,y)=>x-y)[Math.floor(N*.95)]||1;env=env.map(v=>Math.min(1,Math.max(0,v/top-.08)*1.05));}
const vowels=w=>Math.max(1,(w.toLowerCase().match(/[aeiouy]+/g)||[]).length);
function mouthAt(x){if(env)return env[Math.round(x*FPS)]||0;for(const l of lines)for(const w of l.words)if(x>=w.s&&x<w.e){const n=vowels(w.w),u=(x-w.s)/(w.e-w.s)*n,i=Math.floor(u);return (.45+.4*Math.abs(Math.sin(w.s*13+i*2.3)))*Math.sin((u-i)*Math.PI);}return 0;}
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function blinkAt(x){for(const b of reel.blinks||[1.4,4.3,7.1,7.4,10.6,13.9,17.2,20.1,22.8,23.1]){const d=Math.abs(x-b);if(d<.1)return 1-d/.1;}return 0;}
function track(k,x){const ks=(reel.tracks||{})[k];if(!ks)return 0;let p=ks[0];for(const q of ks){if(x<q[0])return p[1]+(q[1]-p[1])*ease((x-p[0])/(q[0]-p[0]));p=q;}return p[1];}
function poseAt(x){const m=mouthAt(x);return {t:x,mouth:m,blink:Math.max(blinkAt(x),track('eyesShut',x)),brow:track('brow',x)+m*.12,open:track('open',x),nod:track('nod',x)+m*.022+Math.sin(x*1.1)*.008,turn:track('turn',x)+Math.sin(x*.7)*.03,tilt:track('tilt',x)+Math.sin(x*.9+1)*.014,lean:track('lean',x),breath:Math.sin(x*1.7)};}
function camAt(x){let s=reel.shots[0];for(const q of reel.shots)if(x>=q.at)s=q;const i=reel.shots.indexOf(s),end=i+1<reel.shots.length?reel.shots[i+1].at:DUR,k=(x-s.at)/(end-s.at);return s.from.map((v,j)=>v+((s.to||s.from)[j]-v)*k);}
function capAt(x){const l=lines.filter(l=>x>=l.a-.05&&x<l.b+.35)[0];if(!l)return null;let i=0;l.words.forEach((w,j)=>{if(x>=w.s)i=j;});
  const g=[];let c=[];const flush=()=>{const n=Math.ceil(c.length/5);for(let k=0;k<n;k++)g.push(c.slice(Math.round(k*c.length/n),Math.round((k+1)*c.length/n)));c=[];};
  l.words.forEach((w,j)=>{c.push(j);if(/[.?!]$/.test(w.w)||/,$/.test(w.w)&&c.length>2)flush();});flush();   // even groups, never a lone word
  const q=g.find(z=>z.includes(i));return {words:q.map(j=>l.words[j].w),on:q.indexOf(i)};}
const stills=arg('stills')&&arg('stills').split(',').map(Number),N=Math.round(DUR*FPS);
if(!process.env.PART){
  if(stills){fs.mkdirSync(OUT,{recursive:true});}
  const tmp=stills?OUT:fs.mkdtempSync(path.join(os.tmpdir(),'reel-'));const t0=Date.now();
  Promise.all(Array.from({length:stills?Math.min(JOBS,stills.length):JOBS},(_,i)=>new Promise((ok,no)=>spawn(process.execPath,process.argv.slice(1),{stdio:'inherit',env:{...process.env,PART:i,PARTS:stills?Math.min(JOBS,stills.length):JOBS,TMPF:tmp}}).on('exit',c=>c?no(new Error('worker '+i+' failed')):ok())))).then(()=>{
    if(stills)return;const au=arg('audio');
    execFileSync('ffmpeg',['-y','-v','error','-framerate',FPS,'-i',path.join(tmp,'%05d.jpg'),...(au?['-i',au,'-af','apad','-c:a','aac','-b:a','160k','-shortest']:[]),'-c:v','libx264','-crf','19','-preset','medium','-pix_fmt','yuv420p','-metadata','comment=AI-generated animated character','-movflags','+faststart',OUT]);
    fs.rmSync(tmp,{recursive:true});console.log(path.basename(OUT),DUR.toFixed(1)+' s',N+' frames','rendered in',Math.round((Date.now()-t0)/1000)+' s');
  }).catch(e=>{console.error(e.message);process.exit(1);});
}else(async()=>{
  const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css'},srv=http.createServer((q,r)=>{let f=path.join(APP,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';if(!f.startsWith(APP)||!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
  await new Promise(k=>srv.listen(0,k));
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{const p=await b.newPage({viewport:{width:405,height:720}});let bad=null;p.on('pageerror',e=>bad=e.message);await p.route(u=>u.hostname!=='localhost',r=>r.abort());
    await p.addInitScript(()=>{let q=[],id=0,vt=1000,sd=1;performance.now=()=>vt;Math.random=()=>(sd=(sd*16807)%2147483647)/2147483647;window.requestAnimationFrame=f=>{q.push(f);return ++id;};window.__at=ms=>{vt=1000+ms;const r=q;q=[];r.forEach(f=>f(vt));};});
    await p.goto('http://localhost:'+srv.address().port+'/?gov=0&tier=high',{timeout:100000});await p.waitForFunction(()=>document.getElementById('loading').hidden,null,{timeout:60000});
    await p.addStyleTag({content:'#app{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important;transform:none!important}'});
    await p.evaluate(()=>{location.hash='front';});await p.waitForTimeout(300);
    await p.addScriptTag({path:path.join(__dirname,'puppet.js')});
    await p.evaluate(([W,H])=>{__at(0);if(!window.__realism||!__realism.ctx())throw new Error('this app build has no realism layer');__realism.settle();if(window.__ffU)__ffU.ffK.value=.95;const c=window.__c=__realism.ctx();window.__g=makeGabriel(c);c.renderer.setPixelRatio(W/405);
      const o=window.__o=document.createElement('canvas');o.width=W;o.height=H;window.__x=o.getContext('2d');
      window.__frame=(ms,cam,pose,cap,tag)=>{window.__camPose=cam;__g.set(pose);__at(ms);const s=document.getElementById('scene'),x=__x,k=Math.max(W/s.width,H/s.height);x.drawImage(s,(W-s.width*k)/2,(H-s.height*k)/2,s.width*k,s.height*k);
        x.textBaseline='middle';x.textAlign='left';x.font='800 34px Inter';const tw=x.measureText(tag).width;x.fillStyle='rgba(255,255,255,.94)';x.beginPath();x.roundRect(60,150,tw+52,66,33);x.fill();x.fillStyle='#0a1b4d';x.fillText(tag,86,185);
        if(cap){x.font='800 76px Inter';const sp=20,rows=[[]];let w=0;cap.words.forEach((s,i)=>{const m=x.measureText(s).width;if(w+m>840&&rows[rows.length-1].length){rows.push([]);w=0;}rows[rows.length-1].push([s,m,i]);w+=m+sp;});
          x.lineJoin='round';rows.forEach((r,j)=>{let q=(W-r.reduce((a,z)=>a+z[1]+sp,-sp))/2;const y=1470+(j-(rows.length-1)/2)*96;r.forEach(z=>{x.strokeStyle='rgba(8,12,40,.92)';x.lineWidth=18;x.strokeText(z[0],q,y);q+=z[1]+sp;});q=(W-r.reduce((a,z)=>a+z[1]+sp,-sp))/2;r.forEach(z=>{x.fillStyle=z[2]===cap.on?'#ffd24a':'#fff';x.fillText(z[0],q,y);q+=z[1]+sp;});});}
        return __o.toDataURL('image/jpeg',.93);};},[W,H]);
    const P=+process.env.PART,Q=+process.env.PARTS,list=stills?stills.filter((_,i)=>i%Q===P):Array.from({length:N},(_,i)=>i/FPS).slice(Math.floor(N*P/Q),Math.floor(N*(P+1)/Q));
    for(const x of list){const d=await p.evaluate(a=>__frame(...a),[x*1000,camAt(x),poseAt(x),capAt(x),reel.tag||'AI character']);if(bad)throw new Error(bad);
      fs.writeFileSync(path.join(process.env.TMPF,stills?'t'+x+'.jpg':String(Math.round(x*FPS)).padStart(5,'0')+'.jpg'),Buffer.from(d.split(',')[1],'base64'));}
  }catch(e){console.error(e.message);process.exitCode=1;}finally{await b.close();srv.close();}
})();
