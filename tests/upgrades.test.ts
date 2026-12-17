import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
import { quote, upgrades, upgradeIds } from '../src/core/upgrades'

it('R03.01 注册身份与旧数组对齐，保留施工队和投资备选', () => {
  const g = new Game(undefined, undefined, 42, 'world')
  for (let i = 0; i < 5; i++) {
    g.assign(i)
    g.tick(300)
  }
  g.assign(5)
  expect(g.invest(0, 40, 2)).toBe(true)
  g.levels.splice(0, 3, 4, 3, 2)
  const old = JSON.parse(g.checkpoint())
  delete old.upgradeIds
  old.levels = old.levels.slice(0, 3)
  const restored = Game.restore(JSON.stringify(old))
  expect(restored.checkpoint()).toBe(g.checkpoint())
  const order = [2, 0, 1]
  const permuted = {
    ...old,
    upgradeIds: order.map((i) => upgradeIds[i]),
    levels: order.map((i) => g.levels[i]),
    tiers: order.map((i) => g.tiers[i]),
    investment: { skill: 1, keep: 40, backup: 0 },
  }
  expect(Game.restore(JSON.stringify(permuted)).checkpoint()).toBe(g.checkpoint())
  permuted.upgradeIds[0] = permuted.upgradeIds[1]
  expect(() => Game.restore(JSON.stringify(permuted))).toThrow()
})
it('R03.01 逐项买到上限，余额与预告一致，缺钱和越界无副作用', () => {
  const g = new Game()
  g.enableFineWork()
  expect(g.buy(-1)).toBe(false)
  expect(g.buy(1.1)).toBe(false)
  for (let i = 0; i < upgrades.length; i++) {
    if (i === 3) g.current.delivered = true
    while (g.levels[i] < g.cap(i)) {
      const q = quote(g, i)
      expect(q.reason).toContain('还差')
      g.coins = q.price - 1
      expect(g.buy(i)).toBe(false)
      g.coins++
      expect(g.buy(i)).toBe(true)
      expect(g.coins).toBe(0)
      if (q.next !== null) expect(g.cost(i)).toBe(q.next)
    }
    g.coins = 99999
    expect(g.buy(i)).toBe(false)
    expect(g.coins).toBe(99999)
    expect(quote(g, i).reason).toBeTruthy()
    g.coins = 0
  }
})
it('R03.01 回调不可嵌套买入，交付后续购仍保留原等级', () => {
  const g = new Game()
  g.coins = 1_000_000
  let calls = 0
  g.onEvent = (e) => {
    if (e.kind === 'upgrade') {
      calls++
      expect(g.buy(1)).toBe(false)
    }
  }
  const old = g.coins
  const price = g.cost(0)
  expect(g.buy(0)).toBe(true)
  expect(g.coins).toBe(old - price)
  expect(calls).toBe(1)
  g.levels[0] = g.cap(0)
  expect(quote(g, 0).reason).toContain('交付')
  g.current.delivered = true
  expect(g.buy(0)).toBe(true)
  expect(g.levels[0]).toBe(6)
})

