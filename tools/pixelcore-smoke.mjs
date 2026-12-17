import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const root = join(homedir(), 'Desktop/Skills/gamedev/art-lab/pixelcore')
assert.equal(execFileSync('git', ['-C', root, 'rev-parse', '--short=7', 'HEAD']).toString().trim(), 'd6ed15e')
assert.equal(execFileSync('git', ['-C', root, 'status', '--porcelain']).length, 0)
const dir = join(mkdtempSync(join(tmpdir(), 'bu-')), 'test'),
  out = 'reports/revision/tools/pixelcore'
mkdirSync(out, { recursive: true })
execFileSync(process.execPath, [
  root + '/skills/pixelcore/scripts/new-project.mjs',
  dir,
  '--kind',
  'still',
  '--size',
  '128x96',
])
const plan = JSON.parse(readFileSync(dir + '/plan.json'))
plan.seed = 41
const ramps = {
  iron: [0x0b1624, 0x1e3046, 0x435d70, 0x7593a4, 0xc2e9eb],
  amber: [0x542414, 0xad4619, 0xf58e21, 0xffc745, 0xfff8bd],
}
plan.palette = { ramps, colors: Object.values(ramps).flat() }
plan.shapes = []
function rect(id, x, y, w, h, body = 2, ramp = 'iron', plane = 'play', role = 'mass') {
  plan.shapes.push({
    id,
    plane,
    role,
    shape: { box: [x / 128, y / 96, w / 128, h / 96] },
    form: { kind: 'flat' },
    material: { ramp, body, cast: 'none' },
    tone: ramps[ramp][body],
  })
}
rect('wall', 0, 0, 128, 96, 0, 'iron', 'bg1')
for (const x of [19, 103]) rect('rail' + x, x, 0, 6, 96, 2)
rect('frame', 29, 21, 70, 56, 1)
rect('steel', 32, 24, 64, 48, 2, 'amber')
rect('door', 37, 31, 54, 41, 0)
for (const x of [39, 65]) {
  rect('leaf' + x, x, 33, 24, 39)
  rect('window' + x, x + 4, 37, 16, 16, 0)
  rect('bar' + x, x + 4, 58, 16, 2, 3)
}
rect('ledge', 26, 72, 76, 7, 3)
rect('lamp', 56, 25, 16, 4, 4, 'amber', 'play', 'light')
plan.light.lamps = [{ plane: 'play', x: 0.5, y: 27 / 96, color: 0xffc058, radius: 0.44 }]
plan.regions = []
for (const path of [dir, out]) writeFileSync(path + '/plan.json', JSON.stringify(plan, null, 2) + '\n')
const browser = await chromium.launch({ channel: 'chromium' })
try {
  const p = await browser.newPage({ viewport: { width: 512, height: 384 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url())
    if (u.origin !== 'http://pixelcore.test' || !/^\/[\w./-]+\.(js|html|json)$/.test(u.pathname))
      return r.abort()
    return r.fulfill({ path: dir + u.pathname })
  })
  for (const view of ['final', 'light', 'albedo', 'final']) {
    await p.goto('http://pixelcore.test/index.html?paused=1&forms=1&seed=41&view=' + view)
    await p.waitForFunction(() => window.__px || document.querySelector('#err').textContent, undefined, {
      timeout: 8000,
    })
    assert.equal(await p.locator('#err').textContent(), '')
    await p.waitForTimeout(200)
    const file = out + '/' + view + '.png',
      buf = await p.screenshot()
    if (view === 'final' && plan.captured) assert.ok(readFileSync(file).equals(buf))
    writeFileSync(file, buf)
    if (view === 'final') plan.captured = true
  }
  assert.deepEqual(errors, [])
  assert.ok(!readFileSync(out + '/albedo.png').equals(readFileSync(out + '/final.png')))
} finally {
  await browser.close()
}
