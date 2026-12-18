import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
function fire(g: Game) {
  expect(g.begin()).toBe(true)
  g.drag(1)
  g.release()
}
it('A01 双窗口端点', () => {
  for (const ms of [-500, -301, -300, -101, -100, 0, 100, 101, 180, 181]) {
    const g = new Game()
    fire(g)
    g.tick(g.current.flightSeconds + ms / 1000)
    const b = Game.restore(g.checkpoint()).current
    expect(b.tryTap()).toBe(
      ms < -300 || ms > 180 ? 'outside' : ms < -100 ? 'early' : ms <= 100 ? 'accepted' : 'late',
    )
    if (ms > 180) expect(b.begin()).toBe(true)
  }
})
it('A03 逆序发放及在途恢复守恒', () => {
  for (const work of [1, 2, 3, 4]) {
    const sums = [0, 0.35, 1].map((share) => {
      const g = new Game(undefined, undefined, 23)
      g.levels[2] = work
      g.landingShare = share
      fire(g)
      g.tick(g.current.profile!.upTime + 0.35)
      const copy = Game.restore(g.checkpoint())
      const floors: number[] = []
      copy.onEvent = (e) => {
        if (e.source === 'descent') floors.push(e.floor)
      }
      copy.tick(2)
      g.tick(2)
      expect(copy.coins).toBe(g.coins)
      expect(floors).toEqual([...floors].sort((a, b) => b - a))
      return g.coins
    })
    expect(new Set(sums).size).toBe(1)
  }
})
it('A04 两楼独立停站与分步一致', () => {
  const run = (step: number) => {
    const g = new Game(undefined, undefined, 41)
    for (const b of g.buildings) {
      b.delivered = true
      b.litCount = b.spec.floors
      b.topK.fill(b.spec.floors)
    }
    const logs = [[], []] as string[][]
    g.onEvent = (e) => {
      if (e.source === 'operation') logs[e.index].push(e.floor + '@' + e.at!.toFixed(5))
    }
    for (let i = 0; i < 120 / step; i++) g.tick(step)
    expect(logs[0].length).toBeGreaterThan(10)
    expect(logs[0]).not.toEqual(logs[1])
    if (step === 120)
      console.log(
        'station counts',
        logs.map((x) => x.length),
      )
    return logs
  }
  expect(run(1 / 60)).toEqual(run(120))
  expect(run(1 / 144)).toEqual(run(120))
})
it('B01 全完工零余额可免费接管且不依赖判定或运营', () => {
  const g = new Game(undefined, 36, 14)
  g.assign(0)
  g.tick(40)
  const b = g.current
  b.requestBase()
  g.tick(6)
  g.coins = 0
  const copy = Game.restore(g.checkpoint())
  expect(copy.canActivelyProgress()).toBe(true)
  fire(copy)
  copy.tick(copy.current.flightSeconds)
  expect(copy.coins).toBe(14)
})
it('B02 债务按节点结转且无时间催收', () => {
  const g = new Game()
  g.coins = 600
  g.debt.mark(1, 0)
  g.debt.mark(1, 0)
  expect(g.repay()).toBe(true)
  expect(g.coins).toBe(0)
  const b = Game.restore(g.checkpoint())
  b.tick(500)
  b.debt.mark(1, 0)
  expect(b.debt.due).toBe(400)
  fire(b)
  b.tick(3)
  expect(b.coins).toBeGreaterThan(0)
  b.coins = 9400
  expect(b.repay(9400)).toBe(true)
  b.debt.mark(2, 1)
  expect(b.debt.outstanding).toBe(0)
})
it('B03 正常双楼结束、准备恢复、锁定装备', () => {
  const g = new Game()
  for (const i of [0, 1]) {
    g.assign(i)
    g.tick(400)
  }
  expect(g.equip(['helmet'])).toBe(false)
  expect(g.prepare()).toBe(true)
  g.equip(['helmet'])
  const copy = Game.restore(g.checkpoint())
  const next = copy.nextRun()!
  expect(next.current.maxHeight).toBe(9)
  expect(next.run).toBe(2)
  expect(next.coins).toBe(0)
  expect(next.equip([])).toBe(false)
  expect(copy.nextRun()).toBeUndefined()
})
it('B04 正常零余额五阶段无队伍不升级，返回并结转', () => {
  const g = new Game(undefined, undefined, 41, 'world', false)
  expect(g.select(6)).toBe(false)
  for (const b of g.buildings) {
    expect(g.select(b.spec.id)).toBe(true)
    for (let n = 0; n < 400 && !b.delivered; n++) {
      fire(g)
      g.tick(2.5)
    }
    expect(b.delivered).toBe(true)
  }
  expect(g.milestones.length).toBe(5)
  expect(g.debt.checkpoints.length).toBe(5)
  const c = Game.restore(g.checkpoint())
  expect(c.select(0)).toBe(true)
  expect(c.prepare()).toBe(true)
  expect(c.nextRun()?.buildings.length).toBe(10)
})
it('B07 承诺和领取均可恢复', () => {
  const g = new Game(undefined, undefined, 41)
  expect(g.openPrize()).toBe(false)
  g.surprise.earn(0, 1)
  const c = Game.restore(g.checkpoint())
  g.openPrize()
  c.openPrize()
  expect(c.surprise).toEqual(g.surprise)
  const locked = Game.restore(c.checkpoint())
  locked.openPrize()
  const paid = Game.restore(locked.checkpoint())
  paid.openPrize()
  expect(paid.coins).toBeGreaterThan(0)
  expect(paid.coins).toBe(locked.coins)
  expect(paid.surprise.pending).toBe(3)
})
it('B08 在途双队调度互斥和恢复', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  expect(g.assign(0)).toBe(true)
  expect(g.assign(0, 1)).toBe(false)
  expect(g.assign(1, 1)).toBe(true)
  g.tick(0.7)
  expect(g.buildings.filter((b) => b.autoFlight)).toHaveLength(2)
  g.assign(null, 1)
  expect(g.intent(1)).toBe('release')
  const c = Game.restore(g.checkpoint())
  g.tick(3)
  c.tick(3)
  expect(c.checkpoint()).toBe(g.checkpoint())
  expect(c.buildings[1].begin()).toBe(true)
})
it('B08 自动接班和独立判定跨刷新率稳定', () => {
  const run = (hz: number) => {
    const g = new Game(undefined, undefined, 41, 'world')
    g.teams.forEach((t) => (t.policy = 1))
    const hits: string[] = []
    g.onEvent = (e) => {
      if (e.kind === 'apex' && g.buildings[e.index].autoHit)
        hits.push(e.index + '-' + g.buildings[e.index].flightId)
    }
    if (hz === 30) g.overview()
    for (let i = 0; i < 1200 * hz && !g.finished; i++) g.tick(1 / hz)
    expect(
      g.finished,
      JSON.stringify(g.buildings.map((b) => [b.height, b.autoGrowth, b.phase, b.flightId, b.spec.floors])),
    ).toBe(true)
    expect(hits.length).toBeGreaterThan(0)
    return hits
  }
  for (const hz of [60, 120, 144]) expect(run(hz)).toEqual(run(30))
})
it('B08 撤回后另一队不会抢占，手动重新派遣解除保留', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  g.assign(0)
  g.tick(0.6)
  g.assign(null)
  g.teams[1].policy = 1
  g.tick(200)
  expect(g.current.auto).toBe(false)
  expect(g.assign(0)).toBe(true)
  expect(g.current.manualPriority).toBe(false)
})

