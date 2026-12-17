import { expect, it } from 'vitest'
import { DistrictCamera, fit, layout, project, inverse, visible } from '../src/camera'
import { Game } from '../src/core/game'
it('投影往返、各楼高相同比例和底座留白', () => {
  for (const n of [6, 9, 18, 32, 48, 1000, 1e6]) {
    const p = fit(1280, 760, 1, n)
    const v = project(p, layout.spacing, n)
    expect(v.x).toBeCloseTo(0.5275 * 1280)
    expect(inverse(p, v.x, v.y).y).toBeCloseTo(n)
    expect(p.ground + layout.pit * p.floor).toBeLessThan(760)
    const c = new DistrictCamera()
    c.pose = p
    const frame = c.frame(new Game().current, 1280, 760, 0, false)
    expect(frame.width / frame.floor).toBeCloseTo(4.2)
    expect(frame.ch / frame.floor).toBeCloseTo(0.76)
  }
})
it('滚轮反转保留光标世界锚点、邻楼可见、复位无尾巴', () => {
  const c = new DistrictCamera(),
    g = new Game(),
    tick = () => c.tick(0.55, 1280, 760, g)
  tick()
  const start = { ...c.pose },
    pt = inverse(c.pose, 700, 450)
  expect(visible(c.frame(g.buildings[1], 1280, 760, 0, false))).toBe(false)
  for (let i = 0; i < 20; i++) {
    c.wheel(700, 450, i % 2 ? -260 : 260, 1280, 760, 0)
    tick()
  }
  expect(inverse(c.pose, 700, 450).x).toBeCloseTo(pt.x)
  c.wheel(700, 450, 700, 1280, 760, 0)
  tick()
  expect(visible(c.frame(g.buildings[1], 1280, 760, 0, false))).toBe(true)
  c.reset()
  tick()
  expect(c.pose).toEqual(start)
  expect(c.moving).toBe(false)
})
it('滚轮中途反向从当前投影起算', () => {
  const camera = new DistrictCamera()
  const game = new Game()
  camera.tick(0, 1280, 760, game)
  camera.wheel(640, 400, 320, 1280, 760, 0)
  camera.tick(0.016, 1280, 760, game)
  const small = camera.pose.floor
  camera.wheel(640, 400, -50, 1280, 760, 0)
  camera.tick(0.016, 1280, 760, game)
  expect(camera.pose.floor).toBeGreaterThan(small)
})
it('R02.02 同时间键盘反向与自动聚焦匹配，拖拽即停', () => {
  function path(hz: number) {
    const c = new DistrictCamera(),
      g = new Game()
    c.tick(0, 1280, 760, g)
    const trace = []
    for (const speed of [660, -660, 0]) {
      for (let i = 0; i < hz / 3; i++) c.keyboard(speed, 0, 1 / hz)
      trace.push(c.pose.originX)
    }
    c.pan(57, 11)
    const x = c.pose.originX
    c.keyboard(0, 0, 0.1)
    expect(c.pose.originX).toBe(x)
    g.select(1)
    for (let i = 0; i < hz / 6; i++) c.tick(1 / hz, 1280, 760, g)
    trace.push(c.pose.originX)
    g.select(0)
    for (let i = 0; i < hz / 6; i++) c.tick(1 / hz, 1280, 760, g)
    trace.push(c.pose.originX)
    c.tick(1, 1280, 760, g)
    expect(c.moving).toBe(false)
    return trace
  }
  const baseline = path(60)
  for (const hz of [120, 144]) path(hz).forEach((x, i) => expect(Math.abs(x - baseline[i])).toBeLessThan(0.1))
})
it('R02.02 高频滚轮保持当前光标，双指平移保留中点', () => {
  const c = new DistrictCamera(),
    g = new Game()
  c.tick(0, 1280, 760, g)
  for (let i = 0; i < 100; i++) {
    const x = 450 + i,
      y = 315
    const a = inverse(c.pose, x, y)
    c.wheel(x, y, i < 50 ? 8 : -8, 1280, 760)
    c.tick(1 / 144, 1280, 760, g)
    const b = project(c.pose, a.x, a.y)
    expect(Math.hypot(x - b.x, y - b.y)).toBeLessThan(0.01)
  }
  const m = inverse(c.pose, 480, 350)
  c.pinch(480, 350, 1.25, 12, -18)
  const b = project(c.pose, m.x, m.y)
  expect(b.x).toBeCloseTo(492)
  expect(b.y).toBeCloseTo(332)
})
