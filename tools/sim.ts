import { simulate } from '../src/core/simulate'

const result = simulate({ maxSeconds: 1800, verbose: true, strategy: 'balanced' })
console.log('seconds', result.seconds.toFixed(0), 'stage', result.stage, 'deliveries', result.deliveries, 'fake', result.fake, 'true', result.trueEnding)
console.log('coins', result.coins, 'debt', result.debt, 'stuck', result.stuck)
console.log('perStage', result.perStage.map(t => t < 0 ? '-' : t.toFixed(0)).join(' / '))
console.log(result.log.slice(-30).join('\n'))
const g = result.game
console.log('skills', g.levels, 'crew', g.crewRoster.length, 'talents', g.talents)