import legacy from './fixtures/16fcc1b.json'
it('R01 恢复 16fcc1b 双楼分别手动与自动的在途记录，余额与原版一致', () => {
  const g = Game.restore(JSON.stringify(legacy.save))
  g.tick(1.8)
  expect(g.coins).toBe(legacy.expected)
  expect(g.buildings.map((b) => b.flightId)).toEqual([1, 1])
})
it('R01 不规则长帧、后台与中途恢复不改变每楼入账及交付', () => {
  const run = (steps: number[], resume: boolean) => {
    let g = new Game(undefined, undefined, 41, 'world')
    g.teams.forEach((t) => (t.policy = 1))
    const amounts = Array.from({ length: 7 }, () => [] as string[])
    if (resume) g.overview()
    let elapsed = 0,
      i = 0
    const record = () => {
      g.onEvent = (e) => {
        if (e.kind === 'coin' || e.kind === 'delivery')
          amounts[e.index].push([e.source, e.floor, e.amount, e.at!.toFixed(4)].join('/'))
      }
    }
    record()
    while (elapsed < 900) {
      const dt = Math.min(900 - elapsed, steps[i++ % steps.length])
      g.tick(dt)
      elapsed += dt
      if (resume && i % 43 === 0) {
        g = Game.restore(g.checkpoint())
        record()
      }
    }
    expect(g.finished).toBe(true)
    return { coins: g.coins, amounts }
  }
  const a = run([0.012, 0.033, 0.1, 1.1, 4.07, 13.11], true)
  const b = run([1 / 30], false)
  expect(a.coins).toBe(b.coins)
  for (let i = 0; i < 7; i++) {
    const log = a.amounts[i],
      reference = b.amounts[i]
    const first = log.findIndex((e, n) => e !== reference[n])
    expect([log.length, log[first]]).toEqual([reference.length, reference[first]])
  }
})

it('R01 后期施工队每分钟产出可超过同楼普通手动，自动命中不计入真人节奏', () => {
  function measure(auto: boolean) {
    const g = new Game(undefined, undefined, 41, 'world')
    for (let id = 0; id < 4; id++) {
      g.assign(id)
      g.tick(250)
    }
    expect(g.select(4)).toBe(true)
    while (g.buy(0)) {} // Both routes invest the same earned balance in power.
    let income = 0
    g.onEvent = (e) => {
      if (e.index === 4 && (e.source === 'floor' || e.source === 'descent')) income += e.amount
    }
    if (auto) g.assign(4)
    for (let i = 0; i < 60 * 60; i++) {
      if (!auto && g.current.phase === 'idle') fire(g)
      g.tick(1 / 60)
    }
    expect(g.rhythm.successes).toBe(0)
    return income
  }
  const manual = measure(false),
    auto = measure(true)
  expect(auto).toBeGreaterThan(manual)
})
it('R01 第二支队伍和自动成长按楼解锁，预约原趟在途可恢复', () => {
  const g = new Game(undefined, undefined, 41, 'world', false)
  expect(g.teamCount).toBe(0)
  for (let i = 0; i < 150 && !g.current.delivered; i++) {
    fire(g)
    g.tick(4)
  }
  expect(g.teamCount).toBe(1)
  g.assign(1)
  g.tick(250)
  expect(g.teamCount).toBe(2)
  g.assign(2)
  g.tick(0.7)
  g.assign(3)
  const copy = Game.restore(g.checkpoint(), false)
  expect(copy.intent(0)).toBe('move')
  copy.tick(copy.buildings[2].timeToLand)
  expect(copy.buildings[2].autoGrowth).toBeGreaterThan(0)
  expect(copy.buildings[3].autoGrowth).toBe(0)
  expect(copy.buildings[3].flightId).toBe(0)
})
