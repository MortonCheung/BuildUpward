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
