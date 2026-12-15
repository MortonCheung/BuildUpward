import { describe, expect, it } from 'vitest'
import { countAt, insertTopK } from '../src/core/construction'
import { rules } from '../src/core/config'
import { Game, type GameEvent } from '../src/core/game'

function launch(game: Game, charge = 1) {
  expect(game.begin()).toBe(true)
  game.drag(charge)
  expect(game.release()).toBe(true)
  return game.current.timeToLand
}

// 按高度取样（与运动曲线解耦）：推进到指定世界高度。
function toHeight(game: Game, height: number) {
  const b = game.current
  for (let i = 0; i < 20000 && b.y < height; i++) game.tick(1 / 240)
  return b
}

describe('施工', () => {
  it('遵循策划示例，不去重，饱和区域不再变化', () => {
    const start = [2, 2, 4, 9]
    const next = insertTopK(start, 7)
    expect(start).toEqual([2, 2, 4, 9])
    expect(next).toEqual([2, 4, 7, 9])
    expect(insertTopK(next, 1)).toEqual(next)
    expect(insertTopK(next, 4)).toEqual([4, 4, 7, 9])
  })

  it('任意高度序列与逐层计算等价', () => {
    let top = [0, 0, 0, 0]
    const history: number[] = []
    for (let i = 1; i < 100; i++) {
      const height = (i * 7) % 37
      history.push(height)
      top = insertTopK(top, height)
      for (let f = 1; f <= 36; f++) {
        expect(countAt(top, f)).toBe(Math.min(4, history.filter((h) => h >= f).length))
      }
    }
  })

  it('上升时按发射快照覆盖，逐层独立掷骰，跨多层不重复', () => {
    let rolls = 0
    const g = new Game(() => ++rolls % 2)
    const b = g.current
    const events: GameEvent[] = []
    g.onEvent = (e) => events.push(e)
    launch(g)
    toHeight(g, 6)
    expect(b.topK).toEqual([2, 4, 6, 6])
    expect(rolls).toBe(6)
    expect(g.coins).toBe(13)
    toHeight(g, 8)
    expect(b.topK).toEqual([2, 4, 6, 8])
    expect(b.progress).toBeCloseTo(20 / 144)
    expect(g.coins).toBe(21)
    g.tick(b.timeToLand + 0.01)
    expect(rolls).toBe(8)
    expect(g.coins).toBe(24)
    expect(events.filter((e) => e.source === 'floor').map((e) => e.floor)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(events.filter((e) => e.source === 'landing').map((e) => e.amount)).toEqual([3])
    expect(events.filter((e) => e.kind === 'coin').reduce((n, e) => n + e.amount, 0)).toBe(g.coins)
  })

  it('低层饱和后没有普通收入，仍继续自然成长', () => {
    const g = new Game()
    for (let i = 0; i < 5; i++) {
      launch(g, 0.05)
      g.tick(5)
    }
    const before = g.coins
    launch(g, 0.05)
    g.tick(5)
    expect(g.coins).toBe(before)
    expect(g.current.maxHeight).toBe(14)
  })

  it('百万层保留四个高度，跳过已饱和区间，连续 100 趟后可操作', () => {
    const n = 1_000_000
    let rolls = 0,
      launches = 0
    const g = new Game(() => {
      rolls++
      return 1
    }, n)
    g.onEvent = (e) => {
      if (e.kind === 'launch') launches++
    }
    for (let i = 0; i < 100; i++) {
      launch(g)
      g.tick(4)
      expect(g.current.topK.length).toBe(4)
    }
    expect(rolls).toBe(n * 4 - Math.floor(n / 3) - Math.floor((2 * n) / 3) - n)
    expect(launches).toBe(100)
    expect(g.current.progress).toBe(1)
    expect(g.current.phase).toBe('idle')
  })
})

describe('输入与结算', () => {
  it('防止空按、重复松手及非待机重新拖动', () => {
    const g = new Game()
    g.begin()
    g.drag(-1)
    expect(g.release()).toBe(false)
    g.begin()
    g.drag(2)
    expect(g.current.charge).toBe(1)
    g.cancel()
    expect(g.release()).toBe(false)
    launch(g, 0.5)
    expect(g.begin()).toBe(false)
    g.cancel()
    g.drag(1)
    expect(g.release()).toBe(false)
    toHeight(g, 4) // 抵达顶点（目标 4 层）
    expect(g.current.y).toBe(4)
    g.tick(g.current.timeToLand) // 精确触底
    expect(g.current.y).toBeCloseTo(0, 10)
    expect(g.begin()).toBe(false)
    g.tick(rules.lateWindow + 0.01)
    expect(g.begin()).toBe(true)
  })

  it('跨帧、跨落点与不同落地比例均不改变每趟普通收益', () => {
    function run(dt: number, share: number) {
      let i = 0
      const g = new Game(() => (++i % 7) / 7)
      const totals = []
      for (const ratio of [1, 0.3, 1, 0.6, 1]) {
        g.landingShare = share
        launch(g, ratio)
        g.landingShare = 1 - share
        for (let t = 0; t < 5; t += dt) g.tick(dt)
        totals.push(g.coins)
      }
      return [totals, g.current.topK, g.current.maxHeight, i]
    }
    const reference = run(1 / 144, 0)
    for (const share of [0, 0.15, 0.5, 1])
      for (const dt of [5, 1 / 24, 1 / 144]) expect(run(dt, share)).toEqual(reference)
  })

  it('升级只影响后续飞行，效率只改变高度成长', () => {
    const g = new Game()
    expect(g.buy(0)).toBe(false)
    g.coins = 70
    const t = launch(g)
    for (const i of [0, 1, 2]) expect(g.buy(i)).toBe(true)
    expect(g.coins).toBe(0)
    expect(g.current.timeToLand).toBe(t)
    g.tick(5)
    expect(g.current.maxHeight).toBe(12)
    expect(launch(g, 8 / 12)).toBeLessThan(t)
    g.tick(5)
    expect(g.current.count(8)).toBe(2)
    expect(g.current.maxHeight).toBe(14)
  })
})

describe('速度数据接口', () => {
  it('motion 暴露真实运动状态，表现层不需反推速度', () => {
    const g = new Game()
    const b = g.current
    // 待机：静止。
    expect(b.motion.speed).toBe(0)
    expect(b.motion.direction).toBe(0)
    launch(g, 1)
    // 上升：正速度、减速、顶点倒计时可读。
    const up = b.motion
    expect(up.speed).toBeGreaterThan(0)
    expect(up.accel).toBeLessThan(0)
    expect(up.direction).toBe(1)
    expect(up.timeToApex).toBeGreaterThan(0)
    expect(up.impactSpeed).toBeGreaterThan(0)
    // 推进到下落段：负速度。
    toHeight(g, 8)
    g.tick(g.current.timeToLand * 0.5)
    const down = b.motion
    expect(down.speed).toBeLessThan(0)
    expect(down.direction).toBe(-1)
    expect(down.timeToLand).toBeGreaterThan(0)
    expect(down.timeToApex).toBe(0)
  })
})

describe('连击', () => {
  it('提前点中须等待落地，普通款先到账，压簧后自动续发', () => {
    const g = new Game(() => 1)
    const events: GameEvent[] = []
    g.onEvent = (e) => events.push(e)
    const t = launch(g, 0.5)
    g.tick(t - 0.5)
    expect(g.current.qteSoon).toBe(true)
    expect(g.tap()).toBe(false)
    g.tick(0.4)
    expect(g.tap()).toBe(true)
    expect(g.tap()).toBe(false)
    expect(g.current.combo).toBe(0)
    expect(g.current.phase).toBe('down')
    g.tick(0.1)
    expect(g.current.phase).toBe('rebound')
    expect(g.current.combo).toBe(1)
    expect(g.begin()).toBe(false)
    expect(g.coins).toBe(6 + rules.bonusCoins)
    g.tick(rules.reboundSeconds)
    expect(g.current.phase).toBe('up')
    expect(g.current.releaseCharge).toBeCloseTo(0.5 + rules.reboundBoost)
    expect(events.filter((e) => e.kind === 'launch')).toHaveLength(2)
  })

  it('连续命中 5 次，分别覆盖窗口端点与提前、落地判定，漏点只结束连击', () => {
    const g = new Game()
    const events: GameEvent[] = []
    g.onEvent = (e) => events.push(e)
    launch(g)
    for (const [i, offset] of [-rules.earlyWindow, rules.lateWindow, 0, -0.05, 0.1].entries()) {
      g.tick(g.current.timeToLand + offset)
      expect(g.tap()).toBe(true)
      expect(g.tap()).toBe(false)
      expect(g.begin()).toBe(false)
      g.tick(rules.reboundSeconds + Math.max(0, -offset) + 0.01)
      expect(g.current.phase).toBe('up')
      expect(g.current.combo).toBe(i + 1)
      expect(g.current.flightAge).toBeCloseTo(0.01)
    }
    g.tick(g.current.timeToLand)
    const coins = g.coins
    g.tick(rules.lateWindow + 0.01)
    expect(g.tap()).toBe(false)
    expect(g.coins).toBe(coins)
    expect(g.current.combo).toBe(0)
    expect(g.current.height).toBe(13)
    expect(g.current.maxHeight).toBe(14)
    expect(g.current.topK).toEqual([10, 11, 12, 13])
    expect(g.current.phase).toBe('idle')
    expect(events.filter((e) => e.kind === 'launch')).toHaveLength(6)
    expect(events.filter((e) => e.kind === 'land')).toHaveLength(6)
    expect(events.filter((e) => e.source === 'combo').map((e) => e.amount)).toEqual([5, 10, 15, 20, 25])
    expect(events.filter((e) => e.kind === 'coin').reduce((n, e) => n + e.amount, 0)).toBe(coins)
    expect(g.begin()).toBe(true)
  })
})

describe('共享建设与交付', () => {
  it('全局技能共用，视角切换保留飞行轨迹、施工与各自成长，不送免费判定', () => {
    const g = new Game(() => 1)
    const [a, b] = g.buildings
    expect(b.height).toBe(0)
    const t = launch(g)
    g.tick(t / 4)
    const h = a.y
    g.overview()
    expect(g.begin()).toBe(false)
    expect(a.y).toBe(h)
    expect(g.select(1)).toBe(true)
    launch(g)
    g.tick(t * 0.75)
    expect(g.tap()).toBe(false)
    expect(a.qteOpen).toBe(true)
    g.tick(3)
    expect(a.combo).toBe(0)
    expect(a.maxHeight).toBe(9)
    expect(b.maxHeight).toBe(7)
    expect(b.topK).toEqual([0, 0, 0, 6])
    const coins = g.coins
    expect(g.buy(0)).toBe(true)
    expect(g.coins).toBe(coins - 20)
    expect(a.maxHeight).toBe(12)
    expect(b.maxHeight).toBe(10)
    expect(g.select(0)).toBe(true)
    expect(a.topK).toEqual([2, 4, 6, 8])
    expect(g.begin()).toBe(true)
    g.drag(1)
    g.overview()
    expect(a.phase).toBe('idle')
    expect(g.release()).toBe(false)
    expect(g.select(99)).toBe(false)
  })

  it('达到楼顶与低层饱和均不足以交付，最后下降通电，落地只奖励一次', () => {
    const g = new Game(() => 1, 36)
    const b = g.current
    const events: GameEvent[] = []
    g.onEvent = (e) => events.push(e)
    const hooks: number[] = []
    g.onDelivery = (spec) => hooks.push(spec.id)
    for (let i = 0; i < 2; i++) {
      launch(g)
      g.tick(5)
      expect(b.height).toBe(36)
      expect(b.topK[0]).toBeGreaterThan(0)
      expect(b.delivered).toBe(false)
      expect(g.cap(0)).toBe(rules.initialCap)
    }
    const t = launch(g)
    g.tick(t - 0.1)
    expect(b.delivering).toBe(true)
    expect(b.progress).toBe(1)
    expect(b.delivered).toBe(false)
    expect(g.tap()).toBe(false)
    g.tick(0.1 + rules.operationSeconds - 0.01)
    expect(b.delivered).toBe(true)
    expect(b.delivering).toBe(false)
    expect(g.cap(0)).toBe(rules.branchCap)
    expect(g.cap(1)).toBe(rules.initialCap)
    expect(events.filter((e) => e.source === 'operation')).toHaveLength(0)
    const before = g.coins
    g.tick(0.01)
    expect(g.coins).toBe(before + 1)
    launch(g)
    g.tick(20)
    expect(g.coins).toBe(before + 5)
    expect(events.filter((e) => e.kind === 'delivery')).toHaveLength(1)
    expect(events.filter((e) => e.source === 'delivery').map((e) => e.amount)).toEqual([
      b.spec.deliveryReward,
    ])
    expect(hooks).toEqual([0])
  })

  it('已确认的提前判定在离开后仍只触发一次续发', () => {
    const g = new Game()
    g.tick(launch(g) - 0.1)
    expect(g.tap()).toBe(true)
    g.select(1)
    g.tick(5)
    expect(g.current.height).toBe(0)
    g.select(0)
    expect(g.current.topK).toEqual([4, 6, 8, 9])
    expect(g.current.combo).toBe(0)
  })
})
