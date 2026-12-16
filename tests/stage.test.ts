import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
it('停站途中预约返底，恢复不跳位，停稳仅入账一次', () => {
  const g = new Game(undefined, 36, 41)
  g.assign(0)
  g.tick(50)
  const b = g.current
  b.restoreState({
    ...b.snapshot(),
    operationAge: 1.8,
    service: { from: 2, to: 32, wait: 1, duration: 1, trip: 0, manual: false },
  })
  expect(b.serviceY).toBeCloseTo(32 - (30 * 0.2 ** 2) / (2 * 0.24 * 0.76))
  b.requestBase()
  const copy = Game.restore(g.checkpoint())
  expect(copy.current.serviceY).toBe(b.serviceY)
  const start = copy.coins
  copy.tick(0.199)
  expect(copy.coins).toBe(start)
  copy.tick(0.001)
  expect(copy.coins).toBe(start + 1)
  copy.tick(0.14)
  expect(copy.coins).toBe(start + 1)
  copy.tick(5)
  expect(copy.coins).toBe(start + 2)
  expect(copy.current.serviceY).toBe(0)
  expect(copy.begin()).toBe(true)
})
import { servicePosition } from '../src/core/motion'
it('运营长短程双向运动连续且单调', () => {
  for (const [a, b] of [
    [1, 2],
    [36, 0],
    [0, 88],
    [9, 8],
  ]) {
    const y = (t: number) => servicePosition(a, b, t)
    const h = 1e-7
    for (const t of [0, 0.24, 0.76, 1]) expect((y(t + h) - y(t)) / h).toBeCloseTo((y(t) - y(t - h)) / h, 3)
    expect(y(0)).toBe(a)
    expect(y(1)).toBe(b)
    for (const steps of [[1 / 60], [1 / 144], [0.02, 0.34, 0.005, 0.12]]) {
      let t = 0,
        i = 0
      while (t < 1) {
        const next = t + steps[i++ % steps.length]
        expect((y(next) - y(t)) * (b - a)).toBeGreaterThanOrEqual(0)
        t = next
      }
    }
  }
})
import { DistrictCamera, inverse } from '../src/camera'
it('滚轮世界锚点与自由视口中心稳定', () => {
  const g = new Game(),
    c = new DistrictCamera(false)
  c.tick(0, 1280, 720, g)
  const a = inverse(c.pose, 1120, 80)
  c.wheel(1120, 80, -500, 1280, 720, 0)
  expect(inverse(c.pose, 1120, 80).x).toBeCloseTo(a.x)
  const center = inverse(c.pose, 640, 360)
  c.tick(1, 960, 600, g)
  expect(inverse(c.pose, 480, 300).x).toBeCloseTo(center.x)
  expect(inverse(c.pose, 480, 300).y).toBeCloseTo(center.y)
})
import { keyboardPan } from '../src/input'
it('方向键按屏幕距离归一，重复绑定不加速', () => {
  for (const hz of [30, 60, 120, 144]) {
    const { dx, dy } = keyboardPan(new Set(['ArrowUp', 'KeyD', 'ArrowRight']), 1 / hz)
    expect(Math.hypot(dx, dy) * hz).toBeCloseTo(660)
    expect(dx).toBe(-dy)
    expect(keyboardPan(new Set(['KeyS', 'ArrowDown']), 1 / hz).dy * hz).toBeCloseTo(-660)
  }
})
