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
