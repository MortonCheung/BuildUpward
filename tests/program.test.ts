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
