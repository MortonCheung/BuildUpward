import { expect, it } from 'vitest'
import { Game } from '../src/core/game'
import { resolveStats } from '../src/core/effects'
import { residences, rules } from '../src/core/config'
it('技术适配只筛全局等级，升级不改变在途目标', () => {
  const later = { ...residences[0], minTier: 2 }
  expect(resolveStats(later, [3, 3, 3], [1, 2, 1], 0)).toEqual({ power: 8, speed: 3, gain: 1, work: 1 })
  const g = new Game()
  g.begin()
  g.drag(1)
  g.release()
  g.coins = 30
  g.buy(0)
  expect(g.current.flightTarget).toBe(8)
  expect(g.current.maxHeight).toBe(11)
})
it('节奏保险只保留一次，不代打，不赠币', () => {
  const g = new Game()
  g.rhythm.active = ['insurance']
  g.begin()
  g.drag(1)
  g.release()
  g.tick(g.current.timeToLand)
  g.tap()
  g.tick(5)
  expect(g.current.phase).toBe('idle')
  expect(g.current.combo).toBe(1)
  expect(g.current.flightId).toBe(2)
  g.begin()
  g.drag(1)
  g.release()
  g.tick(5)
  expect(g.current.combo).toBe(0)
})
it('压轴与装置独立追加，饱和后回弹通电，无递归和额外楼层收益', () => {
  const g = new Game(undefined, 36, 1)
  g.rhythm.active = ['finisher', 'device']
  g.rhythm.successes = 2
  g.rhythm.stream = 0
  g.begin()
  g.drag(1)
  g.release()
  g.tick(g.current.timeToLand)
  const before = g.coins
  expect(g.tap()).toBe(true)
  expect(g.coins - before).toBe(rules.bonusCoins)
  expect(g.current.topK).toEqual([36, 36, 36, 36])
  const restored = Game.restore(g.checkpoint())
  restored.tick(4)
  expect(restored.current.delivered).toBe(true)
  expect(restored.coins).toBe(g.coins + 100 + 14)
  expect(restored.rhythm.successes).toBe(0)
})
it('待选时暂停运营，恢复顺序稳定且只能选择一次', () => {
  const g = new Game(undefined, 36, 17)
  g.draft = true
  g.assign(0)
  g.tick(40)
  const saved = Game.restore(g.checkpoint())
  const offers = g.choices(0)
  expect(new Set(offers).size).toBe(3)
  expect(saved.choices(0)).toEqual(offers)
  saved.tick(10)
  expect(saved.coins).toBe(g.coins)
  expect(saved.choose(0, offers[1])).toBe(true)
  expect(saved.choose(0, offers[0])).toBe(false)
  saved.tick(10)
  expect(saved.coins).toBe(g.coins + saved.current.service.trip)
})
it('两次住宅交付解锁商务区，旧楼与在途状态可恢复', () => {
  const g = new Game(undefined, undefined, 41, true)
  expect(g.select(2)).toBe(false)
  for (const i of [0, 1]) {
    expect(g.assign(i)).toBe(true)
    g.tick(400)
    expect(g.keys).toHaveLength(i + 1)
  }
  expect(g.select(3)).toBe(true)
  expect(g.tiers).toEqual([2, 2, 2])
  g.begin()
  g.drag(1)
  g.release()
  g.select(0)
  const b = Game.restore(g.checkpoint())
  b.tick(4)
  expect(b.buildings[3].height).toBe(10)
  expect(b.current.delivered).toBe(true)
  expect(b.keys).toEqual(g.keys)
})

it('两栋商务楼同时待选最后一张，选定后均运营并可恢复', () => {
  let g = new Game(undefined, undefined, 41, true)
  g.draft = true
  for (const id of [0, 1, 2, 3]) {
    expect(g.assign(id)).toBe(true)
    g.tick(600)
    // Reproduce the three-entry legacy save, including both outstanding last-card snapshots.
    const old = JSON.parse(g.checkpoint())
    old.offers[id] = ['momentum', 'relay', 'finisher'].filter((t) => !old.rhythm.active.includes(t))
    g = Game.restore(JSON.stringify(old))
    expect(g.buildings[id].pendingChoice).toBe(true)
    if (id < 2) {
      expect(g.select(id)).toBe(true)
      expect(g.choose(id, g.choices(id)[0])).toBe(true)
    }
  }
  expect(g.choices(2)).toHaveLength(1)
  expect(g.choices(2)).toEqual(g.choices(3))
  g.select(3)
  expect(g.choose(3, g.choices(3)[0])).toBe(true)
  expect(g.buildings.some((b) => b.pendingChoice)).toBe(false)
  const restored = Game.restore(g.checkpoint())
  restored.tick(5)
  expect(restored.coins - g.coins).toBe(
    restored.buildings.reduce((n, b, i) => n + b.service.trip - g.buildings[i].service.trip, 0),
  )
})
