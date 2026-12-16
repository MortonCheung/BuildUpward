import { describe, expect, it } from 'vitest'
import { createProfile, crossingTime, motionTuning, sample } from '../src/core/motion'

const heights = [1, 6, 9, 18, 36, 48, 1000, 1_000_000]
const levels = [1, 5, 10]
describe('受控制动和重力限速', () => {
  it('验证制动、顶点、限速与接触瞬间，目标之外不发楼层事件', () => {
    for (const h of heights) {
      for (const level of levels) {
        const p = createProfile(h, level)
        expect(sample(p, 0)).toMatchObject({ y: 0, v: p.v0, phase: 'up' })
        expect(sample(p, p.upTime)).toMatchObject({ y: h, v: 0, phase: 'down', direction: 0 })
        expect(sample(p, p.duration)).toMatchObject({ y: 0, v: 0, phase: 'land' })
        expect(sample(p, p.duration + 5).y).toBe(0)
        expect(sample(p, p.cruiseTime).v / p.v0).toBeCloseTo(1, 10)
        expect(-sample(p, p.duration - 1e-8).v / p.impactSpeed).toBeCloseTo(1, 6)
        expect(p.impactSpeed).toBeLessThanOrEqual(p.fallCap)
        expect(() => crossingTime(p, h + 1, 'up')).toThrow(RangeError)
        for (const fraction of [0, 0.01, 0.5, 0.95, 1]) {
          for (const leg of ['up', 'down'] as const) {
            const t = crossingTime(p, h * fraction, leg)
            expect(sample(p, t).y / h).toBeCloseTo(fraction, 11)
          }
        }
      }
    }
  })
  it('提升真实速度与制动能力，上限独立，下降加速度不变', () => {
    for (const h of heights) {
      const a = createProfile(h, 1),
        b = createProfile(h, 10),
        c = createProfile(h, 10000)
      expect(b.v0).toBeGreaterThan(a.v0)
      expect(b.duration).toBeLessThan(a.duration)
      expect(c.duration).toBeLessThan(b.duration)
      expect(c.gravity).toBe(a.gravity)
      expect(c.brake / a.brake).toBeCloseTo(1 + motionTuning.brakeBonus * motionTuning.levelLimit)
      expect(c.v0 / a.v0).toBeLessThanOrEqual(1 + motionTuning.levelLimit + 1e-12)
      expect(c.fallCap / a.fallCap).toBeCloseTo(1 + motionTuning.terminalBonus * motionTuning.levelLimit)
    }
    expect(createProfile(1, 10).cruiseTime).toBe(0)
    expect(createProfile(36, 1).cruiseTime).toBeGreaterThan(0)
    expect(createProfile(1000, 1).duration).toBeGreaterThan(createProfile(48, 1).duration)
    expect(createProfile(1_000_000, 1).duration).toBeLessThan(4)
  })
  it('多刷新率和不规则步进均在目标内单调运行，顶点与触底截止明确', () => {
    for (const h of heights)
      for (const level of levels) {
        const p = createProfile(h, level)
        for (const steps of [
          [1 / 30],
          [1 / 60],
          [1 / 120],
          [1 / 144],
          [1 / 240],
          [0.003, 0.027, 0.2, 0.035, 0.18],
        ]) {
          let previous = sample(p, 0)
          let valid = true
          for (let i = 0, t = 0; t < p.duration; i++) {
            t += steps[i % steps.length]
            const s = sample(p, t)
            valid &&=
              s.y >= 0 &&
              s.y <= h &&
              Number.isFinite(s.a) &&
              Number.isFinite(s.v) &&
              (s.phase !== 'up' || (s.y >= previous.y && s.v >= 0)) &&
              (previous.phase !== 'down' || (s.y <= previous.y && s.v <= 0))
            previous = s
          }
          expect(valid).toBe(true)
          expect(previous.phase).toBe('land')
        }
      }
  })
})
