import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
it('P03.01 奖励与施工事件跨刷新守恒', () => {
  let g = new Game(undefined, undefined, 41, 'world')
  const ids = new Set(),
    legs = new Set()
  let sum = 0
  const capture = () =>
    (g.onEvent = (e) => {
      if (e.kind === 'coin') {
        expect(ids.has(e.uid)).toBe(false)
        ids.add(e.uid)
        legs.add(e.leg)
        sum += e.amount
      }
    })
  capture()
  g.surprise.earn(0, 1)
  g.openPrize()
  g.openPrize()
  g.begin()
  g.drag(1)
  g.release()
  g.tick(0.4)
  g = Game.restore(g.checkpoint())
  capture()
  g.tick(3)
  expect(sum).toBe(g.coins)
  expect(Object.values(g.totals()).reduce((a, b) => a + b)).toBe(sum)
  expect(legs.size).toBe(3)
  expect(() => Game.restore(JSON.stringify({ ...JSON.parse(g.checkpoint()), income: {} }))).toThrow()
})
it('P03.02 半饱和区在多重、自动、回弹恢复后守恒', () => {
  for (const mode of ['manual', 'auto', 'qte']) {
    const run = (reload: boolean, work: number) => {
      let g = new Game(undefined, 36, 41)
      const b = g.current
      b.restoreState({ ...b.snapshot(), topK: [18, 20, 22, 36], baseline: [18, 20, 22, 36] })
      g.levels[2] = work
      if (mode === 'auto') g.assign(0)
      else {
        g.begin()
        g.drag(1)
        g.release()
      }
      let hit = false
      for (let i = 0; i < 600; i++) {
        g.tick(0.01)
        if (i === 50 && reload) g = Game.restore(g.checkpoint())
        if (mode === 'qte' && !hit && g.current.qteOpen) {
          expect(g.current.tap()).toBe(true)
          hit = true
        }
        if (
          g.current.delivered ||
          (g.current.flightId > 1 && mode === 'auto') ||
          (g.current.flightId > 0 && g.current.phase === 'idle')
        )
          break
      }
      return [g.totals().passUp, g.totals().passDown, g.current.topK, g.coins]
    }
    const a = run(true, 2)
    expect(a).toEqual(run(false, 2))
    expect(a[0]).toBeGreaterThan(0)
  }
})
it('P03.03 曲线独立恢复', () => {
  const g = new Game()
  g.levels[0] = 8
  const n = g.cost(0)
  g.curve = 'steep'
  expect(Game.restore(g.checkpoint()).cost(0)).toBeGreaterThan(n)
})
it('P03.04 三种突破均可从零不判定通关', () => {
  for (const mode of ['A', 'B', 'C'] as const) {
    let g = new Game(undefined, undefined, 41, 'world', false)
    g.breakthrough = mode
    for (let i = 0; i < 7; i++) {
      g.select(i)
      for (let n = 0; n < 3000 && !g.current.delivered; n++) {
        if (n >= 8 && mode === 'B' && g.current.maxHeight < g.current.spec.floors) g.buy(0)
        expect(g.begin()).toBe(true)
        g.drag(1)
        g.release()
        g.tick(4)
        if (!i && n === 7) {
          g = Game.restore(g.checkpoint(), false)
          expect(g.current.maxHeight).toBe({ A: 10, B: 8, C: 9 }[mode])
        }
      }
      expect(g.current.delivered, mode + '/' + i).toBe(true)
    }
  }
})
it('P03.06 六种组合短拉、连击、切后台及旧楼回收无软锁', () => {
  for (const curve of ['base', 'steep'] as const)
    for (const mode of ['A', 'B', 'C'] as const) {
      const g = new Game(undefined, undefined, 41, 'world', false)
      g.curve = curve
      g.breakthrough = mode
      let income = 0
      g.onEvent = (e) => {
        if (e.kind === 'coin') income += e.amount
      }
      const b = g.current
      g.begin()
      g.drag(0.1)
      g.release()
      g.tick(3)
      g.begin()
      g.drag(1)
      g.release()
      for (let i = 0; i < 12000 && !b.delivered; i++) {
        if (b.qteOpen) b.tap()
        g.tick(1 / 60)
      }
      expect(b.delivered, mode + curve).toBe(true)
      g.assign(1)
      g.overview()
      g.tick(400)
      expect(g.buildings[1].delivered).toBe(true)
      b.requestBase()
      g.tick(8)
      g.select(0)
      const before = g.coins
      expect(g.begin()).toBe(true)
      g.drag(1)
      g.release()
      g.tick(4)
      expect(g.coins).toBeGreaterThan(before)
      expect(income).toBe(g.coins)
    }
})
it('P04.01 双队满载重复撤回保留手动入口', () => {
  let g = new Game(undefined, undefined, 41)
  for (const i of [0, 1]) {
    expect(g.assign(i, i)).toBe(true)
    expect(g.assign(i, i)).toBe(true)
  }
  g.tick(0.6)
  expect(g.assign(null)).toBe(true)
  expect(g.assign(null)).toBe(true)
  expect(g.intent(0)).toBe('release')
  expect(g.assign(0, 1)).toBe(false)
  g = Game.restore(g.checkpoint())
  g.tick(4)
  expect(g.begin()).toBe(true)
  expect(g.teams[1].target).toBe(1)
  expect(g.current.flightId).toBe(1)
})
it('P04.02 施工队计划在不同步长内独立运行', () => {
  const run = (hz: number) => {
    const g = new Game(undefined, undefined, 41, 'world')
    g.assign(0)
    for (let i = 0; i < 60 * hz; i++) g.tick(1 / hz)
    expect(g.current.crewPlan.target).toBeLessThanOrEqual(36)
    expect(g.current.maxHeight).toBe(8)
    g.assign(null)
    g.tick(4)
    const money = g.coins
    g.tick(4)
    expect(g.coins).toBe(money)
    return [g.current.topK, g.totals()]
  }
  expect(run(60)).toEqual(run(144))
  expect(run(1 / 60)).toEqual(run(60))
})
it('P04.03 白名单不按镜头改线，空队列待命', () => {
  let g = new Game(undefined, undefined, 41, 'world')
  g.teams[0].policy = 1
  expect(g.route(0, [], null)).toBe(true)
  g.tick(1)
  expect(g.crew).toBeNull()
  expect(g.route(0, [6, 1, 0], 0)).toBe(true)
  g.tick(1)
  expect(g.crew).toBe(1)
  g = Game.restore(g.checkpoint())
  g.overview()
  g.tick(600)
  expect(g.businessOpen).toBe(true)
  expect(g.crew).toBeNull()
  expect(g.buildings[2].flightId).toBe(0)
  expect(g.route(0, [2, 2], null)).toBe(false)
})
it('P04.04 主项封顶后仅买一次指定备选', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  for (let i = 0; i < 5; i++) {
    g.assign(i)
    g.tick(300)
  }
  g.levels[0] = g.cap(0)
  g.invest(0, 100, 1)
  const r = Game.restore(g.checkpoint())
  r.coins = r.debt.due + 120
  expect(r.settleInvestment()).toBe(true)
  expect(r.lastPurchase?.skill).toBe(1)
  expect(r.settleInvestment()).toBe(false)
  expect(r.coins).toBe(r.debt.due + 100)
})
it('P04.05 最终站协作只补一次', () => {
  let g = new Game(undefined, undefined, 41, 'world')
  expect(g.authorized('autoBreak')).toBe(false)
  for (let i = 0; i < 7; i++) {
    g.assign(i)
    g.tick(300)
  }
  expect(g.authorized('cooperation')).toBe(false)
  g.cooperation = true
  const base = Game.restore(g.checkpoint())
  base.cooperation = false
  g.tick(20)
  base.tick(20)
  g = Game.restore(g.checkpoint())
  g.tick(30)
  base.tick(30)
  expect(g.coins - base.coins).toBe(1)
})
import { applyGear, effectSet } from '../src/core/effects'
it('P05.01 注册顺序固定，重复无叠加，不认识的效果不执行', () => {
  expect(effectSet(['watch', 'helmet', 'watch', 'unknown' as never])).toEqual(['helmet', 'watch'])
  expect(applyGear({ speed: 1, power: 8, work: 1, gain: 1 }, ['watch', 'watch']).speed).toBe(2)
})
it('P05.02 后台候选稳定、可放弃且不可重复选择', () => {
  const g = new Game(undefined, undefined, 41)
  g.draft = true
  g.assign(0)
  g.assign(1, 1)
  g.tick(350)
  const first = g.choices(0),
    second = g.choices(1)
  expect(g.choose(0, first[0])).toBe(true)
  const r = Game.restore(g.checkpoint())
  r.select(1)
  expect(r.choices(1)).toEqual(second.filter((x) => x !== first[0]))
  expect(r.decline(1)).toBe(true)
  expect(r.choose(1, second[0])).toBe(false)
  expect(r.finished).toBe(true)
})
it('P05.03 非字符串伪装收藏与未知收藏整档拒绝', () => {
  const save = JSON.parse(new Game().checkpoint())
  for (const collection of [[['helmet']], ['unknown'], ['plan', 'plan']])
    expect(() => Game.restore(JSON.stringify({ ...save, collection }))).toThrow('遗物无效')
})
it('P05.04 多来源逐次排队，揭晓后固定金额', () => {
  const g = new Game()
  g.surprise.earn(0, 0.25, 1)
  g.surprise.earn(0, 0.25, 0)
  g.openPrize()
  const save = JSON.parse(g.checkpoint())
  save.surprise.award.coins = 17
  const r = Game.restore(JSON.stringify(save))
  expect(r.rewardView()?.site).toBe(1)
  r.openPrize()
  r.openPrize()
  expect(r.coins).toBe(17)
  expect(r.rewardView()?.site).toBe(0)
  save.surprise.origins = [9]
  expect(() => Game.restore(JSON.stringify(save))).toThrow()
})
import { options } from '../src/core/presentation'
it('P05.05 展示项不可变，文字与资源键独立', () => {
  const list = options(['helmet', 'relay'])
  expect(list[0].asset).toBe('relic.helmet')
  expect(Object.isFrozen(list[1])).toBe(true)
  expect(Object.isFrozen(list)).toBe(true)
})
it('P05.06 边界种子无表现层的跨周目领取与装备矩阵', () => {
  for (const seed of [0, 4294967295]) {
    const g = new Game(undefined, undefined, seed, 'world')
    g.rhythm.active = ['relay']
    for (let i = 0; i < 7; i++) {
      g.assign(i)
      g.tick(300)
    }
    const r = g.rewardView()!
    g.respond(r.rewardId, 'open')
    const award = g.rewardView()!
    expect(g.respond(award.rewardId, 'claim')).toBe(true)
    expect(g.respond(award.rewardId, 'claim')).toBe(false)
    g.prepare()
    g.equip(['plan', 'watch'])
    const n = g.nextRun()!
    expect(n.rhythm.active).toEqual([])
    expect(n.rewardView()).toBeNull()
    expect(n.respond(award.rewardId, 'claim')).toBe(false)
    expect(n.current.crewPlan.growth).toBeCloseTo(g.current.crewPlan.growth * 2)
    n.begin()
    n.drag(1)
    n.release()
    const base = new Game()
    base.begin()
    base.drag(1)
    base.release()
    expect(n.current.flightSeconds).toBeLessThan(base.current.flightSeconds)
  }
})
it('P06.01 还款不透支，重复节点不收费，损坏节点拒绝', () => {
  const g = new Game()
  g.coins = 30
  expect(g.repay(31)).toBe(false)
  expect(g.repay(20)).toBe(true)
  g.debt.mark(1, 0)
  g.debt.mark(1, 0)
  g.tick(200)
  const r = Game.restore(g.checkpoint())
  expect(r.debt.due).toBe(1000)
  expect(r.coins + r.debt.paid).toBe(30)
  r.debt.checkpoints.push('1/00')
  expect(() => Game.restore(r.checkpoint())).toThrow()
})
it('P06.02 五区通行资格独立于当前镜头与未还款', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  for (let i = 0; i < 7; i++) {
    expect(g.finished).toBe(false)
    g.assign(i)
    g.tick(350)
    const before = g.milestones
    g.select(0)
    expect(Game.restore(g.checkpoint()).milestones).toEqual(before)
  }
  expect(g.milestones.length).toBe(5)
  expect(g.debt.due).toBeGreaterThan(0)
  expect(g.finished).toBe(true)
})
it('P06.03 三周目连续确认、取消、准备状态恢复', () => {
  let g = new Game(undefined, undefined, 41)
  for (let run = 1; run <= 3; run++) {
    expect(g.run).toBe(run)
    g.rhythm.active = ['relay']
    g.assign(0)
    g.assign(1, 1)
    g.tick(400)
    const before = g.checkpoint()
    expect(g.prepare()).toBe(true)
    g.equip(['helmet'])
    expect(g.cancelPreparation()).toBe(true)
    expect(g.checkpoint()).toBe(before)
    g.prepare()
    g.equip(['watch'])
    const c = Game.restore(g.checkpoint())
    const n = g.nextRun()!
    expect(n.checkpoint()).toBe(c.nextRun()!.checkpoint())
    expect(g.nextRun()).toBeUndefined()
    expect(n.visualSeed).not.toBe(g.visualSeed)
    expect(n.coins).toBe(0)
    expect(n.crew).toBeNull()
    expect(n.equipped).toEqual(['watch'])
    expect(n.debt.paid).toBe(g.debt.paid)
    g = n
  }
})
import { serialize, decode, writeSave } from '../src/storage'
it('P06.04 导入隔离与原始备份不随轮转丢失', () => {
  const g = new Game(undefined, undefined, 41, 'world', false)
  expect(() => decode(serialize(g, true), false, true)).toThrow()
  expect(decode(serialize(g, false), false, true).checkpoint()).toBe(g.checkpoint())
  const m = new Map([['s', 'old']])
  const st = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => m.set(k, v),
    removeItem: (k: string) => m.delete(k),
  } as unknown as Storage
  writeSave(st, 's', 'next')
  writeSave(st, 's', 'latest')
  expect(m.get('s.original')).toBe('old')
  st.setItem = () => {
    throw Error('quota')
  }
  expect(() => writeSave(st, 's', 'lost')).toThrow()
  expect(m.get('s')).toBe('latest')
})
import { configQuery } from '../src/labPanel'
import { labConfig, prepareLab } from '../src/lab'
it('P07.01 参数边界与固定实验', () => {
  for (const d of [
    { coins: -1 },
    { version: 2 },
    { policy: 9 },
    { curve: 'unknown' },
    { coins: '9' },
    { site: 10 },
  ])
    expect(() => configQuery({ version: 1, ...d })).toThrow()
  const c = labConfig(configQuery({ version: 1, relic: 'plan', site: 1, prize: 2 }))
  const start = () => prepareLab(new Game(undefined, undefined, c.seed, 'world'), c)
  expect(start().checkpoint()).toBe(start().checkpoint())
  expect(start().equipped).toEqual(['plan'])
})
import { analyze } from '../src/analysis'
it('P07.02 有界汇总跨切楼守恒', () => {
  const g = new Game(undefined, undefined, 41),
    m = analyze(g)
  g.onEvent = m.observe
  expect(m.snapshot().perMinute).toBeNull()
  g.assign(0)
  g.tick(15)
  g.buy(0)
  g.select(1)
  g.tick(9000)
  const s = m.snapshot()
  expect(s.earned - s.spent).toBe(s.balance)
  expect(Object.values(s.channels).reduce((a, b) => a + b)).toBe(s.earned)
  expect(Object.keys(s.channels).length).toBeLessThan(20)
  expect(s.utilization[0]).toBeGreaterThan(0)
})
import { simulate } from '../src/simulate'
it('P07.03 机器人重放和截止', () => {
  const a = simulate({ seed: 41, strategy: 'plain' })
  expect(a.reason).toBeNull()
  expect(a.timeline[0].flights).toBe(116)
  expect(simulate(a.replay)).toEqual(a)
  const b = simulate({ ...a.replay, hz: 144 })
  expect(b.timeline.map((t) => t.flights)).toEqual(a.timeline.map((t) => t.flights))
  expect(simulate({ ...a.replay, limit: 1 }).reason).toBe('limit')
})
it('P07.04 通行候选只在模拟实例生效', () => {
  const input = { seed: 41, strategy: 'farm' as const, hz: 30 }
  const low = simulate({ ...input, passPercent: 5 }),
    high = simulate({ ...input, passPercent: 15 })
  if (!('farmIncome' in high && 'farmIncome' in low)) throw Error('未完成')
  expect(high.farmIncome).toBeGreaterThan(low.farmIncome!)
  expect(new Game().passPercent).toBe(10)
})
it('P08.04 次周目实验与待领奖组合按同一周目生成', () => {
  const c = labConfig(new URLSearchParams('relic=watch&prize=1&pending=1&site=2'))
  const r = prepareLab(new Game(undefined, undefined, c.seed, 'world'), c)
  expect(r.rewardView()?.rewardId).toBe('2-1')
  expect(r.debt.checkpoints).toEqual(['2/0'])
})
it('P08.04 深空楼手动末趟预约的停工计划在交付时失效', () => {
  const g = prepareLab(
    new Game(undefined, undefined, 41, 'world', false),
    labConfig(new URLSearchParams('site=6')),
  )
  const b = g.current
  for (let i = 0; i < 400 && !b.delivered; i++) {
    expect(g.begin()).toBe(true)
    g.drag(1)
    g.release()
    if (b.topK[0] === 87 && b.topK[1] === 88) {
      expect(g.assign(6)).toBe(true)
      expect(g.plan(6)).toBe(true)
      expect(g.plannedStop).toBe(4)
      g.tick(5)
      expect(b.delivered).toBe(true)
      expect(g.plannedStop).toBe(0)
      const stale = JSON.parse(g.checkpoint())
      stale.plannedStop = 4
      const saved = Game.restore(JSON.stringify(stale), false)
      expect(saved.crew).toBeNull()
      expect(saved.plannedStop).toBe(0)
      return
    }
    g.tick(4)
  }
  throw Error('未到达预期末趟')
})
it('P08.04 正式导入拒绝伪装成普通档的实验天赋', () => {
  const g = new Game(undefined, undefined, 41, 'world', false)
  g.rhythm.active = ['relay']
  expect(() => decode(serialize(g, false), false, true)).toThrow()
})
