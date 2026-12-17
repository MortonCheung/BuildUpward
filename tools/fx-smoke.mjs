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
const { createFrame, createFx, clearFrame, composite } = await import(fx + '/src/core/index.js')
const spark = await import(fx + '/src/fx/impacts/hit-spark.js')
const bundle = await rolldown({ input: xl + '/src/index.ts' })
const { output } = await bundle.generate({ format: 'es' })
await bundle.close()
const x = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'))
const dir = 'reports/revision/tools/fx/'
mkdirSync(dir, { recursive: true })
const image = (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) })
const save = (name, { width, height, data }) =>
  writeFileSync(dir + name + '.png', encodePNG(width, height, data))
const wall = image(64, 32),
  emission = image(64, 32)
for (let v = 0; v < 32; v++)
  for (let u = 0; u < 64; u++) {
    const a = u % 32,
      b = v % 32,
      i = (v * 64 + u) * 4
    const rim = Math.min(a, 31 - a, b, 31 - b)
    const signal = b >= 23 && b <= 24 && a >= 11 && a <= 20
    const glass = a > 5 && a < 26 && b > 5 && b < 20
    const color = signal
      ? [255, 213, 123]
      : rim === 0
        ? [18, 25, 43]
        : rim < 3
          ? [97, 133, 149]
          : glass
            ? a === 15 || a === 16 || b === 12
              ? [17, 36, 58]
              : [42, 82, 110]
            : [51, 65, 79]
    wall.data.set([...color, 255], i)
    if (signal) emission.data.set([...color, 255], i)
  }
const normal = x.generateNormalMap(wall, { preset: 'architecture' })
const mask = x.createLightMaskGenerator(wall).generate(x.defaultLightMaskOptions())
const prepared = x.prepareNormalMapLighting(wall, normal, mask)
const lit = x.renderPreparedNormalMapLighting(prepared, {
  ...x.defaultNormalMapLightOptions(64, 32),
  position: { x: 12, y: 3 },
  height: 26,
  brightness: 520,
  ambient: 27,
})
assert.notDeepEqual(lit.data, wall.data)
assert(new Set(normal.data).size > 10)
for (const [name, map] of Object.entries({ wall, normal, mask, emission, lit })) save(name, map)
const frame = createFrame(192, 128),
  sheet = image(960, 384)
const weld = createFx(spark, {
  x: 48,
  y: 98,
  aim: -0.25,
  seed: 41,
  palette: ['#152c51', '#376c92', '#519cca', '#6ddfee', '#aff5fa', '#f8ffe6', '#ffffff'],
})
for (let i = 0; i < 15; i++) {
  clearFrame(frame)
  weld.draw(frame, 'back')
  weld.draw(frame, 'front')
  const shot = image(192, 128)
  composite(frame, shot.data, null, 0.35)
  for (let j = 0; j < 128; j++)
    sheet.data.set(
      shot.data.subarray(j * 768, (j + 1) * 768),
      4 * ((Math.floor(i / 5) * 128 + j) * 960 + (i % 5) * 192),
    )
  weld.update(1 / 30)
}
assert(sheet.data.some((n) => n))
save('weld', sheet)
