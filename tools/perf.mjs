// Run from the project root. Keep measurement code out of the shipped bundle.
import { chromium } from '@playwright/test'
import { build, createServer, preview } from 'vite'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const mode = process.argv[2] ?? 'base'
const old = mode === 'base'
const root = mkdtempSync(join(tmpdir(), 'upward-perf-'))
const viewport = { width: 1440, height: 900 }
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8' }).trim()
const report = {
  mode,
  viewport,
  dpr: 1,
  chip: run('sysctl', '-n', 'machdep.cpu.brand_string'),
  os: run('sw_vers', '-productVersion'),
  cases: [],
}
const round = (n) => Math.round(n * 100) / 100
mkdirSync('reports', { recursive: true })
const save = () => writeFileSync('reports/perf-' + mode + '.json', JSON.stringify(report, null, 2) + '\n')

// Count command submissions. Explicit create/delete balance is an upper estimate
// (the browser can free objects without an explicit delete). No GL handles retained.
function probes() {
  const counters = { draw: 0, texture: 0, buffer: 0, submit: 0 }
  const samples = [],
    tasks = []
  let previous,
    active = false
  for (const api of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const [op, field, delta] of [
      ...[
        'drawArrays',
        'drawElements',
        'drawArraysInstanced',
        'drawElementsInstanced',
        'drawRangeElements',
      ].map((op) => [op, 'draw', 1]),
      ['createTexture', 'texture', 1],
      ['deleteTexture', 'texture', -1],
      ['createBuffer', 'buffer', 1],
      ['deleteBuffer', 'buffer', -1],
      ['bufferData', 'submit', 1],
      ['bufferSubData', 'submit', 1],
    ]) {
      const fn = api.prototype[op]
      if (!fn) continue
      api.prototype[op] = function (...args) {
        if (delta > 0 || args[0]) counters[field] += delta
        return fn.apply(this, args)
      }
    }
  }
  new PerformanceObserver((list) => {
    if (active) for (const e of list.getEntries()) tasks.push(e.duration)
  }).observe({ type: 'longtask' })
  function frame(now) {
    if (active && previous !== undefined) samples.push([now - previous, counters.draw, counters.submit])
    previous = now
    counters.draw = 0
    counters.submit = 0
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  window.__perf = {
    start() {
      samples.length = tasks.length = 0
      active = true
    },
    stop() {
      active = false
      return { samples, tasks }
    },
    data() {
      const canvas = document.querySelector('canvas')
      return {
        texture: counters.texture,
        buffer: counters.buffer,
        canvas: canvas ? [canvas.width, canvas.height] : null,
        nodes: document.querySelectorAll('*').length,
        stats: window.__bu?.stats?.() ?? window.__old?.() ?? null,
      }
    },
  }
}

function metrics({ samples, tasks }) {
  const ms = samples.map((i) => i[0]).sort((a, b) => a - b)
  const draws = samples
    .map((i) => i[1])
    .filter(Boolean)
    .sort((a, b) => a - b)
  const p = (a, q) => round(a[Math.ceil(a.length * q) - 1] ?? 0)
  const avg = (a) => round(a.reduce((sum, i) => sum + i, 0) / (a.length || 1))
  return {
    frames: ms.length,
    avg: avg(ms),
    p50: p(ms, 0.5),
    p95: p(ms, 0.95),
    p99: p(ms, 0.99),
    max: p(ms, 1),
    over33: ms.filter((x) => x > 33.5).length,
    over50: ms.filter((x) => x > 50).length,
    longTasks: tasks.map(round),
    rendered: draws.length,
    drawAvg: avg(draws),
    drawMax: p(draws, 1),
    bufferSubmissions: samples.reduce((sum, i) => sum + i[2], 0),
  }
}
async function measure(label, url, play = false) {
  const browser = await chromium.launch({ channel: 'chromium' })
  try {
    const b = await browser.newBrowserCDPSession()
    const info = await b.send('SystemInfo.getInfo')
    report.gpu = info.gpu.auxAttributes?.glRenderer
    report.browser = browser.version()
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
    const c = await page.context().newCDPSession(page)
    const result = { label, errors: [] }
    page.on('pageerror', (e) => result.errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') result.errors.push(msg.text())
    })
    await page.addInitScript(probes)
    await page.goto(url)
    const lift = page.getByTestId('lift')
    if (play) await lift.waitFor({ state: 'visible', timeout: 6000 })
    if (label === 'pixi') await page.waitForSelector('canvas')
    async function snapshot() {
      const { processInfo } = await b.send('SystemInfo.getProcessInfo')
      const groups = {}
      const rows = run('ps', '-o', 'pid=,rss=', '-p', processInfo.map((p) => p.id).join(',')).split('\n')
      for (const row of rows) {
        const [pid, rss] = row.trim().split(/\s+/).map(Number)
        const type = processInfo.find((p) => p.id === pid).type
        groups[type] = (groups[type] ?? 0) + rss / 1024
      }
      const { usedSize, totalSize } = await c.send('Runtime.getHeapUsage')
      const data = await page.evaluate(() => window.__perf.data())
      return {
        rss: round(Object.values(groups).reduce((a, b) => a + b, 0)),
        processes: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, round(v)])),
        heap: round(usedSize / 1048576),
        heapCapacity: round(totalSize / 1048576),
        ...data,
      }
    }
    const begin = () => page.evaluate(() => window.__perf.start())
    const end = async () => metrics(await page.evaluate(() => window.__perf.stop()))
    await page.waitForTimeout(1400)
    await begin()
    await page.waitForTimeout(1200)
    result.idleFrames = await end()
    result.idle = await snapshot()
    const phase = (key) =>
      page.waitForFunction(
        (k) => document.querySelector('[data-testid="game"]').dataset.phase === k,
        key,
        { timeout: 7000 },
      )
    const pull = async () => {
      const box = await lift.boundingBox(),
        x = box.x + box.width / 2
      await page.mouse.move(x, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(x, viewport.height - 4, { steps: 7 })
      await page.mouse.up()
      await phase('up')
    }
    if (play === true) {
      await begin()
      for (let i = 0; i < 2; i++) {
        await pull()
        if (i === 0) result.ascending = await snapshot()
        await phase('down')
        await phase('idle')
        await page.waitForTimeout(340)
      }
      result.playFrames = await end()
      result.end = await snapshot()
    }
    if (play === 'soak') {
      // The first site remains under manual control. The second works with the crew.
      const click = (key) => page.getByTestId(key).click({ timeout: 5000 })
      async function visit(index) {
        await click('overview')
        await page.waitForTimeout(580)
        await click('site-' + index)
        await page.waitForTimeout(600)
      }
      await visit(1)
      await click('crew')
      await visit(0)
      result.series = []
      const started = Date.now()
      for (let group = 0; group < 5; group++) {
        await begin()
        for (let i = 0; i < 4; i++) {
          await phase('idle')
          await pull()
          await phase('down')
          await phase('idle')
          await visit(1)
          await visit(0)
        }
        const timing = await end()
        const memory = await snapshot()
        await c.send('HeapProfiler.collectGarbage')
        const afterGC = await snapshot()
        const point = {
          seconds: round((Date.now() - started) / 1000),
          launches: 4 * (group + 1),
          switches: 16 * (group + 1) + 4,
          timing,
          memory,
          afterGC,
        }
        result.series.push(point)
        console.log(label, point.seconds, point.launches, afterGC.heap, afterGC.stats)
      }
    }
    await c.send('HeapProfiler.collectGarbage')
    result.afterGC = await snapshot()
    report.cases.push(result)
    save()
    console.log(
      label,
      result.idle.rss,
      result.afterGC.heap,
      result.playFrames ?? result.idleFrames,
      result.errors,
    )
  } finally {
    await browser.close()
  }
}

