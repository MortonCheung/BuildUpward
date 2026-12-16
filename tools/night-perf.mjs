// Run only against disposable snapshots. No production hooks, no existing dev server.
import { chromium } from '@playwright/test'
import { build, createServer, preview } from 'vite'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync, symlinkSync, cpSync,existsSync } from 'node:fs'
import { randomUUID,createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const mode=process.argv[2]??'base'
assert(['base','current','soak','audit','audio','final'].includes(mode))
const old=mode==='base'||mode==='audio'
const viewport={width:1440,height:900}
const run=(cmd,...args)=>execFileSync(cmd,args,{encoding:'utf8'}).trim()
assert.equal(run('git','rev-parse','--show-toplevel'),process.cwd())
assert.equal(JSON.parse(readFileSync('package.json')).name,'build-upward')
assert(!process.cwd().includes('/Test/'))
const head=run('git','rev-parse',old?'6ebc1ca':'HEAD')
const token=head+'-'+randomUUID()
const report={mode,head,viewport,dpr:1,machine:run('sysctl','-n','machdep.cpu.brand_string'),os:run('sw_vers','-productVersion'),started:new Date().toISOString(),cases:[]}
const root=mkdtempSync(join(tmpdir(),'upward-night-'))
const round=n=>Math.round(n*100)/100
mkdirSync('reports',{recursive:true})
const save=()=>writeFileSync('reports/night-'+mode+'.json',JSON.stringify(report,null,2)+'\n')

function probes(){
  let active=false,last=0
  const samples=[],tasks=[],tick={draws:0,submits:0,cpu:0,update:0,render:0}
  const textures=new WeakMap(),state=new WeakMap()
  let textureCount=0,pixels=0,buffers=0,peakPixels=0,peakParticles=0
  function resetTick(){tick.draws=tick.submits=tick.cpu=tick.update=tick.render=0}
  for(const api of [WebGLRenderingContext,WebGL2RenderingContext]){
    // Displayed pixels only. Do not keep handles alive.
    const proto=api.prototype
    for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements','createBuffer','deleteBuffer','bufferData','bufferSubData','createTexture','deleteTexture','bindTexture','activeTexture','texStorage2D','texImage2D']){
      const fn=proto[name]
      if(!fn)continue
      proto[name]=function(...a){
        const result=fn.apply(this,a)
        if(name.startsWith('draw'))tick.draws++
        else if(name.startsWith('buffer'))tick.submits++
        else if(name==='createBuffer'&&result)buffers++
        else if(name==='deleteBuffer'&&a[0])buffers--
        else if(name==='createTexture'&&result){textures.set(result,0);textureCount++}
        else if(name==='deleteTexture'&&textures.has(a[0])){
          pixels-=textures.get(a[0]);textures.delete(a[0]);textureCount--
        }else{
          let unit=state.get(this)
          if(!unit){unit={id:this.TEXTURE0,bound:[]};state.set(this,unit)}
          if(name==='activeTexture')unit.id=a[0]
          if(a[0]!==this.TEXTURE_2D)return result
          if(name==='bindTexture')unit.bound[unit.id-this.TEXTURE0]=a[1]
          if(name==='texStorage2D'||(name==='texImage2D'&&a[1]===0)){
            const tex=unit.bound[unit.id-this.TEXTURE0]
            const area=a.length===6?a[5]?.width*a[5]?.height:a[3]*a[4]
            if(textures.has(tex)&&Number.isFinite(area)){
              pixels+=area-textures.get(tex)
              textures.set(tex,area)
              peakPixels=Math.max(peakPixels,pixels)
            }
          }
        }
        return result
      }
    }
  }
  const next=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>next(t=>{
    const begin=performance.now()
    try{return fn(t)}finally{tick.cpu+=performance.now()-begin}
  })
  new PerformanceObserver(list=>{
    if(active)for(const entry of list.getEntries())tasks.push(entry.duration)
  }).observe({type:'longtask'})
  function collect(t){
    if(last&&active)samples.push([t-last,tick.cpu,tick.update,tick.render,tick.draws,tick.submits])
    resetTick()
    last=t
    next(collect)
  }
  next(collect)
  window.__night={
    wrap(object,key,field){
      const fn=object[key]
      if(!fn)throw Error('missing method '+key)
      object[key]=function(...args){
        const start=performance.now()
        try{return fn.apply(this,args)}finally{tick[field]+=performance.now()-start}
      }
    },
    pool(motes){
      peakParticles=Math.max(peakParticles,motes?.length??0)
    },
    start(){samples.length=tasks.length=0;active=true},
    stop(){active=false;return {samples,tasks}},
    snapshot(){
      const canvas=document.querySelector('canvas')
      return {textureCount,pixels,peakPixels,buffers,peakParticles,nodes:document.querySelectorAll('*').length,
        canvases:document.querySelectorAll('canvas').length,canvas:canvas?[canvas.width,canvas.height]:null,stats:window.__bu?.stats?.()??null,
        state:{...document.querySelector('[data-testid=game]')?.dataset}}
    }
  }
}
function metrics({samples,tasks}){
  function percentiles(series){
    const ordered=[...series].sort((a,b)=>a-b)
    const p=q=>round(ordered[Math.ceil(q*ordered.length)-1]??0)
    return {p50:p(.5),p95:p(.95),p99:p(.99),max:p(1)}
  }
  const values=i=>samples.map(s=>s[i])
  const sum=arr=>arr.reduce((acc,n)=>acc+n,0)
  const ms=values(0),r=percentiles(ms),draws=values(4).filter(Boolean)
  return {
    frames:samples.length,interval:r,over33:ms.filter(x=>x>33.5).length,over50:ms.filter(x=>x>50).length,
    missedEstimate:sum(ms.map(t=>Math.max(0,Math.round(t/(r.p50||16.67))-1))),
    rafCpu:percentiles(values(1)),logic:percentiles(values(2)),render:percentiles(values(3)),
    rendered:draws.length,draws:percentiles(draws),averageDraws:round(sum(draws)/(draws.length||1)),
    bufferSubmissions:sum(values(5)),longTasks:tasks.map(round)
  }
}

