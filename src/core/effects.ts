import { rules, type BuildingSpec } from './config'

// Tier values and trigger rates are test fixtures, not a progression table.
export const rhythm = { finisherEvery: 3, deviceChance: 0.25 } as const
export const candidates = ['momentum', 'finisher', 'relay'] as const
export const supported = [...candidates, 'insurance', 'device'] as const
export const talentTuning = { chain: 2, extra: 1, handover: 2 }
export type Talent = (typeof supported)[number]
export function resolveStats(
  spec: BuildingSpec,
  levels: readonly number[],
  tiers: readonly number[],
  growth: number,
) {
  const [power, speed, work] = levels.map((level, i) => ((tiers[i] ?? 0) >= (spec.minTier ?? 1) ? level : 1))
  return {
    power: spec.initialPower + growth + (power - 1) * rules.powerPerLevel,
    speed,
    gain: rules.growthPerFlight,
    work: Math.min(spec.initialTopK.length, work),
  }
}
export class Rhythm {
  active: Talent[] = []
  successes = 0
  insured = true
  stream = 0
  hit() {
    let extra = 0
    if (this.active.includes('finisher') && ++this.successes >= rhythm.finisherEvery) {
      this.successes = 0
      extra++
    }
    if (this.active.includes('device')) {
      this.stream = (Math.imul(this.stream, 1664525) + 1013904223) >>> 0
      if (this.stream / 2 ** 32 < rhythm.deviceChance) extra++
    }
    return extra
  }
  protect(combo: number) {
    if (!combo || !this.insured || !this.active.includes('insurance')) return false
    this.insured = false
    return true
  }
}
