import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
import { decode, serialize } from '../src/storage'

function deliver(firstDraft: boolean) {
  const g = new Game(undefined, undefined, 41, 'world', false).enableFineWork()
  g.draft = firstDraft
  for (let i = 0; i < 200 && !g.current.delivered; i++) {
    g.begin()
    g.drag(1)
    g.release()
    g.tick(5)
  }
  expect(g.current.delivered).toBe(true)
  return g
}

it('旧正式楼保留收藏与运营，开启抽取仅作用于未来交付', () => {
  const old = JSON.parse(serialize(deliver(false), false))
  delete old.relicClaims
  delete old.talentClaims
  const g = decode(JSON.stringify(old), false)
  g.draft = true
  expect(g.choiceView()).toBeNull()
  expect(g.collection).toEqual(['helmet'])
  expect(g.relicClaims).toEqual([])
  g.assign(1)
  g.tick(400)
  expect(g.choices(1)).toHaveLength(3)
  expect(g.choices(0)).toHaveLength(0)
})

it('正式三类奖励独立提交，重载不重领，错楼收据拒绝', () => {
  const a = deliver(true)
  const snapshot = serialize(a, false)
  const b = decode(snapshot, false)
  expect(b.surprise.commit(b.run)).toBe(true)
  expect(b.choiceView()).toEqual(a.choiceView())
  expect(b.relicClaims).toEqual(a.relicClaims)
  const chosen = b.choices(0)[0]
  expect(b.choose(0, chosen)).toBe(true)
  const restored = decode(serialize(b, false), false)
  expect(restored.choose(0, chosen)).toBe(false)
  expect(restored.surprise.award).toEqual(b.surprise.award)
  expect(restored.rhythm.active).toEqual([chosen])
  const forged = JSON.parse(serialize(b, false))
  forged.talentClaims[0].site = 1
  expect(() => decode(JSON.stringify(forged), false)).toThrow()
})
