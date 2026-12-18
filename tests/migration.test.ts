import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
import legacy from './fixtures/ff18181.json'
it('ff18181 正式七栋手动在途保留旧趟金额及覆盖', () => {
  const g = Game.restore(JSON.stringify(legacy.save), false)
  expect(g.buildings.length).toBe(10)
  g.tick(3)
  expect(g.coins).toBe(legacy.expected)
  expect(g.current.topK).toEqual(legacy.top)
  expect(Game.restore(g.checkpoint(), false).coins).toBe(g.coins)
})
it('旧记录缺少周目字段时仍禁止首轮带装备', () => {
  expect(() =>
    Game.restore(
      JSON.stringify({ ...legacy.save, run: undefined, collection: ['helmet'], equipment: ['helmet'] }),
    ),
  ).toThrow('遗物无效')
})

import { decode, serialize } from '../src/storage'
it('旧正式档可本地迁移并导出为同通道文件，恢复在途结算', () => {
  const raw = JSON.stringify(legacy.save)
  const file = serialize(decode(raw, false), false)
  expect(JSON.parse(file)).toMatchObject({ channel: 'main', revision: 2 })
  expect(() => decode(file, true, true)).toThrow('存档来源不匹配')
  const restored = decode(file, false, true)
  restored.tick(3)
  expect(restored.coins).toBe(legacy.expected)
  expect(restored.current.topK).toEqual(legacy.top)
})

import { simulate } from '../src/simulate'
import { siteGeometry, regions } from '../src/core/config'
it('R06.01 追加站保留旧站流和在途状态，细分进度无重复迁移', () => {
  const g = new Game(undefined, undefined, 41, 'world', false)
  g.enableFineWork()
  g.begin()
  g.drag(1)
  g.release()
  g.tick(0.3)
  const save = JSON.parse(g.checkpoint())
  const old = {
    ...save,
    siteCount: undefined,
    sites: save.sites.slice(0, 7),
    streams: save.streams.slice(0, 7),
  }
  expect(() => Game.restore(JSON.stringify({ ...old, siteCount: 10 }))).toThrow()
  const restored = Game.restore(JSON.stringify(old), false)
  expect(JSON.parse(restored.checkpoint()).streams).toEqual(save.streams)
  expect(
    restored.buildings
      .slice(7)
      .every((b) => !b.unlocked && !b.delivered && b.topK.length === 20 && b.height === 0),
  ).toBe(true)
  expect(Game.restore(restored.checkpoint(), false).checkpoint()).toEqual(restored.checkpoint())
  restored.tick(3)
  g.tick(3)
  expect(restored.coins).toBe(g.coins)
  expect(restored.current.topK).toEqual(g.current.topK)
  expect(() => Game.restore(JSON.stringify({ ...old, streams: save.streams }))).toThrow()
})
it('R06.01 区域主线与选建站均可跨周目施工', () => {
  expect(regions.flatMap((r) => r.required)).toEqual([0, 1, 2, 3, 4, 5, 6])
  expect(siteGeometry.map((s) => s.id)).toEqual([...Array(10).keys()])
  for (const optional of [false, true]) {
    const result = simulate({ seed: 41, strategy: 'auto', optional, runs: 2, hz: 30 })
    expect(result.reason).toBe(null)
    expect(result.timeline).toHaveLength(optional ? 20 : 14)
  }
})
