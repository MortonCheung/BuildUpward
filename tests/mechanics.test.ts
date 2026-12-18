import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
function fire(g: Game, power = 1) {
  expect(g.begin()).toBe(true)
  g.drag(power)
  g.release()
}
it('03.01 四次满程积累，满蓄回弹仍能突破', () => {
  const g = new Game(undefined, undefined, 41)
  const heights = []
  for (let i = 0; i < 5; i++) {
    fire(g)
    heights.push(g.current.flightTarget)
    g.tick(3)
  }
  expect(heights).toEqual([8, 8, 8, 8, 9])
  const c = new Game()
  fire(c)
  c.tick(c.current.flightSeconds)
  expect(c.tap()).toBe(true)
  const saved = Game.restore(c.checkpoint())
  saved.tick(0.07)
  expect(saved.current.flightTarget).toBe(9)
  const short = new Game()
  for (let i = 0; i < 10; i++) {
    fire(short, 0.05)
    short.tick(3)
  }
  expect(short.current.maxHeight).toBe(8)
})
it('03.01 对照同楼四趟', () => {
  for (const route of ['普通', '回弹', '升级', '自动']) {
    const g = new Game(undefined, undefined, 41)
    if (route === '升级') {
      g.coins = 20
      g.buy(0)
    }
    if (route === '自动') g.assign(0)
    const log: number[][] = []
    g.onEvent = (e) => {
      if (e.kind === 'apex') log.push([g.current.flightTarget, +g.current.progress.toFixed(4)])
    }
    if (route === '自动') g.tick(12)
    else
      for (let i = 0; i < 4; i++) {
        if (!i || route !== '回弹') fire(g)
        g.tick(g.current.timeToLand)
        if (route === '回弹') {
          expect(g.tap()).toBe(true)
          g.tick(0.07)
        } else g.tick(1)
      }
    expect(log.length).toBeGreaterThanOrEqual(4)
    console.log(route, JSON.stringify(log.slice(0, 4)))
  }
})
it('03.02 全饱和双程通行，刷新后不重复保底', () => {
  const g = new Game(undefined, 36, 41)
  g.assign(0)
  g.tick(60)
  g.current.requestBase()
  g.tick(6)
  const k = g.current.topK.slice(),
    before = g.coins
  fire(g)
  g.tick(g.current.profile!.upTime)
  expect(g.coins - before).toBe(10)
  const copy = Game.restore(g.checkpoint())
  copy.tick(copy.current.timeToLand)
  expect(copy.coins - before).toBe(14)
  expect(copy.current.topK).toEqual(k)
})
it('03.03 新阶段产出高，已解锁旧楼不减值', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  const logs = [0, 0, 0]
  g.onEvent = (e) => {
    if (e.kind === 'coin' && e.source === 'floor') logs[e.index] += e.amount
  }
  fire(g)
  g.tick(3)
  for (const i of [0, 1]) {
    g.assign(i)
    g.tick(250)
  }
  g.select(2)
  fire(g)
  g.tick(3)
  expect(logs[2]).toBeGreaterThan(89)
})
import { sweepPose } from '../src/render/sweep'
import { createProfile, sample } from '../src/core/motion'
it('03.04 前缘领先轿厢，独立消失', () => {
  for (const h of [1, 9, 48, 1000000])
    for (const speed of [1, 10]) {
      const p = createProfile(h, speed)
      for (let t = 0.001; t < Math.min(p.upTime, 0.16); t += 0.002)
        expect(sweepPose(t, p).height).toBeGreaterThan(sample(p, t).y)
      expect(sweepPose(0.17, p).height).toBe(h)
      expect(sweepPose(0.44, p).opacity).toBe(0)
    }
})
it('03.06 投资开关、还款预留和恢复', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  expect(g.invest(0, 40)).toBe(false)
  for (let i = 0; i < 5; i++) {
    g.assign(i)
    g.tick(300)
  }
  const prepare = (amount: number) => {
    g.coins = g.debt.due + amount
    return Game.restore(g.checkpoint())
  }
  const disabled = prepare(999)
  expect(disabled.settleInvestment()).toBe(false)
  expect(g.invest(0, 40)).toBe(true)
  expect(prepare(59).settleInvestment()).toBe(false)
  const a = prepare(60)
  expect(a.settleInvestment()).toBe(true)
  expect(a.coins).toBe(a.debt.due + 40)
  expect(a.invest(-1, 0)).toBe(true)
  a.coins = 99999
  expect(a.settleInvestment()).toBe(false)
})
it('03.07 阶段能力、计划落地停工及跨周目重置', () => {
  const g = new Game(undefined, undefined, 41, 'world', false)
  for (let i = 0; i < 125 && !g.current.delivered; i++) {
    fire(g)
    g.tick(3)
  }
  expect(g.parallel).toBe(false)
  for (let id = 1; id <= 5; id++) {
    g.assign(id)
    g.tick(300)
    expect(g.parallel).toBe(true)
    expect(g.canInvest).toBe(id >= 4)
  }
  g.assign(6)
  expect(g.plan(6)).toBe(true)
  const c = Game.restore(g.checkpoint(), false)
  c.tick(300)
  expect(c.crew).toBeNull()
  expect(c.buildings[6].progress).toBeGreaterThanOrEqual(0.25)
  expect(c.buildings[6].delivered).toBe(false)
  c.assign(6)
  c.tick(300)
  expect(c.prepare()).toBe(true)
  const next = c.nextRun()!
  expect(next.canInvest || next.parallel || next.crewUnlocked).toBe(false)
})
it('03.08 动能仅真人二连触发，竣工接力给下一楼且只发一次', () => {
  const g = new Game(undefined, undefined, 41)
  g.rhythm.active = ['momentum']
  fire(g)
  for (let n = 0; n < 2; n++) {
    g.tick(g.current.timeToLand)
    expect(g.tap()).toBe(true)
    g.tick(0.07)
  }
  expect(g.current.flightTarget).toBe(11)
  const r = new Game(undefined, undefined, 41)
  r.rhythm.active = ['relay', 'momentum']
  r.assign(0)
  r.tick(200)
  expect(r.buildings[1].maxHeight).toBe(8)
  const copy = Game.restore(r.checkpoint())
  copy.tick(30)
  expect(copy.buildings[1].maxHeight).toBe(8)
  expect(copy.rhythm.successes).toBe(0)
})
it('03.09 只读载荷和刷新重复回调', () => {
  const g = new Game(undefined, undefined, 41)
  g.surprise.earn(0, 1)
  const req = g.rewardView()!
  expect(Object.isFrozen(req)).toBe(true)
  expect(g.respond(req.rewardId, 'open')).toBe(true)
  expect(g.respond(req.rewardId, 'open')).toBe(false)
  const a = Game.restore(g.checkpoint()),
    view = a.rewardView()!
  expect(a.respond(view.rewardId, 'claim')).toBe(true)
  const b = Game.restore(a.checkpoint())
  expect(b.respond(view.rewardId, 'claim')).toBe(false)
  expect(b.coins).toBe(a.coins)
  expect(b.respond(view.rewardId, 'close')).toBe(true)
  expect(b.respond(view.rewardId, 'close')).toBe(false)
  expect(b.surprise.pending).toBe(3)
})

