const { Game } = require(process.argv[2] + '/game.js')
const assert = require('node:assert/strict')
function play(mode, level, auto = false) {
  const g = new Game(undefined, undefined, 41, 'world', false).enableFineWork()
  g.breakthrough = mode
  const rows = []
  for (const b of g.buildings) {
    const id = b.spec.id
    assert(g.select(id))
    let roof = 0,
      flights = 0
    g.onEvent = (e) => {
      if (e.index === id && e.kind === 'launch') {
        flights++
        if (e.floor === b.spec.floors && !roof) roof = flights
      }
    }
    if (auto && id) assert(g.assign(id))
    for (let i = 0; i < 3000 && !b.delivered; i++) {
      if (mode === 'B' && b.maxHeight < b.spec.floors) g.buy(0)
      while (g.levels[2] < level && g.buy(2)) {}
      if (!auto || !id) {
        assert(g.begin())
        g.drag(1)
        assert(g.release())
      }
      g.tick(4)
    }
    assert(b.delivered && roof)
    assert(flights - roof >= 4)
    rows.push([id, roof, flights])
  }
  g.repay()
  assert.equal(g.debt.outstanding, 0)
  return { mode, level, auto, rows }
}
console.log(
  JSON.stringify([...['A', 'B', 'C'].flatMap((mode) => [play(mode, 1), play(mode, 4)]), play('A', 4, true)]),
)
