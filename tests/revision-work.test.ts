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