async function measure(label,url,play){
 const browser=await chromium.launch({channel:'chromium'})
 try{
  report.browser=browser.version()
  const sys=await browser.newBrowserCDPSession()
  report.gpu=(await sys.send('SystemInfo.getInfo')).gpu.auxAttributes?.glRenderer
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  page.setDefaultTimeout(10000)
  const c=await page.context().newCDPSession(page)
  const result={label,errors:[]}
  page.on('pageerror',e=>result.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text())})
  page.on('response',r=>{if(r.status()>=400)result.errors.push(r.status()+' '+r.url())})
  await page.addInitScript(probes)
  if(mode==='audio')await page.addInitScript(label=>{
    const Original=window.AudioContext
    const times={ctorMs:null,pointerMs:null,start:null}
    window.__audioTimes=times
    window.AudioContext=label==='off'?undefined:class extends Original{
      constructor(...args){
        const t=performance.now()
        super(...args)
        times.ctorMs=performance.now()-t
      }
    }
    window.addEventListener('pointerdown',()=>{times.start=performance.now()},{capture:true,once:true})
    window.addEventListener('pointerdown',()=>{times.pointerMs=performance.now()-times.start},{once:true})
  },label)
  await page.goto(url)
  assert.equal(await page.locator('meta[name=upward-run]').getAttribute('content'),token)
  if(!old)assert.equal(await page.locator('meta[name=build-upward]').getAttribute('content'),'BU-night-02:'+process.cwd())
  const game=page.getByTestId('game'),lift=page.getByTestId('lift')
  const phase=(p)=>page.waitForFunction(arg=>document.querySelector('[data-testid=game]')?.dataset.phase===arg,p,{timeout:15000})
  const begin=()=>page.evaluate(()=>window.__night.start())
  const end=async()=>metrics(await page.evaluate(()=>window.__night.stop()))
  if(play)await phase('idle')
  if(label==='pixi')await page.waitForSelector('canvas')
  const snapshot=async()=>{
    const {processInfo}=await sys.send('SystemInfo.getProcessInfo')
    const groups={}
    const ps=run('ps','-o','pid=,rss=','-p',processInfo.map(p=>p.id).join(','))
    for(const row of ps.split('\n')){
      const [id,rss]=row.trim().split(/\s+/).map(Number)
      const type=processInfo.find(p=>p.id===id).type
      groups[type]=(groups[type]??0)+rss/1024
    }
    const {usedSize}=await c.send('Runtime.getHeapUsage')
    return {rss:round(Object.values(groups).reduce((s,n)=>s+n,0)),processes:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,round(v)])),heap:round(usedSize/1048576),...await page.evaluate(()=>window.__night.snapshot())}
  }
  const gc=async()=>{await c.send('HeapProfiler.collectGarbage');return snapshot()}
  await page.waitForTimeout(1400)
  await begin()
  await page.waitForTimeout(1200)
  result.idleFrames=await end()
  result.idle=await snapshot()
  if(play){
    assert.deepEqual(result.idle.canvas,[1440,900])
    const n=Number(new URL(url).searchParams.get('stress'))
    if(n)assert.equal(result.idle.state.height,String(n))
  }
  const pull=async(distance=viewport.height)=>{
    const box=await lift.boundingBox()
    assert(box)
    const x=box.x+box.width/2
    await page.mouse.move(x,box.y+box.height/2)
    await page.mouse.down()
    await page.mouse.move(x,Math.min(viewport.height-5,box.y+box.height/2+distance),{steps:8})
    await page.mouse.up()
    await phase('up')
  }
  if(play==='audio'){
    if(label==='warm')await page.evaluate(()=>{
      const C=window.AudioContext
      const ctx=new C()
      window.AudioContext=class extends C{constructor(){return ctx}}
    })
    await begin()
    await pull()
    await phase('idle')
    result.play=await end()
    result.audioTimes=await page.evaluate(()=>window.__audioTimes)
    result.end=await snapshot()
  }
  if(play==='manual'){
    await begin()
    for(let i=0;i<2;i++){
      await pull()
      await phase('down')
      await phase('idle')
      await page.waitForTimeout(340)
    }
    result.play=await end()
    result.end=await snapshot()
  }
  if(play==='soak'||play==='audit'){
    await exercise({play,page,game,phase,pull,result,begin,end,snapshot,gc})
  }
  result.gc=await gc()
  report.cases.push(result)
  save()
  console.log(label,result.idle.rss,result.gc.heap,result.play??result.idleFrames,result.errors)
  assert.deepEqual(result.errors,[])
 }finally{await browser.close()}
}
async function exercise({play,page,game,phase,pull,result,begin,end,snapshot,gc}){
  const read=(key)=>game.getAttribute('data-'+key)
  const wait=(key,value)=>page.waitForFunction(([k,v])=>document.querySelector('[data-testid=game]')?.dataset[k]===String(v),[key,value])
  const click=(name)=>page.getByTestId(name).click()
  async function visit(i){
    await click('overview')
    await wait('view','L2')
    await wait('moving',false)
    await click('site-'+i)
    await wait('selected',i)
    await wait('moving',false)
  }
  const hover=async()=>page.mouse.move(viewport.width*.5275,viewport.height*.70)
  async function zoom(){
    await hover()
    for(const d of [440,420,-180,110,-240]){
      await page.mouse.wheel(0,d)
      await page.waitForTimeout(90)
    }
    await click('reset')
    await page.waitForTimeout(420)
  }
  async function chain(n){
    await pull()
    for(let i=1;i<=n;i++){
      await wait('qte',true)
      const b=await page.getByTestId('base').boundingBox()
      assert(b)
      await page.mouse.click(b.x+b.width/2,b.y+b.height/2)
      await wait('combo',i)
      await phase('up')
    }
    await phase('idle')
    await wait('combo',0)
  }
  const upgrade=async()=>{
    for(const index of [2,1,0]){
      const btn=page.getByTestId('upgrade-'+index)
      if(await btn.isEnabled())await btn.click()
    }
  }
  result.series=[]
  const start=Date.now()
  const record=async(name)=>{
    const timing=await end()
    const memory=await snapshot()
    const afterGC=await gc()
    const point={name,seconds:round((Date.now()-start)/1000),timing,memory,afterGC}
    result.series.push(point)
    console.log(name,point.seconds,afterGC.heap,afterGC.state.flight,afterGC.state.delivered,afterGC.stats.objects,timing.rafCpu.p95)
    await begin()
  }
  await begin()
  await zoom()
  await visit(1)
  await click('crew')
  await wait('auto',true)
  await visit(0)
  await chain(5)
  await record('crew + zoom + QTE × 5')
  await upgrade()
  const soak=play==='soak'
  // All launches use actual mouse events. No writes to in-page game state.
  let switches=4,wheels=5
  const rounds=soak?100:20
  for(let i=7;i<=rounds;i++){
    const delivered=await read('delivered')==='true'
    if(!delivered)await upgrade()
    await pull(delivered?18:viewport.height)
    await phase('idle')
    if(i%4===0||i===rounds){
      await zoom()
      wheels+=5
      await visit(1)
      if(i===8)result.other=await snapshot()
      await visit(0)
      switches+=4
    }
    if(i%10===0||i===rounds){
      await page.waitForTimeout(800)
      await record('round '+i)
    }
  }
  result.switches=switches
  result.wheels=wheels
  result.end=await snapshot()
  assert.equal(result.end.state.delivered,'true')
  assert.equal(result.end.state.flight,String(rounds))
  assert.equal(result.other.state.auto,'true')
  assert(+result.other.state.height>0)
  assert.equal(result.end.canvases,1)
  await end()
  await page.reload()
  await phase('idle')
  await page.waitForTimeout(1200)
  result.reloaded=await gc()
  assert.equal(result.reloaded.canvases,1)
}


