import type { Relic } from './relics'
import { rules, type BuildingSpec } from './config'

// Tier values and trigger rates are test fixtures, not a progression table.
export const rhythm = { finisherEvery: 3, deviceChance: 0.25 } as const
export const candidates = ['momentum', 'finisher', 'relay', 'tandem', 'express', 'depot'] as const
export const supported = [...candidates, 'insurance', 'device'] as const
export const talentTuning = { chain: 2, extra: 1, handover: 2, tandem: 0.25, express: 0.6, depot: 2 }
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
    gain: Number(rules.growthPerFlight),
    work: Math.min(spec.initialTopK.length, work),
  }
}

type EffectId = Talent | Relic
type Rule = {
  scope: 'equipment' | 'talent'
  trigger: 'launch' | 'hit' | 'miss' | 'delivery' | 'dispatch' | 'dwell' | 'return'
  group?: string
  max: 1
  op: 'add' | 'multiply' | 'override' | 'extra'
  stat?: 'power' | 'speed' | 'gain'
  value: number
}
const gear = (stat: Rule['stat']): Rule => ({
  scope: 'equipment',
  trigger: 'launch',
  op: 'add',
  max: 1,
  stat,
  value: 1,
})
const talent = (trigger: Rule['trigger'], value = 1): Rule => ({
  scope: 'talent',
  trigger,
  max: 1,
  op: 'extra',
  value,
})
export const effects: Record<EffectId, Rule> = {
  helmet: gear('power'),
  watch: gear('speed'),
  plan: gear('gain'),
  tandem: talent('dispatch', talentTuning.tandem),
  express: { ...talent('dwell', talentTuning.express), group: 'service' },
  depot: { ...talent('return', talentTuning.depot), group: 'service' },
  momentum: talent('hit', talentTuning.extra),
  finisher: talent('hit'),
  device: talent('hit'),
  insurance: talent('miss'),
  relay: talent('delivery', talentTuning.handover),
}
// Only the selected set is persisted. Registry order resolves ties, never inventory order.
export function effectSet(ids: readonly EffectId[]) {
  const groups = new Set<string>()
  return (Object.keys(effects) as EffectId[]).filter((id) => {
    const r = effects[id]
    if (!ids.includes(id) || (r.group && groups.has(r.group))) return false
    if (r.group) groups.add(r.group)
    return true
  })
}
export function applyGear(stats: ReturnType<typeof resolveStats>, ids: readonly Relic[]) {
  const active = effectSet(ids)
  for (const op of ['add', 'multiply', 'override'] as const)
    for (const id of active) {
      const r = effects[id]
      if (r.stat && r.op === op)
        stats[r.stat] =
          op === 'add' ? stats[r.stat] + r.value : op === 'multiply' ? stats[r.stat] * r.value : r.value
    }
  return stats
}
export function compatible(id: Talent, active: readonly Talent[]) {
  const group = effects[id].group
  return !active.includes(id) && (!group || !active.some((t) => effects[t].group === group))
}
export class Rhythm {
  active: Talent[] = []
  successes = 0
  insured = true
  stream = 0
  amount(id: Talent, trigger: Rule['trigger']) {
    return effects[id].trigger === trigger && effectSet(this.active).includes(id) ? effects[id].value : 0
  }
  hit() {
    let extra = 0
    if (this.amount('finisher', 'hit') && ++this.successes >= rhythm.finisherEvery) {
      this.successes = 0
      extra++
    }
    if (this.amount('device', 'hit')) {
      this.stream = (Math.imul(this.stream, 1664525) + 1013904223) >>> 0
      if (this.stream / 2 ** 32 < rhythm.deviceChance) extra++
    }
    return extra
  }
  protect(combo: number) {
    if (!combo || !this.insured || !this.amount('insurance', 'miss')) return false
    this.insured = false
    return true
  }
}