it('R03.02 单项对照、真实到站与调度', () => {
  function route(id: string, enabled = true) {
    const g = new Game(() => 0.22).enableFineWork()
    g.coins = 5000
    g.experimental = enabled
    if (id) expect(g.buy(upgradeIds.indexOf(id))).toBe(enabled)
    g.begin()
    g.drag(1)
    g.release()
    const b = g.current
    const launch = { height: b.flightTarget, duration: b.flightSeconds, work: b.snapshot().work, v: b.v }
    g.tick(b.timeToLand)
    expect(g.tap()).toBe(true)
    const t = g.totals()
    return { ...launch, normal: t.floor + t.descent + t.landing, combo: t.combo }
  }
  const control = route('')
  expect(route('power').height).toBeGreaterThan(control.height)
  expect(route('speed').duration).toBeLessThan(control.duration)
  expect(route('speed').v).toBeGreaterThan(control.v)
  expect(route('work').work).toBeGreaterThan(control.work)
  for (const id of ['yield', 'luck', 'chain']) {
    expect(route(id, false)).toEqual(control)
    const result = route(id)
    if (id === 'chain') {
      expect(result.combo).toBe(control.combo + 2)
      expect(result.normal).toBe(control.normal)
    } else {
      expect(result.normal).toBeGreaterThan(control.normal)
      expect(result.combo).toBe(control.combo)
    }
  }
  function passive(id: string) {
    const g = new Game(undefined, undefined, 41, 'world')
    g.coins = 5000
    if (id) expect(g.buy(upgradeIds.indexOf(id))).toBe(false)
    g.assign(0)
    g.tick(300)
    if (id) expect(g.buy(upgradeIds.indexOf(id))).toBe(true)
    const before = g.totals().operation
    g.assign(1)
    const ready = g.teams[0].ready
    g.tick(20)
    return { ready, revenue: g.totals().operation - before, trip: g.current.service.trip }
  }
  const base = passive(''),
    service = passive('service'),
    fast = passive('dispatch')
  expect(base.revenue).toBeGreaterThan(0)
  expect(service.trip).toBe(base.trip)
  expect(service.revenue).toBe(base.revenue * 2)
  expect(fast.ready).toBeCloseTo(base.ready - 0.04)
  expect(fast.revenue).toBe(base.revenue)
})
it('R03.02 途中新购不回写本次收益，旧快照补零', () => {
  const g = new Game(undefined, undefined, 32).enableFineWork()
  g.coins = 1000
  g.begin()
  g.drag(1)
  g.release()
  g.tick(0.1)
  const legacy = JSON.parse(g.checkpoint())
  for (const s of legacy.sites) delete s.bonusRanks
  const old = Game.restore(JSON.stringify(legacy))
  for (const id of ['yield', 'luck', 'chain']) expect(g.buy(upgradeIds.indexOf(id))).toBe(true)
  const fresh = Game.restore(g.checkpoint())
  for (const test of [old, fresh]) {
    test.tick(test.current.timeToLand)
    expect(test.tap()).toBe(true)
  }
  expect(fresh.totals()).toEqual(old.totals())
})

it('R03.03 商务区旧航次保留原单价，下一趟按本区配置', () => {
  for (const curve of ['base', 'steep'] as const) {
    const g = new Game(undefined, undefined, 41, 'world').enableFineWork()
    g.curve = curve
    for (const i of [0, 1]) {
      g.assign(i)
      g.tick(900)
    }
    expect(g.select(2)).toBe(true)
    g.begin()
    g.drag(1)
    g.release()
    const state = JSON.parse(g.checkpoint())
    const legacy = curve === 'base' ? 4 : 5
    state.sites[2].unit = legacy
    const r = Game.restore(JSON.stringify(state))
    expect(r.current.snapshot().unit).toBe(legacy)
    r.tick(3)
    expect(r.current.snapshot().unit).toBe(legacy)
    expect(r.begin()).toBe(true)
    r.drag(1)
    r.release()
    expect(r.current.snapshot().unit).toBe(r.prices.construction[1])
  }
})
import { simulate } from '../src/simulate'
import { prepareLab, labConfig } from '../src/lab'
import { serialize, decode } from '../src/storage'
import { analyze } from '../src/analysis'
it('R03.05 正式区域派工可恢复，实验白名单不可导入', () => {
  const g = new Game(undefined, undefined, 41, 'world', false).enableFineWork()
  for (let i = 0; i < 2; i++) {
    g.select(i)
    for (let j = 0; !g.current.delivered && j < 400; j++) {
      g.begin()
      g.drag(1)
      g.release()
      g.tick(3)
    }
  }
  expect(g.localOnly(0, 1)).toBe(true)
  expect(decode(serialize(g, false), false, true).coverage).toEqual([1, null])
  g.route(0, [3, 2], 1)
  expect(() => decode(serialize(g, false), false, true)).toThrow()
})
it('R03.05 禁用判定、升级实验、支出和多阶段购买回放', () => {
  const g = prepareLab(
    new Game(undefined, undefined, 41, 'world').enableFineWork(),
    labConfig(new URLSearchParams('qte=0&work=4&yield=3&coins=1000')),
  )
  expect(g.levels[2]).toBe(4)
  expect(g.levels[3]).toBe(3)
  const meter = analyze(g)
  g.onEvent = meter.observe
  const price = g.cost(3)
  expect(g.buy(3)).toBe(true)
  expect(meter.snapshot().purchaseCost).toBe(price)
  g.begin()
  g.drag(1)
  g.release()
  g.tick(g.current.timeToLand)
  expect(g.tap()).toBe(false)
  const a = simulate({ seed: 41, strategy: 'plain', units: 20, hz: 30, purchases: upgradeIds })
  expect(a.reason).toBeNull()
  expect(a.bought?.map((b) => b.id)).toEqual(upgradeIds)
  expect(simulate(a.replay)).toEqual(a)
})
