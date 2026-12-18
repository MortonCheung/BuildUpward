// Offline, manually invoked only. No writes to the source checkouts.
import { rolldown } from 'rolldown'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
const base = process.env.BU_GAMEDEV || process.env.HOME + '/Desktop/Skills/gamedev'
const fx = base + '/vfx/pixelfx',
  xl = base + '/pixel/xprite-lighter'
for (const [p, key] of [
  [fx, '5294518'],
  [xl, '9324f3f'],
]) {
  const git = (...cmd) => execFileSync('git', ['-C', p, ...cmd], { encoding: 'utf8' }).trim()
  assert(git('rev-parse', 'HEAD').startsWith(key), 'Review updated sources first')
  assert.equal(git('status', '--porcelain', '--', 'src', 'tools/lib/png.mjs'), '')
}
const { encodePNG } = await import(fx + '/tools/lib/png.mjs')
const bundle = await rolldown({ input: xl + '/src/index.ts' })
const { output } = await bundle.generate({ format: 'es' })
await bundle.close()
const x = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'))
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const out = 'reports/revision/R07/light'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ channel: 'chromium' })
try {
  const p = await b.newPage()
  const pixels = await p.evaluate(
    async (src) => {
      const i = new Image()
      i.src = src
      await i.decode()
      const cv = document.createElement('canvas')
      cv.width = i.width
      cv.height = i.height
      const c = cv.getContext('2d')
      c.drawImage(i, 0, 0)
      return Array.from(c.getImageData(0, 0, 48, 36).data)
    },
    'data:image/png;base64,' + readFileSync('src/render/skins/quarry/home.car.png').toString('base64'),
  )
  const data = new Uint8ClampedArray(pixels)
  const normal = x.generateNormalMap({ width: 48, height: 36, data }, { preset: 'architecture' })
  const emit = new Uint8ClampedArray(data.length),
    key = new Uint8ClampedArray(data.length)
  for (let i = 0; i < data.length; i += 4) {
    const n = normal.data
    const dot = (-n[i] * 0.55 - n[i + 1] * 0.72 + n[i + 2] * 0.42 + 128 * (0.55 + 0.72 - 0.42)) / 127
    const lamp = data[i] > 220 && data[i + 1] > 205
    if (lamp) emit.set([255, 229, 157, data[i + 3]], i)
    key.set(
      [
        ...(lamp ? [255, 242, 183] : dot > 0.42 ? [255, 226, 166] : [8, 18, 45]),
        data[i + 3] * (lamp ? 0.85 : Math.min(0.56, Math.abs(dot - 0.42) * 0.64)),
      ],
      i,
    )
  }
  for (const [name, map] of Object.entries({ normal: normal.data, emissive: emit, key })) {
    const png = encodePNG(48, 36, map)
    writeFileSync(out + '/' + name + '.png', png)
    if (name === 'key') writeFileSync('src/render/skins/quarry/cab.key.png', png)
  }
} finally {
  await b.close()
}
