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
import { layerPose } from '../src/render/regions'
it('相同位移在三层投影中按深度衰减', () => {
  for (const depth of [0.15, 0.45, 1]) {
    const a = layerPose(1280, 720, 300, 420, 42, depth),
      b = layerPose(1280, 720, 400, 370, 42, depth)
    expect(b.x - a.x).toBeCloseTo(100 * depth)
    expect(b.y - a.y).toBeCloseTo(-50 * depth)
  }
})
