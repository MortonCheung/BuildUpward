import { expect, it } from 'vitest'
import { resolveRegion, themes } from '../src/render/regions'
it('相邻区平滑过渡，可逆且无滞留', () => {
  for (const { split } of themes.slice(0, -1)) {
    for (const x of [split - 4, split, split + 4]) {
      const a = resolveRegion(x)
      expect(a.length).toBe(x === split ? 2 : 1)
      expect(a.reduce((s, v) => s + v.weight, 0)).toBeCloseTo(1)
      expect(resolveRegion(x)).toEqual(a)
    }
  }
})
