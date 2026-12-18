import { it, expect } from 'vitest'
import { countAt, insertTopK, progress, workBudget, workRules } from '../src/core/construction'
it('R01.01 逐层独立对照 16/20、部分上升、重复高度、额外前缀', () => {
  let seed = 41
  const random = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 8) % n
  }
  for (const k of [16, 20]) {
    for (let sample = 0; sample < 40; sample++) {
      const n = 1 + random(24)
      let top = Array<number>(k).fill(0)
      const floors = Array<number>(n).fill(0)
      for (let i = 0; i < 60; i++) {
        const height = random(n + 1),
          requested = 1 + random(7),
          bonus = random(3)
        const spent = workBudget(k, requested)
        const base = top.slice()
        for (const h of [Math.floor(height / 2), height, height]) {
          top = insertTopK(base, h, spent)
          const expected = floors.map((v, j) => Math.min(k, v + (j < h ? Math.min(4, requested) : 0)))
          expect(expected.map((_, j) => countAt(top, j + 1))).toEqual(expected)
        }
        top = insertTopK(top, height, workBudget(k, bonus, spent))
        for (let j = 0; j < height; j++) floors[j] = Math.min(k, floors[j] + Math.min(4, requested + bonus))
        expect(floors.map((_, j) => countAt(top, j + 1))).toEqual(floors)
        expect(progress(top, n)).toBeCloseTo(floors.reduce((s, f) => s + f, 0) / (k * n), 12)
        expect(top.every((v, j) => v >= 0 && v <= n && (!j || v >= top[j - 1]))).toBe(true)
      }
    }
  }
})
it('R01.01 饱和下界与非法负数', () => {
  expect(new Uint32Array(workRules.units).byteLength).toBe(80)
  for (const k of [16, 20]) {
    for (const level of [1, 2, 3, 4, 99]) {
      let a = Array<number>(k).fill(0),
        passes = 0
      while (!a[0] && passes < 100) {
        a = insertTopK(a, 1000000, workBudget(k, level))
        passes++
      }
      expect(passes).toBe(Math.ceil(k / Math.min(4, level)))
      if (k === 20) expect(passes).toBeGreaterThanOrEqual(5)
    }
  }
  for (const invalid of [-1, 0.1, NaN, Infinity]) {
    expect(() => workBudget(20, invalid)).toThrow()
    expect(() => insertTopK([0], invalid)).toThrow()
  }
})
import { workState } from '../src/core/construction'
it('R01.03 四阶段边界及旧楼等价', () => {
  for (let i = 0; i <= 20; i++) {
    const state = workState(i, 20)
    expect(state.majorPhase).toBe(Math.ceil(i / 5))
    expect(state.progressUnits).toBe(i)
    expect(state.materialKey).toBe('building.work.' + i)
    if (i % 5 === 0) expect(workState(i / 5, 4)).toEqual(state)
  }
})
import { Game } from '../src/core/game'
it('R01.04 满力与低力重复施工，高效率不增高，低层不优于满力', () => {
  const play = (work: number, ratio: number) => {
    const g = new Game(undefined, undefined, 41).enableFineWork()
    g.levels[2] = work
    const progression = []
    for (let i = 0; i < 20; i++) {
      g.begin()
      g.drag(ratio)
      g.release()
      g.tick(4)
      progression.push([g.current.maxHeight, g.current.floorState(7).progressUnits])
    }
    return { coins: g.coins, progression }
  }
  const base = play(1, 1),
    fast = play(4, 1),
    low = play(4, 0.25)
  expect(fast.progression.map((r) => r[0])).toEqual(base.progression.map((r) => r[0]))
  expect(fast.progression.slice(0, 5).map((r) => r[1])).toEqual([4, 8, 12, 16, 20])
  expect(low.progression.every(([h, u]) => h === 8 && u === 0)).toBe(true)
  expect(low.coins).toBeLessThan(fast.coins)
})
it('R01.04 同趟压轴、装置共用预算，后续自动计划不溢出', () => {
  for (const level of [1, 3, 4]) {
    const g = new Game(undefined, undefined, 41).enableFineWork()
    g.levels[2] = level
    g.rhythm.active = ['finisher', 'device']
    g.rhythm.successes = 2
    g.rhythm.stream = 0
    g.begin()
    g.drag(1)
    g.release()
    g.tick(g.current.timeToLand)
    expect(g.tap()).toBe(true)
    expect(g.current.floorState(8).progressUnits).toBe(Math.min(level + 2, 4))
    expect(g.current.crewPlan.work).toBeLessThanOrEqual(4)
  }
})
it('R01.05 同覆盖的总普通预算和随机抽取次数不随 K 和效率放大', () => {
  const measure = (fine: boolean, work: number, hz: number) => {
    let rolls = 0
    const g = new Game(() => (++rolls % 5 === 0 ? 0 : 1), 36, 41)
    if (fine) g.enableFineWork()
    g.levels[2] = work
    const b = g.current
    let earned = 0,
      pass = 0
    g.onEvent = (e) => {
      if (e.kind !== 'coin') return
      if (e.source === 'floor' || e.source === 'descent' || e.source === 'landing') earned += e.amount
      if (e.source === 'passUp' || e.source === 'passDown') pass += e.amount
    }
    for (let i = 0; i < 20 && !b.delivered; i++) {
      g.begin()
      g.drag(1)
      g.release()
      for (let j = 0; j < 4 * hz; j++) g.tick(1 / hz)
    }
    expect(b.delivered).toBe(true)
    const budget = earned
    b.requestBase()
    g.tick(7)
    expect(g.begin()).toBe(true)
    g.drag(1)
    g.release()
    g.tick(4)
    expect(earned).toBe(budget)
    expect(pass).toBeGreaterThan(0)
    return { earned, rolls }
  }
  const target = measure(false, 1, 30)
  for (const work of [1, 2, 3, 4])
    for (const hz of [0.25, 30, 144]) expect(measure(true, work, hz)).toEqual(target)
})
it('R01.05 同种子每趟分账、四分点和随机流跨步长一致', () => {
  function run(hz: number) {
    let g = new Game(undefined, 36, 41).enableFineWork()
    g.levels[2] = 3
    const results = []
    for (let t = 0; t < 7; t++) {
      g.begin()
      g.drag(1)
      g.release()
      for (let i = 0; i < 4 * hz; i++) g.tick(1 / hz)
      g = Game.restore(g.checkpoint())
      results.push([g.totals(), g.coins, g.surprise.pending, JSON.parse(g.checkpoint()).streams])
    }
    expect(g.surprise.pending).toBe(2) // 36层压力预设从50%起，只跨75%和100%
    return results
  }
  expect(run(0.25)).toEqual(run(144))
})
it('R01.05 180币严格按117与63分账，缺失余数不能重置', () => {
  const g = new Game(undefined, 128, 2).enableFineWork()
  g.levels[2] = 3
  g.begin()
  g.drag(1)
  g.release()
  g.tick(g.current.profile!.upTime)
  const d = g.current.snapshot()
  expect(d.gross).toBe(180)
  expect(d.earnedCoins).toBe(117)
  expect(d.reserve.reduce((sum, r) => sum + r.amount, 0)).toBe(63)
  const r = Game.restore(g.checkpoint())
  r.tick(4)
  expect(r.current.earnedCoins).toBe(180)
})
it('R01.05 新档施工余数缺失、空值、越界一律拒绝', () => {
  const g = new Game(undefined, undefined, 41).enableFineWork()
  g.begin()
  g.drag(0.25)
  g.release()
  g.tick(4)
  expect(g.current.snapshot().workCarry).toBe(1)
  for (const v of [undefined, null, -1, 5, 0.1]) {
    const d = JSON.parse(g.checkpoint())
    d.sites[0].workCarry = v
    expect(() => Game.restore(JSON.stringify(d))).toThrow()
  }
})
it('R07.05 有效经过每层一次火花，结构升级四次，饱和仅通行', () => {
  const g = new Game(() => 0.99, undefined, 41).enableFineWork()
  g.levels[2] = 1
  const hits: number[] = []
  let paid = 0
  g.onEvent = (e) => {
    if (e.floor === 7 && e.kind === 'work') hits.push(e.amount)
    if (e.kind === 'coin' && e.source?.startsWith('pass')) paid += e.amount
  }
  for (let i = 0; i < 25; i++) {
    g.begin()
    g.drag(1)
    g.release()
    g.tick(10)
  }
  expect(hits).toEqual(Array.from({ length: 20 }, (_, i) => ((i + 1) % 5 === 0 ? 2 : 1)))
  expect(paid).toBeGreaterThan(0)
})
