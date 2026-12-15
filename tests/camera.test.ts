import { expect, it } from 'vitest'
import { Camera, framing, layout } from '../src/camera'
import { world } from '../src/core/world'

const pose = { height: 6, y: 0, phase: 'idle', charge: 0, releaseCharge: 0, flightAge: 0, landingAge: Infinity }
const tick = (c: Camera, sites: { x: number; height: number }[], selected = 0, w = 1440, h = 900) => {
  for (let i = 0; i < 240; i++) c.tick(1 / 60, w, h, sites, selected)
}
it('统一世界尺度：楼层、楼宽、电梯、工人同比例缩放，增长是纵向扩张', () => {
  const ratios: number[] = []
  let lastFloorPx = Infinity
  for (const height of [6, 9, 18, 32, 48]) {
    const c = new Camera()
    tick(c, [{ x: 0, height }])
    const v = c.frame({ ...pose, height }, 1440, 900, 0)
    // 楼宽 = 世界宽 × s，轿厢 = 世界轿厢 × s —— 相对比例恒定。
    expect(v.width / v.floor).toBeCloseTo(world.width, 6)
    expect(v.cab / v.floor).toBeCloseTo(world.cabW, 6)
    expect(v.ch / v.floor).toBeCloseTo(world.cabH, 6)
    expect(v.pit / v.floor).toBeCloseTo(world.pit, 6)
    ratios.push(v.width / v.floor) // 楼宽/层高 = 世界宽，任何层数都恒定
    // 楼层像素随高度递减（镜头等比拉远），但每层宽高比恒定。
    expect(v.floor).toBeLessThan(lastFloorPx)
    lastFloorPx = v.floor
  }
  // 6 层与 48 层的单层宽高比一致（世界比例不随层数变化）。
  expect(ratios[0]).toBeCloseTo(world.width, 6)
  expect(ratios.at(-1)!).toBeCloseTo(world.width, 6)
})
it('镜头按建筑成长拉远，与电梯回落和判定无关；地面恒定', () => {
  const c = new Camera()
  let last = Infinity
  for (let height = 6; height <= 40; height += 1) {
    tick(c, [{ x: 0, height }])
    const v = c.frame({ ...pose, height }, 1440, 900, 0)
    expect(v.floor).toBeLessThanOrEqual(last + 1e-9)
    expect(v.ground).toBe(Math.round(900 * layout.ground))
    expect(v.x).toBe(Math.round(1440 * layout.center))
    last = v.floor
  }
  // 电梯回落（y 从高到 0）不拉近镜头。
  const s1 = c.frame({ ...pose, height: 40, y: 40 }, 1440, 900, 0).floor
  for (let y = 40; y >= 0; y -= 4) tick(c, [{ x: 0, height: 40 }])
  const s2 = c.frame({ ...pose, height: 40, y: 0 }, 1440, 900, 0).floor
  expect(Math.abs(s1 - s2) / s1).toBeLessThan(0.02)
})
it('构图目标：楼体约占地上高度 80%，弹簧井与顶部留白可见', () => {
  for (const [w, h] of [[1920, 1080], [900, 600], [720, 450]]) {
    for (const height of [6, 12, 32, 48]) {
      const s = framing(w, h, height)
      const ground = h * layout.ground
      // 楼顶不低于画面 2%（顶部留白），井底不越过屏幕底部。
      expect(ground - height * s).toBeGreaterThan(h * 0.02)
      expect(ground + world.pit * s).toBeLessThanOrEqual(h)
      // 楼体高度不超过地上空间的 81%（约 80% 构图目标）。
      expect(height * s).toBeLessThanOrEqual(ground * 0.81 + 1)
    }
  }
})
it('L1/L2 连续缩放：zoomBy 平滑过渡，聚焦与复位收敛', () => {
  const c = new Camera()
  const sites = [{ x: 0, height: 18 }, { x: world.districtX[1], height: 12 }]
  tick(c, sites)
  const v1 = c.frame({ ...pose, height: 18 }, 1440, 900, 0)
  c.zoomBy(-1) // 拉远到全景
  tick(c, sites)
  const v2 = c.frame({ ...pose, height: 18 }, 1440, 900, 0)
  expect(v2.floor).toBeLessThan(v1.floor)
  expect(c.view).toBe('L2')
  c.restore()
  tick(c, sites)
  expect(c.view).toBe('L1')
  const v3 = c.frame({ ...pose, height: 18 }, 1440, 900, 0)
  expect(Math.abs(v3.floor - v1.floor) / v1.floor).toBeLessThan(0.02)
  // 聚焦另一栋（等价于选中）：中心平滑移向目标。
  c.focus(1, sites)
  expect(c.moving).toBe(true)
  tick(c, sites, 1)
  expect(c.moving).toBe(false)
  const w1 = c.frame({ ...pose, height: 12 }, 1440, 900, world.districtX[1])
  expect(Math.abs(w1.x - 1440 * layout.center)).toBeLessThan(2)
})
