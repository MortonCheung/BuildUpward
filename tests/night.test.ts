import { expect, it } from 'vitest'
import { Game, type GameEvent } from '../src/core/game'
import { rules } from '../src/core/config'
import { eventTime } from '../src/clock'
import { Feedback } from '../src/feedback'
const launch = (g: Game) => {
  expect(g.begin()).toBe(true)
  g.drag(1)
  expect(g.release()).toBe(true)
}
it('不同帧率的交付、逐层金币与真实余额守恒', () => {
  function replay(fps: number) {
    const g = new Game(() => 0.8, 36)
    const log: unknown[] = []
    let balance = 0,
      last = 0
    g.onEvent = (e) => {
      expect(e.id).toBeGreaterThan(last)
      last = e.id!
      if (e.kind === 'coin') balance += e.amount
      expect(e.balanceAfter).toBe(balance)
      log.push([e.kind, e.flightId, e.source, e.floor, e.amount])
    }
    for (let i = 0; i < 3; i++) {
      launch(g)
      while (g.current.phase !== 'idle') g.tick(fps ? 1 / fps : 4)
    }
    return log
  }
  const ref = replay(0)
  for (const fps of [30, 60, 120, 144, 240]) expect(replay(fps)).toEqual(ref)
})
it('自动趟低于同种子手动趟，调离后不双开，施工和收益独立于视角', () => {
  const m = new Game(() => 0.9)
  launch(m)
  m.tick(4)
  const g = new Game(() => 0.9)
  g.assign(0)
  g.tick(0.6)
  expect(g.current.autoFlight).toBe(true)
  expect(g.begin()).toBe(false)
  expect(g.assign(1)).toBe(true)
  expect(g.begin()).toBe(false)
  g.tick(g.current.timeToLand)
  expect(g.coins).toBe(Math.floor(m.coins * rules.crewRate))
  expect(g.current.topK).toEqual(m.current.topK)
  expect(g.buildings[1].flightId).toBe(0)
  launch(g)
  g.tick(0.75)
  expect(g.buildings[1].autoFlight).toBe(true)
  expect(g.current.autoFlight).toBe(false)
  const run = (small: boolean) => {
    const sim = new Game(() => 0.1, undefined, 41)
    sim.assign(1)
    if (small) sim.overview()
    const dt = small ? 0.01 : 1
    for (let i = 0; i < 200 / dt; i++) sim.tick(dt)
    const b = sim.buildings[1]
    expect(b.delivered).toBe(true)
    expect(b.combo).toBe(0)
    expect(sim.crew).toBe(null)
    return [sim.coins, b.topK, b.flightId]
  }
  expect(run(true)).toEqual(run(false))
})
it('精确时间窗、按下消耗与独立的短接触', () => {
  for (const offset of [-0.100001, -0.1, 0.1, 0.100001]) {
    const g = new Game()
    launch(g)
    g.tick(g.current.timeToLand + offset)
    const valid = offset >= -0.1 && offset <= 0.1
    expect(g.tap()).toBe(valid)
    expect(g.tap()).toBe(false)
    if (valid) {
      g.tick(Math.max(0, -offset) + 0.02)
      expect(g.current.charge).toBe(0)
      g.tick(0.03)
      expect(g.current.launchSource).toBe('qte')
      expect(g.current.flightId).toBe(2)
    }
  }
  expect(eventTime(1700000000003, 80, 1700000000000)).toBe(3)
  expect(eventTime(210, 80, 0)).toBe(80)
})
it('不让事件观察者二次购买或重入，表现汇总不污染账本', () => {
  const g = new Game(() => 0.5),
    f = new Feedback()
  let first: GameEvent | undefined
  g.onEvent = (e) => {
    if (e.kind === 'coin') {
      first ??= e
      expect(g.buy(0)).toBe(false)
      g.tick(42)
      f.push(e)
    }
  }
  launch(g)
  g.tick(3)
  expect(first?.floor).toBe(1)
  expect(f.events.reduce((sum, e) => sum + e.amount, 0)).toBe(g.coins)
  expect(g.time).toBe(3)
})
it('早按不可重试，恢复后仍失败且只发一次', () => {
  for (const fps of [30, 60, 120, 144]) {
    const g = new Game()
    launch(g)
    let misses = 0
    g.onEvent = (e) => {
      if (e.kind === 'miss') misses++
    }
    while (!g.current.armed) g.tick(1 / fps)
    expect(g.tap()).toBe(false)
    const copy = Game.restore(g.checkpoint())
    copy.onEvent = g.onEvent
    copy.tick(copy.current.timeToLand - 0.05)
    expect(copy.tap()).toBe(false)
    copy.tick(1)
    expect(misses).toBe(1)
    expect(copy.begin()).toBe(true)
  }
})
it('预约取消与已确认命中，落地结算后交接', () => {
  const g = new Game()
  launch(g)
  expect(g.assign(0)).toBe(true)
  expect(g.pendingCrewSite).toBe(0)
  g.tick(g.current.timeToLand - 0.05)
  expect(g.tap()).toBe(false)
  g.assign(null)
  expect(g.tap()).toBe(true)
  g.assign(0)
  const b = Game.restore(g.checkpoint())
  let bonus = 0
  b.onEvent = (e) => {
    if (e.source === 'combo') bonus += e.amount
  }
  b.tick(0.6)
  expect(b.current.autoFlight).toBe(true)
  expect(bonus).toBe(5)
  expect(new Game(undefined, undefined, 1, false, false).assign(0)).toBe(false)
})
it('多次施工按逐层基准衰减，成长独立，快照保留趟次', () => {
  for (let i = 1; i <= 80; i++) {
    const g = new Game(undefined, undefined, i),
      m = (i % 4) + 1
    const baseline = Array.from({ length: 4 }, (_, j) => (i * 73 + j * 17) % 9).sort((a, b) => a - b)
    g.current.topK = baseline
    g.levels[2] = m
    const ratio = ((i % 8) + 1) / 8
    g.begin()
    g.drag(ratio)
    g.release()
    g.levels[2] = 1
    g.tick(0.17)
    const h = Game.restore(g.checkpoint())
    h.tick(3)
    g.tick(3)
    expect(h.coins).toBe(g.coins)
    expect(g.current.maxHeight).toBe(9)
    for (let f = 1; f <= 9; f++)
      expect(h.current.count(f)).toBe(
        Math.min(4, baseline.filter((x) => x >= f).length + (f <= ratio * 8 ? m : 0)),
      )
  }
})
it('运营仅影响姿态，停站手动，恢复保留外观与收益', () => {
  const g = new Game(undefined, 36, 22)
  g.assign(0)
  g.tick(30)
  const b = g.current
  expect(b.delivered).toBe(true)
  const money = g.coins,
    k = b.topK.slice()
  const trips = b.service.trip
  g.tick(10)
  expect(g.coins - money).toBe(b.service.trip - trips)
  expect(b.topK).toEqual(k)
  for (let i = 0; i < 60 && !b.serviceY; i++) g.tick(0.1)
  expect(b.serviceY).toBeGreaterThan(0)
  expect(g.begin()).toBe(false)
  const c = Game.restore(g.checkpoint()).current
  expect(c.serviceY).toBe(b.serviceY)
  expect(c.decorationSeed).toBe(b.decorationSeed)
  b.requestBase()
  g.tick(6)
  expect(g.begin()).toBe(true)
})
