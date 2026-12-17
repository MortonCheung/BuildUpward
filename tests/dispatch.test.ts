import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
function stage(n: number) {
  const g = new Game(undefined, undefined, 41, 'world').enableFineWork()
  for (let i = 0; i < n; i++) {
    expect(g.assign(i)).toBe(true)
    g.tick(900)
  }
  expect(g.select(n)).toBe(true)
  return g
}
it('R03.04 自然停站只存一次，开关、支援、整步和细步一致', () => {
  const g = stage(6)
  g.tick(7)
  expect(g.supply).toBe(false)
  expect(g.toggleControl('support')).toBe(true)
  g.tick(10)
  expect(g.supply).toBe(true)
  const compare = (enabled: boolean, hz: number, breakthrough: boolean) => {
    const t = Game.restore(g.checkpoint())
    if (!enabled) t.toggleControl('support')
    if (!breakthrough) t.toggleControl('breakthrough')
    t.assign(6)
    for (let i = 0; i < 24 * hz; i++) t.tick(1 / hz)
    return [t.assisted, t.current.autoGrowth, t.totals().operation, t.current.flightId, t.coins]
  }
  const a = compare(true, 60, false),
    b = compare(false, 60, false)
  expect(a[0]).toBeGreaterThan(1)
  expect(a[1]).toBeGreaterThan(b[1])
  expect(a[2]).toBe(b[2])
  expect(compare(true, 60, true)[1]).toBeGreaterThan(a[1])
  expect(compare(true, 1, false)).toEqual(a)
})
it('R03.04 投资预留到期债务与全部债务，备选也遵守', () => {
  const g = stage(5)
  g.invest(0, 21, 1)
  g.coins = g.debt.due + 21 + g.cost(0)
  expect(g.toggleControl('reserve')).toBe(true)
  expect(g.settleInvestment()).toBe(false)
  const t = Game.restore(g.checkpoint())
  expect(t.protectedCoins).toBe(t.debt.outstanding + 21)
  t.toggleControl('reserve')
  expect(t.settleInvestment()).toBe(true)
  expect(t.coins).toBe(t.debt.due + 21)
})
it('R03.04 队列与区域相交，接管前结算在途且不抢手动楼', () => {
  const g = stage(2)
  g.route(0, [3, 2], null)
  g.localOnly(0, 0)
  g.teams[0].policy = 1
  g.tick(1)
  expect(g.crew).toBe(null)
  g.localOnly(0, null)
  g.tick(1)
  expect(g.crew).toBe(3)
  const b = g.buildings[3]
  expect(b.autoFlight).toBe(true)
  const copy = Game.restore(g.checkpoint())
  g.assign(null)
  g.tick(b.timeToLand + 0.01)
  copy.tick(copy.buildings[3].timeToLand + 0.01)
  expect(g.totals()).toEqual(copy.totals())
  expect(g.select(3) && g.begin()).toBe(true)
})
it('R03.04 同一商务区 60 秒三条路线比较', () => {
  const start = stage(2).checkpoint()
  const rows = ['manual', 'mixed', 'auto'].map((mode) => {
    const g = Game.restore(start)
    const from = g.coins
    if (mode !== 'manual') g.assign(3, 1)
    if (mode === 'auto') g.assign(2, 0)
    const b = g.current
    for (let n = 0; n < 3600; n++) {
      if (mode !== 'auto') {
        if (b.phase === 'idle' && g.begin()) {
          g.drag(1)
          g.release()
        }
        if (b.qteOpen) g.tap()
      }
      g.tick(1 / 60)
    }
    return {
      mode,
      coins: g.coins - from,
      first: b.flightId,
      second: g.buildings[3].flightId,
      combo: g.totals().combo,
    }
  })
  console.log(JSON.stringify(rows))
  expect(rows[0].combo).toBeGreaterThan(0)
  expect(rows[1].coins).toBeGreaterThan(rows[0].coins)
  expect(rows[2].combo).toBe(0)
  expect(rows[2].second).toBeGreaterThan(1)
})
