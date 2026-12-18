import { it, expect } from 'vitest'
import { Game } from '../src/core/game'
import { sweepPose } from '../src/render/sweep'
import { createProfile } from '../src/core/motion'
import { shaftWidth } from '../src/core/config'
it('R07.01 传播、短停与自底回收，投影无关', () => {
  for (const h of [1, 5, 48, 88, 1e6]) {
    const p = createProfile(h, 10)
    const { A, B, C } = sweepPose(0, p),
      top = sweepPose(A, p).head
    expect(top).toBeGreaterThan(h)
    expect(top - h).toBeLessThanOrEqual(0.481)
    let prev = sweepPose(0, p)
    for (let i = 1; i <= 500; i++) {
      const age = ((A + B + C) * i) / 500
      const s = sweepPose(age, p)
      expect(s.head).toBeGreaterThanOrEqual(prev.head)
      expect(s.tail).toBeGreaterThanOrEqual(prev.tail)
      if (age > A) expect(s.head).toBe(top)
      if (age < A + B) expect(s.tail).toBe(0)
      prev = s
    }
    expect(prev.tail).toBe(top)
    expect(prev.opacity).toBe(0)
  }
})
it('R07.01 早按锁定突破后的下一趟，离屏与升级不重发', () => {
  const g = new Game(undefined, undefined, 41, 'world')
  g.rhythm.active = ['momentum']
  g.begin()
  g.drag(1)
  g.release()
  for (let i = 0; i < 5; i++) {
    const b = g.current
    g.tick(b.timeToLand - 0.07)
    expect(g.tap()).toBe(true)
    expect(g.tap()).toBe(false)
    const plan = b.sweepPlan!
    expect(plan.width).toBe(shaftWidth)
    expect(plan.target).toBeGreaterThan(b.height)
    expect(plan.flightId).toBe(i + 2)
    const copy = Game.restore(g.checkpoint())
    copy.tick(0.16)
    expect(copy.current.flightTarget).toBe(plan.target)
    g.select(1)
    g.levels[0]++
    g.tick(0.16)
    g.select(0)
    expect(b.sweepAge).toBeCloseTo(0.16)
    expect(b.flightTarget).toBe(plan.target)
    expect(b.flightId).toBe(plan.flightId)
  }
})
