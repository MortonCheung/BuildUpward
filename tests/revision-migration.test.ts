import { expect, it } from 'vitest'
import { Game } from '../src/core/game'
import { decode, serialize, writeSave } from '../src/storage'
import old from './fixtures/ff18181.json'
const expand = (a: number[]) => a.flatMap((h) => [h, h, h, h, h])
function flight(g: Game) {
  expect(g.begin()).toBe(true)
  g.drag(1)
  expect(g.release()).toBe(true)
}
function migrate(g: Game) {
  const saved = Game.restore(g.checkpoint()).enableFineWork()
  const text = serialize(saved, true)
  expect(JSON.parse(text).revision).toBe(3)
  const restored = decode(text, true, true).enableFineWork()
  expect(serialize(restored, true)).toBe(text)
  expect(() => decode(text, false, true)).toThrow()
  return restored
}
it('R01.02 保留每层比例与损坏拒绝', () => {
  const g = new Game()
  const b = g.current,
    topK = [1, 2, 3, 4]
  b.restoreState({ ...b.snapshot(), topK, baseline: topK })
  const r = migrate(g)
  expect(r.current.progress).toBe(b.progress)
  expect(r.current.height).toBe(4)
  expect(r.current.topK).toEqual(expand(topK))
  for (const key of ['topK', 'baseline']) {
    const d = JSON.parse(r.checkpoint())
    d.sites[0][key].pop()
    expect(() => Game.restore(JSON.stringify(d))).toThrow()
  }
  const d = JSON.parse(g.checkpoint())
  d.schemaVersion = 2
  expect(() => Game.restore(JSON.stringify(d))).toThrow()
})
it('R01.02 原始备份和旧版七栋在途', () => {
  const raw = JSON.stringify(old.save)
  const g = decode(raw, false).enableFineWork()
  const data = new Map([
    ['slot', raw],
    ['slot.original', 'older'],
  ])
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
  } as unknown as Storage
  writeSave(store, 'slot', serialize(g, false))
  const r = decode(data.get('slot')!, false)
  expect(r.current.topK).toHaveLength(4)
  expect(r.buildings[1].topK).toHaveLength(20)
  r.tick(3)
  expect(r.coins).toBe(old.expected)
  expect(r.current.topK).toEqual(expand(old.top))
  writeSave(store, 'slot', serialize(r, false))
  expect(data.get('slot.beforeWork20')).toBe(raw)
  expect(data.get('slot.original')).toBe('older')
})
it('R01.02 上下行、预约、已揭奖和触底恢复与旧模型同账', () => {
  for (const at of [0.02, 0.45, 0.86, 1]) {
    const g = new Game(undefined, undefined, 41)
    g.levels[2] = 3
    g.surprise.earn(0, 0.25, 0)
    g.openPrize()
    flight(g)
    g.tick(g.current.timeToLand * at)
    if (at < 1) expect(g.assign(0)).toBe(true)
    const r = migrate(g)
    expect(r.crew).toBe(g.crew)
    expect(r.rewardView()).toEqual(g.rewardView())
    const dt = g.current.timeToLand + 0.22
    g.tick(dt)
    r.tick(dt)
    expect(r.coins).toBe(g.coins)
    expect(r.current.topK).toEqual(expand(g.current.topK))
    expect(r.totals()).toEqual(g.totals())
  }
})
it('R01.02 交付下降、回弹和结算后恢复不重付', () => {
  const g = new Game(undefined, 36, 17)
  for (let i = 0; i < 3; i++) {
    flight(g)
    g.tick(i === 2 ? g.current.profile!.upTime + 0.25 : 5)
  }
  expect(g.current.delivering).toBe(true)
  const r = migrate(g)
  r.tick(5)
  g.tick(5)
  expect(r.coins).toBe(g.coins)
  expect(r.current.delivered).toBe(true)
  expect(migrate(g).current.topK).toEqual(r.current.topK)
  const q = new Game(undefined, undefined, 41)
  flight(q)
  q.tick(q.current.timeToLand)
  expect(q.tap()).toBe(true)
  const next = migrate(q)
  expect(next.current.phase).toBe('rebound')
  expect(next.coins).toBe(q.coins)
  next.tick(0.2)
  expect(next.current.flightId).toBe(2)
  expect(next.current.topK).toHaveLength(20)
  expect(migrate(next).checkpoint()).toBe(next.checkpoint())
})
