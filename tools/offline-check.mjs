// No network fallback. Serve the exact release files at a nested path via Playwright.
import { chromium, webkit } from '@playwright/test'
import { build } from 'vite'
import { readFileSync, writeFileSync, existsSync, mkdtempSync, cpSync, rmSync, symlinkSync, readdirSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const out = 'reports/revision/R08/release'
const head = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const temp = mkdtempSync(join(tmpdir(), 'bu-offline-'))
const results = []
const base = 'http://127.0.0.1:5673/offline/build/'
try {
  for (const path of ['src','index.html','package.json','tsconfig.json','vite.config.ts'])
    cpSync(path,join(temp,path),{recursive:true,filter:f=>!f.endsWith('/skins')})
  symlinkSync(resolve('node_modules'),join(temp,'node_modules'))
  assert.ok(!existsSync(join(temp,'src/render/skins')))
  await build({root:temp,logLevel:'error'})
  for(const [name,engine] of Object.entries({chromium,webkit})) {
    const cached = process.env.HOME + '/Library/Caches/ms-playwright/webkit-2405/pw_run.sh'
    const executablePath = process.env.WEBKIT_PATH ??
      (!existsSync(webkit.executablePath()) && existsSync(cached) ? cached : undefined)
    const browser = await engine.launch(name === 'chromium' ? {channel:'chromium'} : {executablePath})
    try {
      for(const [label,folder] of [['release',resolve('dist')],['no-skins',join(temp,'dist')]]) {
        const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'})
        const paths=[], errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.route('**/*',async route=>{
          const url=route.request().url()
          if(!url.startsWith(base)) {
            errors.push('nonlocal request')
            return route.abort()
          }
          const key=url.slice(base.length).split('?')[0] || 'index.html'
          const file=resolve(folder,key)
          if(!file.startsWith(folder+sep) || !existsSync(file)) {
            errors.push('missing '+key)
            return route.abort()
          }
          paths.push(key)
          return route.fulfill({path:file})
        })
        page.setDefaultTimeout(10000)
        await page.goto(base+'?lab=1&final=1&stress=1000&stage=5&empty=1')
        await page.waitForSelector('main[data-height="6"]')
        assert.equal(await page.locator('meta[name=bu-head]').getAttribute('content'),head)
        assert.equal(await page.evaluate(()=>!!window.__bu),false)
        await page.keyboard.down('Space')
        await page.waitForSelector('main[data-charge="1"]')
        await page.keyboard.up('Space')
        await page.waitForSelector('main[data-phase=up]')
        await page.screenshot({path:out+'/'+name+'-'+label+'.jpg'})
        await page.waitForSelector('main[data-phase=idle]')
        const coins=Number(await page.locator('main').getAttribute('data-coins'))
        assert.ok(coins>0)
        assert.deepEqual(errors,[])
        results.push({name,label,coins,paths,errors})
        await page.close()
      }
    } finally {await browser.close()}
  }
  const checked=[]
  for (const file of readdirSync('dist',{recursive:true}).filter(f=>/\.(html|css|js)$/.test(f))) {
    const text=readFileSync('dist/'+file,'utf8')
    assert.ok(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|AKIA[A-Z0-9]{16}|sk-[a-zA-Z0-9_-]{32,}|ghp_[A-Za-z0-9]{36}|\/Users\/|localhost:5192/.test(text),file)
    checked.push(file)
  }
  writeFileSync(out+'/offline.json',JSON.stringify({head,base,checked,results},null,2))
} finally {rmSync(temp,{recursive:true,force:true})}
