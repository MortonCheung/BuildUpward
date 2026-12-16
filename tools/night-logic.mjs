// Headless throughput probe. Does not start a server or modify game sources.
import { build } from 'vite'
import assert from 'node:assert/strict'
const [{ output }] = await build({
  configFile: false,
  logLevel: 'silent',
  build: {
    write: false,
    minify: false,
    lib: { entry: 'src/core/game.ts', formats: ['es'] },
  },
})
const { Game, Building } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(output[0].code).toString('base64')
)
function run(n, floors, frames) {
  let seed = 41
  const g = new Game(
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    floors,
  )
  for (let id = 1; id < n; id++)
    g.buildings.push(
      new Building(
        { ...g.current.spec, id },
        g,
        () =>
          (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
      ),
    )
  for (const b of g.buildings) {
    assert(b.begin())
    b.drag(1)
    assert(b.release())
  }
  const samples = []
  for (let i = 0; i < frames; i++) {
    const t = performance.now()
    g.tick(4 / frames)
    samples.push(performance.now() - t)
  }
  assert(g.buildings.every((b) => b.phase === 'idle'))
  samples.sort((a, b) => a - b)
  return {
    n,
    floors,
    frames,
    coins: g.coins,
    p95: samples[Math.ceil(frames * 0.95) - 1],
    max: samples.at(-1),
  }
}
run(10, 36, 240)
console.log(
  JSON.stringify(
    [
      ...[1, 10, 100, 1000].map((n) => run(n, 36, 240)),
      run(1, 1000, 240),
      run(1, 1000000, 240),
      run(1, 1000000, 1),
    ],
    null,
    2,
  ),
)
