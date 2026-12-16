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
