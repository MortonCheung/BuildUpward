import { it, expect } from 'vitest'
import { strand, trailSample } from '../src/render/trail'
import { createProfile, sample } from '../src/core/motion'
it('R07.02 60、120、144Hz 共同采样点的尾迹亮度、方向与长度一致', () => {
  const p = createProfile(32, 2)
  const timeline = (hz: number) => {
    const out = []
    for (let i = 0; i <= p.duration * hz; i++) {
      const age = i / hz
      const { v } = sample(p, age)
      const trace = trailSample(v, 23, 24, 7, age, true)
      if (i % (hz / 12) === 0)
        out.push([trace, ...Array.from({ length: trace.count }, (_, j) => strand(trace, j, age))])
    }
    return out
  }
  expect(timeline(60)).toEqual(timeline(120))
  expect(timeline(60)).toEqual(timeline(144))
  for (const v of [-50, 50]) {
    const normal = trailSample(v, 60, 60, 0, 0.3, true)
    const combo = trailSample(v, 60, 60, 10, 0.3, true)
    expect(combo.sign).toBe(Math.sign(v))
    expect(combo.count).toBeGreaterThan(normal.count)
    expect(combo.length).toBeGreaterThan(normal.length)
    expect(strand(combo, 0, 0.3).opacity).toBeGreaterThan(strand(normal, 0, 0.3).opacity)
  }
  expect(trailSample(0, 60, 60, 10, 0.3, true).count).toBe(0)
})
