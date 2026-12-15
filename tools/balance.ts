import { simulate } from '../src/core/simulate'

const profiles = ['preview', 'standardCandidate']
const strategies = ['balanced', 'growth', 'auto'] as const
for (const profile of profiles) {
  for (const strategy of strategies) {
    const rows = []
    for (let seed = 1; seed <= 5; seed++) {
      const r = simulate({ profile, seed, strategy, maxSeconds: 3600 })
      rows.push(r)
    }
    const fake = rows.filter(r => r.fake).length
    const times = rows.filter(r => r.fake).map(r => r.seconds).sort((a, b) => a - b)
    console.log(profile, strategy, `fake ${fake}/5`, times.length ? `median ${times[2].toFixed(0)}s range ${times[0].toFixed(0)}-${times[4].toFixed(0)}` : '', rows.find(r => r.stuck)?.stuck ?? '')
    const last = rows[0]
    console.log('  stages', last.perStage.map(t => t < 0 ? '-' : t.toFixed(0)).join('/'), 'deliveries', last.deliveries, 'debt', last.debt, 'coins', last.coins)
  }
}
