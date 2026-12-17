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
import { elevations, frontier } from '../src/core/config'
import { siteX } from '../src/camera'
it('珠峰从山脚起，解锁顺序独立于横向位置', () => {
  expect(elevations[4]).toBe(0)
  expect(siteX(4)).toBeLessThan(siteX(0))
  expect(resolveRegion(siteX(4))).toEqual([{ id: 'peak', weight: 1 }])
})
import { summit, siteGeometry, mountain, buildingWidth, bounds, regions } from '../src/core/config'
it('施工终点与峰顶等高且侧向分开', () => {
  expect(summit.y).toBe(elevations[4] + frontier[0].floors)
  expect(siteX(4) - summit.x).toBeGreaterThan(3)
  expect(mountain.right).toBeLessThan(siteX(4) - buildingWidth / 2)
  expect(mountain.left).toBeGreaterThan(bounds.left)
  expect(mountain.left).toBeLessThan(summit.x)
  expect(summit.y).toBeLessThan(bounds.top)
  for (const [i, s] of siteGeometry.entries()) {
    expect(s.id).toBe(i)
    expect(regions[s.regionId].sites).toContain(i)
  }
})

it('R02.04 区域锚点在任意缩放下连续，100px平移只衰减一次', () => {
  for (const { id, x, y } of siteGeometry)
    for (const scale of [0.8, 8, 80, 220]) {
      const ox = 640 - x * scale,
        base = 720 * 0.766 + y * scale
      for (const z of [0.15, 0.45, 1]) {
        const a = layerPose(1280, 720, ox, base, scale, z, id)
        const b = layerPose(1280, 720, ox - 100, base + 100, scale, z, id)
        expect(a.x - b.x).toBeCloseTo(100 * z)
        expect(b.y - a.y).toBeCloseTo(100 * z)
        expect(a.scale).toBe(b.scale)
        expect(a.x).toBeCloseTo(z === 1 ? ox : 640)
        expect(a.y).toBeCloseTo(z === 1 ? base : 720 * 0.766)
      }
    }
})

import { RegionBlend } from '../src/render/regions'
it('R02.05 极端跨区、掉帧、反转的权重有界且最终收敛', () => {
  expect(resolveRegion(12, 100)).toEqual([{ id: 'home', weight: 1 }])
  expect(resolveRegion(-125, 120)).toHaveLength(2)
  for (const hz of [30, 60, 120, 144]) {
    const blend = new RegionBlend()
    let last = 0
    blend.sample(-168, 20, 0)
    for (const x of [112, -168, 0, 38, 0]) {
      for (let j = 0; j < hz; j++) {
        const a = blend.sample(x, 100, j === 1 ? 0.3 : 1 / hz)
        expect(a.length).toBeLessThanOrEqual(2)
        expect(a.reduce((s, r) => s + r.weight, 0)).toBeCloseTo(1)
        const u = a.reduce((s, r) => s + themes.findIndex((t) => t.id === r.id) * r.weight, 0)
        expect(Math.abs(last - u)).toBeLessThanOrEqual(0.182)
        last = u
      }
      expect(blend.moving).toBe(false)
      expect(blend.sample(x, 100, 0)).toEqual(resolveRegion(x, 100))
    }
  }
})
