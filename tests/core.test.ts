import { describe, expect, it } from 'vitest'
import { countAt, insertTopK } from '../src/core/construction'
import { rules } from '../src/core/config'
import { Game } from '../src/core/game'

function launch(game: Game, charge = 1) {
  expect(game.begin()).toBe(true)
  game.drag(charge)
  expect(game.release()).toBe(true)
  return game.timeToLand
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

  it('上升时实时覆盖，跨层不会重复计数，下落只加经验', () => {
    const g = new Game(() => 1)
    const seconds = launch(g)
    g.tick(seconds / 4)
    expect(g.y).toBe(6)
    expect(g.topK).toEqual([2, 4, 6, 6])
    expect(g.coins).toBe(12)
    expect(g.xp).toBe(0)
    g.tick(seconds / 4)
    expect(g.topK).toEqual([2, 4, 6, 8])
    expect(g.progress).toBeCloseTo(20 / 144)
    expect(g.coins).toBe(20)
    g.tick(seconds / 2)
    expect(g.xp).toBe(12)
    expect(g.coins).toBe(20)
    expect(g.maxHeight).toBe(9)
  })

  it('低层饱和后仍可成长，持续满拉可达 100%', () => {
    const g = new Game()
    for (let n = 0; n < 5; n++) {
      launch(g, 0.05)
      g.tick(5)
    }
    const before = [g.coins, g.xp]
    launch(g, 0.05)
    g.tick(5)
    expect([g.coins, g.xp]).toEqual(before)
    expect(g.maxHeight).toBe(14)
    for (let i = 0; i < 35; i++) {
      launch(g)
      g.tick(5)
    }
    expect(g.progress).toBe(1)
    expect(g.maxHeight).toBe(rules.floors)
  })
})

describe('状态与运动', () => {
  it('拒绝重复输入、零力度及取消后的松手', () => {
    const g = new Game()
    g.begin()
    g.drag(-1)
    expect(g.release()).toBe(false)
    g.begin()
    g.drag(2)
    expect(g.charge).toBe(1)
    g.cancel()
    expect(g.release()).toBe(false)
    const seconds = launch(g, 0.5)
    expect(g.begin()).toBe(false)
    g.cancel()
    g.drag(1)
    expect(g.release()).toBe(false)
    g.tick(seconds / 2)
    expect(g.y).toBe(4)
    expect(g.phase).toBe('down')
    g.tick(seconds / 2)
    expect(g.y).toBe(0)
    expect(g.phase).toBe('idle')
  })

  it('低帧率和一次跨过顶点及落地与高帧率结果一致', () => {
    function run(dt: number) {
      let seed = 0
      const g = new Game(() => (++seed % 5) / 5)
      for (const ratio of [1, 0.3, 1, 0.6, 1]) {
        launch(g, ratio)
        for (let t = 0; t < 5; t += dt) g.tick(dt)
      }
      return [g.coins, g.xp, g.topK, g.phase, g.y, g.maxHeight]
    }
    expect(run(5)).toEqual(run(1 / 144))
    expect(run(1 / 24)).toEqual(run(1 / 144))
  })

  it('升级只影响后续飞行且施工仍只计一次', () => {
    const g = new Game()
    expect(g.buy(0)).toBe(false)
    g.coins = 70
    const original = launch(g)
    for (const i of [0, 1, 2]) expect(g.buy(i)).toBe(true)
    expect(g.coins).toBe(0)
    expect(g.timeToLand).toBe(original)
    g.tick(5)
    expect(g.maxHeight).toBe(12)
    expect(launch(g, 8 / 12)).toBeLessThan(original)
    g.tick(5)
    expect(g.count(8)).toBe(2)
    expect(g.maxHeight).toBe(14)
  })
})

describe('触底判定', () => {
  it('提前点击仅在落地结算，晚点可接下次拖动，失误不扣基础收益', () => {
    const g = new Game(() => 1)
    const t = launch(g)
    expect(g.tap()).toBe(false)
    g.tick(t - 0.1)
    expect(g.tap()).toBe(true)
    expect(g.tap()).toBe(false)
    expect(g.combo).toBe(0)
    g.tick(0.11)
    expect(g.combo).toBe(1)
    expect(g.coins).toBe(25)
    expect(g.tap()).toBe(false)
    const t2 = launch(g)
    g.tick(t2 + 0.1)
    expect(g.qteOpen).toBe(true)
    g.begin()
    expect(g.combo).toBe(2)
    g.drag(1)
    g.release()
    g.tick(g.timeToLand)
    const before = [g.coins, g.xp]
    g.tick(rules.lateWindow + 0.01)
    expect(g.tap()).toBe(false)
    expect(g.combo).toBe(0)
    expect([g.coins, g.xp]).toEqual(before)
  })
})

it('判定窗口包含两个端点，分帧到达落点可立即重入', () => {
  for (const offset of [-rules.earlyWindow, rules.lateWindow]) {
    const g = new Game()
    const t = launch(g)
    g.tick(t + offset)
    expect(g.tap()).toBe(true)
    if (offset < 0) g.tick(-offset)
    expect(g.phase).toBe('idle')
    expect(g.begin()).toBe(true)
  }
})
