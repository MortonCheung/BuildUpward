const { simulate } = require(process.argv[2] + '/simulate.js')
const { execSync } = require('node:child_process')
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
