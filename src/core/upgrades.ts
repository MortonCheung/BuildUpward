import type { Game } from './game'
import { breakthroughs, rules } from './config'
import { workRules } from './construction'
import { createProfile } from './motion'

// Save IDs never depend on display order. The three original numeric slots
// are also used by the motion kernel and legacy crew investment settings.
const legacy = ['power', 'speed', 'work'] as const
type Definition = {
  id: string
  name: string
  icon: (typeof legacy)[number]
  order: number
  group: string
  scope: string
  prerequisite: (g: Game) => string
  limit: (g: Game) => number
  price: (g: Game, level: number) => number
  describe: (g: Game, level: number) => string
}
function basic(slot: number, name: string, describe: Definition['describe']): Definition {
  const id = legacy[slot]
  return {
    id,
    icon: id,
    name,
    order: slot,
    group: '基础',
    scope: '全局 · 技术适配',
    prerequisite: () => '',
    limit: (g) =>
      slot === 2
        ? workRules.perFlight
        : g.buildings.some((b) => b.delivered && b.spec.branches.includes(slot))
          ? rules.branchCap
          : rules.initialCap,
    price: (g, lv) =>
      Math.ceil(
        (g.fineWork && lv === 1 ? workRules.firstCosts[slot] : rules.baseCosts[slot]) *
          rules.costFactor ** Math.min(4, lv - 1) *
          g.prices.advancedPrice ** Math.max(0, lv - 5),
      ),
    describe,
  }
}
// Experimental prices, deltas and gates. No extra random draws, clocks or currencies.
export const candidates = {
  yield: { name: '基础计件', group: '收益', icon: 'work', after: 0, price: 38, step: 1 },
  luck: { name: '额外收获', group: '收益', icon: 'work', after: 0, price: 62, step: 0.05 },
  chain: { name: '连击奖金', group: '收益', icon: 'power', after: 0, price: 45, step: 2 },
  service: { name: '停站收入', group: '运营', icon: 'work', after: 1, price: 150, step: 1 },
  dispatch: { name: '调度提速', group: '运营', icon: 'speed', after: 1, price: 180, step: 0.04 },
} as const
export type Candidate = keyof typeof candidates
const ids = Object.keys(candidates) as Candidate[]
export const candidateLimit = 4
export const delta = (id: Candidate, rank: number) => candidates[id].step * rank
export function rank(g: Game, id: Candidate) {
  const slot = upgradeIds.indexOf(id)
  return g.experimental && (!candidates[id].after || g.completions >= candidates[id].after)
    ? (g.levels[slot] ?? 1) - 1
    : 0
}
export function effect(g: Game, id: Candidate) {
  return delta(id, rank(g, id))
}
function extra(id: Candidate, index: number): Definition {
  const d = candidates[id]
  return {
    id,
    icon: d.icon,
    name: d.name,
    scope: '全局',
    group: d.group,
    order: 10 + index,
    prerequisite: (g) => (!g.experimental ? '对照模式已关闭' : g.completions < d.after ? '先交付首栋' : ''),
    limit: () => candidateLimit,
    price: (_, lv) => Math.ceil(d.price * 2.1 ** (lv - 1)),
    describe: (_, lv) => {
      const n = delta(id, lv)
      switch (id) {
        case 'yield':
          return '施工基数 ' + (rules.coinsPerFloor + n)
        case 'luck':
          return '额外率 ' + Math.round(100 * (rules.extraChance + n)) + '%'
        case 'chain':
          return '连击基数 ' + (rules.bonusCoins + n)
        case 'service':
          return '每站 ' + (1 + n) + ' 金'
        case 'dispatch':
          return '间隔 −' + n.toFixed(2) + ' 秒'
      }
    },
  }
}
export const upgrades: readonly Definition[] = [
  basic(0, '弹射力度', (g) => '弹力 +' + breakthroughs[g.breakthrough].power + ' 层'),
  basic(
    1,
    '运行速度',
    (g, lv) => '往返 ' + createProfile(g.current.maxHeight, lv + 1).duration.toFixed(2) + ' 秒',
  ),
  basic(2, '施工效率', (_, lv) => '每层 ' + (lv + 1) + ' 单位'),
  ...ids.map(extra),
]
export const upgradeIds = upgrades.map((u) => u.id)
export const ordered = upgrades.map((u, i) => ({ ...u, i })).sort((a, b) => a.order - b.order)
export function quote(g: Game, i: number) {
  const u = upgrades[i],
    level = g.levels[i],
    cap = u.limit(g)
  const price = u.price(g, level)
  const full = level >= cap
  const branch =
    full && cap === rules.initialCap
      ? g.buildings.find((b) => !b.delivered && b.spec.branches.includes(i))
      : undefined
  const reason =
    u.prerequisite(g) ||
    (full
      ? branch
        ? '交付' + branch.spec.name + '进阶'
        : '已达上限'
      : !Number.isSafeInteger(price) || price <= 0
        ? '价格无效'
        : price > g.coins
          ? '还差 ' + (price - g.coins) + ' 金币'
          : '')
  return { level, cap, price, full, reason, next: level + 1 < cap ? u.price(g, level + 1) : null }
}

// Restore by identity, including the primary and fallback investment slots.
// A missing order is the original three-skill schema. Reject ambiguous mappings.
export function migrateUpgrades(data: {
  upgradeIds?: unknown
  levels: unknown
  tiers: unknown
  investment?: { skill: number; backup?: number }
}) {
  const ids = data.upgradeIds === undefined ? legacy : data.upgradeIds
  if (
    !Array.isArray(ids) ||
    ids.length < legacy.length ||
    new Set(ids).size !== ids.length ||
    !legacy.every((id) => ids.includes(id)) ||
    ids.some((id) => !upgradeIds.includes(id))
  )
    throw Error('升级标识无效')
  const align = (values: unknown) => {
    if (!Array.isArray(values) || values.length !== ids.length) throw Error('升级记录无效')
    return upgradeIds.map((id) => (ids.includes(id) ? values[ids.indexOf(id)] : 1))
  }
  data.levels = align(data.levels)
  const tiers = data.tiers
  if (!Array.isArray(tiers) || tiers.length !== legacy.length) throw Error('技术等级无效')
  const tech = ids.filter((id) => legacy.some((t) => t === id))
  data.tiers = legacy.map((id) => tiers[tech.indexOf(id)])
  const index = (i: number) => {
    if (i === -1) return i
    if (!Number.isInteger(i) || i < 0 || i >= ids.length) throw Error('投资目标无效')
    return upgradeIds.indexOf(ids[i])
  }
  if (data.investment) {
    data.investment.skill = index(data.investment.skill)
    if (data.investment.backup !== undefined) data.investment.backup = index(data.investment.backup)
  }
}