async function launch(dev,cases){
 const config={root,logLevel:'error',cacheDir:join(root,'.vite-cache')}
 const options={host:'127.0.0.1',port:old?5982:5983,strictPort:true}
 let server
 if(dev){
   server=await createServer({...config,server:options})
   await server.listen()
 }else{
   await build(config)
   server=await preview({...config,preview:options})
 }
 try{
   const base=server.resolvedUrls.local[0]
   assert.equal(base,'http://127.0.0.1:'+options.port+'/')
   for(const [label,query,play] of cases)await measure(label,base+query,play)
 }finally{await server.close()}
}
function patch(file,fn){
 const p=join(root,file)
 writeFileSync(p,fn(readFileSync(p,'utf8')))
}
try{
 const files=['src','index.html','package.json','vite.config.ts','tsconfig.json']
 if(old){
   const archive=execFileSync('git',['archive',head,...files])
   execFileSync('tar',['-x','-C',root],{input:archive})
 }else{
   for(const name of files)cpSync(name,join(root,name),{recursive:true})
   if(existsSync('public'))cpSync('public',join(root,'public'),{recursive:true})
 }
 symlinkSync(resolve('node_modules'),join(root,'node_modules'))
 report.entrySha=createHash('sha256').update(readFileSync(join(root,'src/main.tsx'))).digest('hex')
 patch('index.html',s=>s.replace('<head>','<head><meta name="upward-run" content="'+token+'">'))
 patch('src/core/game.ts',s=>s+"\nwindow.__night.wrap(Game.prototype,'tick','update')\n")
 patch('src/scene.ts',s=>s+"\nwindow.__night.wrap(Application.prototype,'render','render')\n")
 if(old)patch('src/render/feedback.ts',s=>s.replace(/(step\(frame:[^\n]+\{)/,'$1\nwindow.__night.pool(this.motes)\n'))
 if(mode==='audio')await launch(false,['on','off','warm'].map(label=>[label,'?seed=41','audio']))
 else if(mode==='soak'||mode==='audit')await launch(false,[[mode,'?seed=41',mode]])
 else {
   await launch(false,[
     ['prod36','?seed=41&stress=36','manual'],
     ['prod','?seed=41','manual'],
     ['thousand','?seed=41&stress=1000','static'],
     ['million','?seed=41&stress=1000000','static']
   ])
   await launch(true,[['dev36','?seed=41&stress=36','manual']])
   if(old){
     patch('src/main.tsx',()=>`if(location.search==='?pixi'){
       const {Application}=await import('pixi.js')
       const app=new Application()
       await app.init({width:innerWidth,height:innerHeight,resolution:1,autoStart:false,autoDensity:true,antialias:false,preference:'webgl'})
       document.body.append(app.canvas);app.render();window.app=app
     }`)
     await launch(false,[['blank',''],['pixi','?pixi']])
   }
 }
}finally{rmSync(root,{recursive:true,force:true})}