async function launch(dev, labels) {
  const base = { root, logLevel: 'error', cacheDir: join(root, '.vite-cache') }
  const options = { host: '127.0.0.1', port: old ? 5972 : 5973, strictPort: true }
  let server
  if (dev) {
    server = await createServer({ ...base, server: options })
    await server.listen()
  } else {
    await build(base)
    server = await preview({ ...base, preview: options })
  }
  const url = server.resolvedUrls.local[0]
  try {
    for (const [label, query, play] of labels) await measure(label, url + query, play)
  } finally {
    await server.close()
  }
}

try {
  if (old) {
    const archive = execFileSync('git', [
      'archive',
      '7142835',
      'src',
      'index.html',
      'package.json',
      'vite.config.ts',
      'tsconfig.json',
    ])
    execFileSync('tar', ['-x', '-C', root], { input: archive })
  } else {
    for (const name of ['src', 'index.html', 'package.json', 'vite.config.ts', 'tsconfig.json']) {
      execFileSync('cp', ['-R', name, root])
    }
  }
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'))
  if (old) {
    // In a disposable archive only. Preserve mechanics, change starting heights only for stress.
    const patch = (file, fn) => {
      const path = join(root, file)
      writeFileSync(path, fn(readFileSync(path, 'utf8')))
    }
    patch('src/core/config.ts', (s) =>
      s
        .replace('[0, 2, 4, 6]', "location.search==='?stress=36'?[0,12,24,36]:[0,2,4,6]")
        .replace('initialPower: 8', "initialPower:location.search==='?stress=36'?36:8"),
    )
    patch('src/scene.ts', (s) =>
      s
        .replace(
          'let previous =',
          `let builds=0
    window.__old=()=>({objects:app.stage.children.length,staticBuilds:builds,hud:window.__hud})
    let previous =`,
        )
        .replace('g.clear()', 'builds++;g.clear()'),
    )
    patch('src/main.tsx', (s) =>
      s.replace('function HUD() {', 'function HUD() {window.__hud=(window.__hud||0)+1;'),
    )
    await launch(false, [
      ['prod36', '?stress=36', true],
      ['prod', '', true],
    ])
    await launch(true, [['dev36', '?stress=36', true]])
    patch(
      'src/main.tsx',
      () => `if(location.search==='?pixi'){
      const {Application}=await import('pixi.js')
      const app=new Application()
      await app.init({width:innerWidth,height:innerHeight,autoStart:false,backgroundAlpha:0,resolution:1,autoDensity:true,antialias:true})
      document.body.append(app.canvas);app.render();window.app=app
   }`,
    )
    await launch(false, [
      ['blank', ''],
      ['pixi', '?pixi'],
    ])
  } else {
    if (mode === 'soak') await launch(false, [['soak', '', 'soak']])
    else
      await launch(false, [
        ['prod36', '?stress=36', true],
        ['prod', '', true],
        ['thousand', '?stress=1000', 'static'],
        ['million', '?stress=1000000', 'static'],
      ])
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
