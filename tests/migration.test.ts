import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
import legacy from './fixtures/ff18181.json'
it('ff18181 正式七栋手动在途保留旧趟金额及覆盖', () => {
  const g = Game.restore(JSON.stringify(legacy.save), false)
  expect(g.buildings.length).toBe(7)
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
