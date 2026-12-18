import { siteGeometry } from './core/config'
import { upgradeIds } from './core/upgrades'
import { Game } from './core/game'
export interface Simulation {
  audit?: boolean
  refresh?: boolean
  optional?: boolean
  purchases?: string[]
  units?: 4 | 20
  seed: number
  strategy: 'plain' | 'upgrade' | 'qte' | 'farm' | 'auto'
  runs?: number
  hz?: number
  growth?: Game['breakthrough']
  curve?: Game['curve']
  passPercent?: number
  limit?: number
}
export function simulate(input: Simulation) {
  const {
    purchases = [],
    units = 4,
    passPercent = 10,
    seed,
    strategy,
    runs = 1,
    hz = 60,
    growth = 'A',
    curve = 'base',
    limit = 12000,
  } = input
  if (
    (input.audit !== undefined && typeof input.audit !== 'boolean') ||
    (input.refresh !== undefined && (typeof input.refresh !== 'boolean' || !input.audit)) ||
    (input.optional !== undefined && typeof input.optional !== 'boolean') ||
    !Array.isArray(purchases) ||
    purchases.length > 100 ||
    !purchases.every((id) => upgradeIds.includes(id)) ||
    ![4, 20].includes(units) ||
    ![5, 10, 15].includes(passPercent) ||
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    !['plain', 'upgrade', 'qte', 'farm', 'auto'].includes(strategy) ||
    ![30, 60, 120, 144].includes(hz) ||
    !Number.isInteger(runs) ||
    runs < 1 ||
    runs > 10 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50000 ||
    !['A', 'B', 'C'].includes(growth) ||
    !['base', 'steep'].includes(curve)
  )
    throw Error('模拟参数无效')
  let g = new Game(undefined, undefined, seed, 'world', false)
  if (units === 20) g.enableFineWork()
  g.draft = !!input.audit
  const receipts: string[] = []
  function restore() {
    if (!input.refresh) return
    const listener = g.onEvent
    g = Game.restore(g.checkpoint(), false)
    g.onEvent = listener
  }
  g.breakthrough = growth
  g.curve = curve
  g.passPercent = passPercent
  const timeline: {
    wait: number
    due: number
    earned: number
    run: number
    site: number
    seconds: number
    coins: number
    flights: number
  }[] = []
  const replay = { ...input, units, passPercent, hz, runs, growth, curve, limit }
  const bought: { run: number; site: number; at: number; id: string; price: number }[] = []
  let steps = 0
  const fail = (reason: string) => ({ reason, replay, timeline, bought, checkpoint: g.checkpoint(), steps })
  try {
    for (let round = 1; round <= runs; round++) {
      let farmTime = 0,
        cursor = 0
      for (const { id: site, required } of siteGeometry) {
        if (!required && !input.optional) continue
        if (!g.select(site)) return fail('locked')
        const b = g.current
        const auto = strategy === 'auto' && g.crewUnlocked
        if (auto && !g.assign(site)) return fail('assignment')
        const start = g.time
        let wait = 0,
          earned = 0
        g.onEvent = (e) => {
          if (e.index === site && e.kind === 'coin' && e.source !== 'operation') earned += e.amount
        }
        for (let n = 0; !b.delivered; n++) {
          if (++steps > Math.min(3e6, hz * limit) || g.coins > 1e12) return fail('limit')
          if (cursor < purchases.length && n % hz === 0) {
            const id = purchases[cursor],
              i = upgradeIds.indexOf(id),
              price = g.cost(i)
            if (g.buy(i)) {
              bought.push({ run: round, site, at: g.time, id, price })
              cursor++
            }
          }
          if (!auto && n % (3 * hz) === 0 && b.phase === 'idle') {
            if ((strategy === 'upgrade' || growth === 'B') && g.levels[0] < g.cap(0) && !g.buy(0)) wait += 3
            if (!g.begin()) return fail('input')
            g.drag(1)
            g.release()
          }
          if (strategy === 'qte' && b.qteOpen) b.tap()
          g.tick(1 / hz)
        }
        if (input.audit) {
          restore()
          if (g.current.pendingChoice) {
            const pick = g.choices(site)[0]
            if (!g.choose(site, pick) || g.choose(site, pick)) return fail('choice')
            receipts.push(round + '/' + site + '/' + pick)
          }
          for (let n = 0; g.rewardView(); n++) {
            if (n >= 100 || !g.openPrize()) return fail('reward open')
            restore()
            const award = g.rewardView()!
            const balance = g.coins
            if (award.state !== 'committed' || !g.respond(award.rewardId, 'claim')) return fail('claim')
            restore()
            if (g.respond(award.rewardId, 'claim') || g.coins !== balance + award.coins ||
                !g.respond(award.rewardId, 'close')) return fail('receipt')
            receipts.push(award.rewardId)
          }
        }
        timeline.push({
          wait,
          due: g.debt.due,
          earned,
          run: round,
          site,
          seconds: +(g.time - start).toFixed(4),
          coins: g.coins,
          flights: b.flightId,
        })
        if (!site && strategy === 'farm') {
          const b = g.current
          b.requestBase()
          g.tick(8)
          for (let t = 0; t < (input.audit ? 3600 : 60) * hz; t++) {
            if (b.phase === 'idle' && b.begin()) {
              b.drag(1)
              b.release()
            }
            if (b.qteOpen) b.tap()
            if (++steps > Math.min(3e6, hz * limit)) return fail('limit')
            g.tick(1 / hz)
          }
          farmTime = g.coins - timeline.at(-1)!.coins
        }
      }
      if (!g.finished) return fail('incomplete')
      if (round === runs)
        return {
          reason: null,
          ...(input.audit ? { receipts, finalState: g.checkpoint() } : {}),
          replay,
          timeline,
          steps,
          coins: g.coins,
          channels: g.totals(),
          farmIncome: farmTime,
          bought,
        }
      g.repay()
      if (!g.prepare()) return fail('prepare')
      g = g.nextRun()!
    }
  } catch (e) {
    return fail(String(e))
  }
  return fail('invalid run')
}
