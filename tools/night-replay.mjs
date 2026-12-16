// Fixed 50 ms command grid. Physics steps can be subdivided independently.
import assert from 'node:assert/strict'
import { build } from 'vite'
const [{ output }] = await build({
  configFile: false,
  logLevel: 'silent',
  build: { write: false, minify: false, lib: { entry: 'src/core/game.ts', formats: ['es'] } },
})
const { Game } = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'))
function replay(seed, first, order, qteEvery, steps) {
  const g = new Game(undefined, undefined, seed)
  g.draft = true
  g.assign(1 - first)
  g.select(first)
  const events = [],
    income = {}
  let spent = 0
  g.onEvent = (e) => {
    if (e.kind === 'coin') income[e.source] = (income[e.source] ?? 0) + e.amount
    if (e.kind === 'delivery' || e.kind === 'upgrade')
      events.push([e.kind, e.index, e.amount, +e.at.toFixed(3)])
  }
  for (let tick = 0; tick < 12000; tick++) {
    for (const b of g.buildings)
      if (b.pendingChoice) {
        g.select(b.spec.id)
        assert(g.choose(b.spec.id, g.choices(b.spec.id)[0]))
      }
    const player = g.buildings[first]
    if (g.buildings.every((b) => b.delivered)) break
    if (!player.delivered) {
      if (g.selected !== first) g.select(first)
      if (player.phase === 'idle') {
        for (const i of order) {
          const cost = g.cost(i)
          if (g.buy(i)) {
            spent += cost
            break
          }
        }
        assert(g.begin())
        g.drag(1)
        assert(g.release())
      } else if (player.qteOpen && player.flightId % qteEvery === 0) assert(g.tap())
    }
    for (let i = 0; i < steps; i++) g.tick(0.05 / steps)
    assert(g.coins >= 0)
  }
  assert.equal(events.filter((e) => e[0] === 'delivery').length, 2)
  assert.equal(
    g.coins + spent,
    Object.values(income).reduce((n, x) => n + x, 0),
  )
  return {
    seed,
    first,
    order,
    qteEvery,
    seconds: +g.time.toFixed(2),
    income,
    spent,
    coins: g.coins,
    events,
    progress: g.buildings.map((b) => b.progress),
    talents: g.rhythm.active,
  }
}
const results = []
for (const first of [0, 1])
  for (const order of [
    [0, 2, 1],
    [1, 2, 0],
  ])
    for (const qte of [1, 3]) {
      const a = replay(41, first, order, qte, 1)
      const b = replay(41, first, order, qte, 5)
      assert.deepEqual(b, a)
      results.push(a)
    }
console.log(JSON.stringify(results, null, 2))