it('R06.02 商业往返公共层，办公避开设备层，运行时门关闭', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  for (const b of g.buildings.slice(0, 4)) {
    b.delivered = true
    b.topK.fill(b.spec.floors)
  }
  for (let i = 0; i < 1200; i++) {
    g.tick(0.05)
    const [, , office, commerce] = g.buildings
    const s = commerce.service
    expect(!s.from || !s.to).toBe(true)
    if (s.to) expect(s.to % 5).toBe(1)
    if (office.service.to) expect(office.service.to % 8).not.toBe(0)
    for (const b of [office, commerce]) if (b.doorsOpen) expect(b.serviceY).toBe(b.service.from)
  }
  expect(g.buildings[3].service.trip).toBeGreaterThan(6)
})

it('R06.03 运输站逐营补给，中继站独立折返', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  for (const b of g.buildings) {
    b.topK.fill(b.spec.floors)
    b.delivered = true
  }
  const base = g.buildings[4],
    relay = g.buildings[7]
  const stops = new Set<number>()
  for (let i = 0; i < 300; i++) {
    g.tick(0.2)
    stops.add(base.service.from)
    expect(relay.service.from * relay.service.to).toBe(0)
    expect(relay.service.to % 11).toBe(0)
  }
  expect([...stops]).toEqual([0, 12, 24, 36, 48, 60, 72])
})

it('R06.04 能源平台停靠与矿箱返底', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  for (const b of g.buildings) {
    b.topK.fill(b.spec.floors)
    b.delivered = true
  }
  const base = g.buildings[5],
    mine = g.buildings[8]
  for (let i = 0; i < 180; i++) {
    g.tick(0.2)
    expect(base.service.to % 5).toBe(0)
    expect(mine.service.from * mine.service.to).toBe(0)
    expect(mine.service.to % 4).toBe(0)
  }
  expect(mine.service.trip).toBeGreaterThan(3)
})

it('R06.05 空段同样产生施工，信标与船坞只停靠节点', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  for (const b of g.buildings) {
    if (b.region === 4) continue
    b.topK.fill(b.spec.floors)
    b.delivered = true
  }
  for (const i of [6, 9]) {
    expect(g.select(i)).toBe(true)
    fire(g)
    g.tick(4)
    const b = g.current
    expect(b.height).toBeGreaterThan(8)
    expect(b.topK.at(-1)).toBe(b.flightTarget)
    b.topK.fill(b.spec.floors)
    b.delivered = true
  }
  for (let i = 0; i < 160; i++) {
    g.tick(0.2)
    expect(g.buildings[6].service.to % 8).toBe(0)
    expect(g.buildings[9].service.to % 6).toBe(0)
  }
})
