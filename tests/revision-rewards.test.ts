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

import { candidates, effects, effectSet, compatible } from '../src/core/effects'
import { workBudget } from '../src/core/construction'

it.each(candidates)('%s 触发限定、唯一上限、叠加与恢复', (id) => {
  const g = new Game()
  const other = id === 'momentum' ? 'relay' : 'momentum'
  const rule = effects[id]
  expect(g.rhythm.amount(id, rule.trigger)).toBe(0)
  g.rhythm.active = [id, other]
  const r = Game.restore(g.checkpoint())
  expect(r.rhythm.amount(id, rule.trigger)).toBe(rule.value)
  expect(r.rhythm.amount(id, 'miss')).toBe(0)
  expect(r.rhythm.amount(other, effects[other].trigger)).toBe(effects[other].value)
  expect(effectSet([id, id, other])).toHaveLength(2)
  expect(compatible(id, r.rhythm.active)).toBe(false)
  r.rhythm.active.push(id)
  expect(() => Game.restore(r.checkpoint())).toThrow()
})
it('运营分支互斥，实际停靠时间和归仓金币按站生效', () => {
  const g = deliver(false)
  const a = Game.restore(g.checkpoint()),
    b = Game.restore(g.checkpoint())
  a.rhythm.active = ['express']
  b.rhythm.active = ['depot']
  expect(compatible('express', b.rhythm.active)).toBe(false)
  for (const x of [g, a, b]) x.tick(30)
  expect(a.current.service.trip).toBeGreaterThan(g.current.service.trip)
  expect(b.current.service.trip).toBe(g.current.service.trip)
  expect(b.coins - g.coins).toBe(2 * Math.floor(g.current.service.trip / 4))
  b.rhythm.active.push('express')
  expect(() => Game.restore(b.checkpoint())).toThrow()
})
it('施工队成长锁定下一趟，接力只加到下一栋手动高度，额外施工受四次预算限制', () => {
  const a = new Game(undefined, undefined, 41, 'world')
  const b = Game.restore(a.checkpoint())
  a.rhythm.active = ['tandem', 'relay', 'finisher']
  expect(a.current.crewPlan.growth - b.current.crewPlan.growth).toBeCloseTo(0.25)
  for (const g of [a, b]) {
    g.assign(0)
    g.tick(300)
  }
  expect(a.buildings[1].maxHeight - b.buildings[1].maxHeight).toBe(2)
  expect(a.buildings[1].autoGrowth).toBe(b.buildings[1].autoGrowth)
  expect([a.rhythm.hit(), a.rhythm.hit(), a.rhythm.hit()]).toEqual([0, 0, 1])
  expect(workBudget(20, 1, 4)).toBe(0)
})
it('多种子七楼选择与耗尽均可结束，无重复、互斥或无选项阻塞', () => {
  for (let seed = 0; seed < 24; seed++) {
    let g = new Game(undefined, undefined, seed, 'world')
    g.draft = true
    for (let i = 0; i < 7; i++) {
      expect(g.assign(i)).toBe(true)
      g.tick(650)
      g = Game.restore(g.checkpoint())
      expect(g.select(i)).toBe(true)
      const list = g.choices(i)
      if (i < 3) expect(list.length).toBeGreaterThan(0)
      expect(new Set(list).size).toBe(list.length)
      expect(list.every((t) => compatible(t, g.rhythm.active))).toBe(true)
      if (g.current.pendingChoice) expect(g.choose(i, list[seed % list.length])).toBe(true)
    }
    expect(g.finished).toBe(true)
  }
})

import { Surprise } from '../src/core/surprise'
it('100000 次固定流抽样接近公示概率，资格耗尽不能透支', () => {
  const s = new Surprise(41)
  const counts = [0, 0, 0]
  for (let i = 0; i < 100000; i++) {
    s.earn(0, 0.25, 1)
    expect(s.commit(1)).toBe(true)
    counts[s.award!.index]++
    s.award = null
  }
  console.log('seed 41', counts)
  for (const [i, rate] of [0.75, 0.23, 0.02].entries())
    expect(Math.abs(counts[i] / 100000 - rate)).toBeLessThan(0.005)
  expect(s.commit(1)).toBe(false)
})
it('同一里程碑只承诺一次，退出与连击不重领', () => {
  const g = new Game()
  g.surprise.earn(0, 0.5, 1)
  const id = g.rewardView()!.rewardId
  expect(g.respond(id, 'open')).toBe(true)
  expect(g.respond(id, 'open')).toBe(false)
  const b = Game.restore(g.checkpoint())
  const a = b.rewardView()!
  expect(a.site).toBe(1)
  expect(b.respond(a.rewardId, 'claim')).toBe(true)
  const c = Game.restore(b.checkpoint())
  expect(c.respond(a.rewardId, 'claim')).toBe(false)
  expect(c.respond(a.rewardId, 'close')).toBe(true)
  expect(c.respond(a.rewardId, 'close')).toBe(false)
  expect(c.coins - g.coins).toBe(a.coins)
  expect(c.surprise.pending).toBe(1)
})

it('历史只在真实领取时写入，旧档不补造，坏历史不能导入', () => {
  const g = new Game()
  g.surprise.earn(0, 1, 0)
  g.openPrize()
  expect(g.surprise.history).toEqual([])
  g.openPrize()
  g.openPrize()
  const saved = JSON.parse(g.checkpoint())
  expect(Game.restore(g.checkpoint()).surprise.history).toEqual([
    { site: 0, index: g.surprise.history[0].index, coins: g.coins },
  ])
  saved.surprise.history[0].site = 20
  expect(() => Game.restore(JSON.stringify(saved))).toThrow()
  delete saved.surprise.history
  expect(Game.restore(JSON.stringify(saved)).surprise.history).toEqual([])
})
