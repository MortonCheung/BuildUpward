const { simulate } = require(process.argv[2] + '/simulate.js')
const { execSync } = require('node:child_process')
if (process.env.AUDIT === '1') {
  const assert = require('node:assert/strict')
  const results = []
  for (const seed of [41, 217])
    for (const strategy of ['plain', 'qte', 'auto', 'farm', 'upgrade'])
      for (const units of [4, 20]) {
        const config = { units, seed, strategy, hz: 30, limit: 50000, runs: 2, optional: true, audit: true,
          purchases: strategy === 'upgrade' ? ['work', 'work', 'work'] : [] }
        const a = simulate(config)
        const b = simulate({ ...config, refresh: true })
        const label = JSON.stringify(config)
        assert.equal(a.reason, null, label)
        assert.equal(b.reason, null, label)
        assert.equal(a.timeline.length, 20)
        assert.equal(a.receipts.filter(id => !id.includes("/")).length, 80)
        if (strategy === "upgrade") assert.equal(a.bought.length, 6)
        assert.equal(new Set(a.receipts).size, a.receipts.length)
        assert.deepEqual(a.receipts, b.receipts)
        assert.deepEqual(a.timeline, b.timeline)
        assert.deepEqual(JSON.parse(a.finalState), JSON.parse(b.finalState))
        results.push({ config, seconds: a.steps / config.hz + (strategy === "farm" ? 8 * config.runs : 0), coins: a.coins, farm: a.farmIncome,
          receipts: a.receipts.length, purchases: a.bought.length, timeline: a.timeline })
      }
  console.log(JSON.stringify(results, null, 2))
  return
}
const rows = []
for (const seed of [41, 217])
  for (const strategy of ['plain', 'qte', 'auto', 'farm', 'upgrade'])
    for (const [growth, curve, passPercent] of [
      ['A', 'base', 10],
      ['B', 'base', 5],
      ['C', 'base', 10],
      ['A', 'steep', 10],
      ['A', 'base', 15],
    ]) {
      const result = simulate({ units: 20, seed, strategy, growth, curve, passPercent, hz: 30 })
      const seconds = [0, 0, 0, 0, 0]
      for (const t of result.timeline) seconds[[0, 0, 1, 1, 2, 3, 4][t.site]] += t.seconds
      rows.push({
        ...result,
        seconds,
        firstRate: (result.timeline[0]?.earned * 60) / result.timeline[0]?.seconds,
      })
    }
console.log(
  JSON.stringify(
    {
      version: 1,
      head: execSync('git rev-parse HEAD').toString().trim(),
      command: 'sh tools/sim.sh grid',
      clock: 'simulation seconds; wait is missed three-second purchase slots',
      failed: rows.filter((r) => r.reason).length,
      rows,
    },
    null,
    2,
  ),
)
