import { expect, it } from 'vitest'
import { Game } from '../src/core/game'
it('双楼施工队和手动飞行中恢复，随机收益一致且无离线时间', () => {
  const a = new Game(undefined, undefined, 41)
  a.assign(1)
  a.begin()
  a.drag(1)
  a.release()
  a.tick(0.64)
  const text = a.checkpoint()
  for (const g of [a, Game.restore(text), Game.restore(text)]) {
    g.tick(2)
    g.begin()
    g.drag(1)
    g.release()
    g.tick(3)
    if (g !== a) expect(g.checkpoint()).toBe(a.checkpoint())
  }
})
it('扫楼途中加载保留已付奖励且只交付一次', () => {
  const a = new Game(undefined, 36, 42)
  for (let i = 0; i < 3; i++) {
    a.begin()
    a.drag(1)
    a.release()
    a.tick(i === 2 ? a.current.profile!.upTime + 0.55 : 6)
  }
  expect(a.current.litCount).toBeGreaterThan(0)
  const b = Game.restore(a.checkpoint())
  let count = 0
  b.onDelivery = () => {
    count++
    b.tick(50)
  }
  a.tick(10)
  b.tick(10)
  expect(b.checkpoint()).toBe(a.checkpoint())
  expect(count).toBe(1)
})
it('损坏输入拒绝恢复，蓄力安全取消', () => {
  const g = new Game()
  g.begin()
  g.drag(1)
  const text = g.checkpoint()
  expect(Game.restore(text).current.phase).toBe('idle')
  for (const s of [
    '{',
    text.replace('Version":1', 'Version":0'),
    text.replace('"coins":0', '"coins":-1'),
    text.replace('"topK":[0', '"topK":[9'),
  ])
    expect(() => Game.restore(s)).toThrow()
})
