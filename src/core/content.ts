// 探索版内容与数值配置。所有数值均为实验值，不是正式策划定稿。
// legacy 完整保留 V0.0.3 的两栋楼与公式，供既有测试和对照使用。
import { rules as legacyRules, residences, type RuleSet } from './config'

export type StageId = 'residence' | 'cbd' | 'everest' | 'moon' | 'deep'
export type DebtMode = 'none' | 'A' | 'B'
export type AutoGrowthMode = 'A' | 'B'

export interface BuildingDef {
  id: number
  key: string
  name: string
  short: string
  stage: number
  required: boolean
  floors: number
  k: number
  initial: number[]
  initialPower: number
  startCost: number
  deliveryReward: number
  operationReward: number // 每 5 个游戏时间单位的基础运营金币
  keys: string[]
  branches: readonly number[]
  description: string
  x: number
}

export interface StageDef {
  id: StageId
  name: string
  index: number
  requires: string[] // 进入本阶段所需钥匙（上一阶段必经楼交付）
  mechanic: string
  detail: string
  palette: { sky: number; ground: number; haze: number; accent: number }
}

export interface SkillDef {
  id: string
  name: string
  icon: 'power' | 'speed' | 'work' | 'building' | 'area' | 'team' | 'coin' | 'qte'
  description: string
  baseCost: number
  costFactor: number
  cap: number
  unlockStage: number
  requiresDelivered?: number
  effect: (level: number) => string
}

export interface ProfileDef {
  id: 'legacy' | 'preview' | 'standardCandidate'
  label: string
  description: string
  ruleOverrides: Partial<RuleSet>
  buildings: BuildingDef[]
  stages: StageDef[]
  skills: SkillDef[]
  initialCoins: number
  powerPerLevel: number
  growthPerLevel: number
  coinPerSkillLevel: number
  luckPerSkillLevel: number
  operationPerSkillLevel: number
  auto: {
    interval: number
    intervalPerLevel: number
    minInterval: number
    incomeFactor: number
    growthFactor: number
    initialRatio: number
    ratioPerLevel: number
  }
  crew: {
    firstCost: number
    costFactor: number
    maxByStage: number[]
  }
  debt: {
    mode: DebtMode
    principal: number
    cycleSeconds: number
    interest: number
    releaseShare: number
    repayShare: number
    progressGrace: number
  }
  tech: {
    perTier: number
    cap: number
    mode: AutoGrowthMode // A=按回补层级叠乘；B=只取最高一级
  }
  ending: {
    fakeRun: number // 首次到达终局的周目显示假结局
    trueRequiresClearDebt: boolean
  }
  growthFloorShare: number
  growthLevelShare: number
  comboCap: number
}

export const STAGES: StageDef[] = [
  {
    id: 'residence', name: '居民街区', index: 0, requires: [],
    mechanic: '基础施工', detail: '弹射覆盖楼层，Top-K 全部到达楼顶后整栋交付。首次交付后可招募施工队。',
    palette: { sky: 0xf6f3ea, ground: 0xd8cfb8, haze: 0xb9c7bd, accent: 0x23796f },
  },
  {
    id: 'cbd', name: 'CBD', index: 1, requires: ['key_res_a', 'key_res_b'],
    mechanic: '多队并行 · 技术适配', detail: '最多三支施工队同时开工；新阶段技术会回补旧楼，老楼成长更快。',
    palette: { sky: 0xeaf1f2, ground: 0xbfc9c6, haze: 0x9fb6bd, accent: 0x2f6680 },
  },
  {
    id: 'everest', name: '珠峰营地', index: 2, requires: ['key_cbd_office', 'key_cbd_mall'],
    mechanic: '高空补给 · 里程碑', detail: '高空阶段每次达到固定高度里程碑都会发放补给；旧楼回补收益提高。',
    palette: { sky: 0xeef4f7, ground: 0xdde4e2, haze: 0xaec3cf, accent: 0x4d7189 },
  },
  {
    id: 'moon', name: '月球基地', index: 3, requires: ['key_everest_station'],
    mechanic: '低重力 · 长滞空', detail: '飞行时间延长 30%，QTE 预读更从容；自动施工节奏需要重新安排。',
    palette: { sky: 0x1d2230, ground: 0x555a66, haze: 0x353c50, accent: 0x9bb7d4 },
  },
  {
    id: 'deep', name: '太阳系外', index: 4, requires: ['key_moon_base'],
    mechanic: '深空协同 · 大数施工', detail: '所有施工队获得深空协同加成；完成深空信标即可抵达本阶段终局。',
    palette: { sky: 0x101426, ground: 0x302c46, haze: 0x252a4a, accent: 0xd0a85c },
  },
]

const REQUIRED_KEYS: Record<string, string[]> = {
  res_a: ['key_res_a'],
  res_b: ['key_res_b'],
  cbd_office: ['key_cbd_office'],
  cbd_mall: ['key_cbd_mall'],
  everest_station: ['key_everest_station'],
  moon_base: ['key_moon_base'],
  deep_beacon: ['key_deep_beacon'],
}

interface ContentRow {
  key: string
  name: string
  short: string
  stage: number
  required?: boolean
  preview: number
  standard: number
  power: number
  reward: number
  operation: number
  start?: number
  description: string
}

const ROWS: ContentRow[] = [
  { key: 'res_a', name: '1 号居民楼', short: '居民 A', stage: 0, required: true, preview: 12, standard: 36, power: 0.5, reward: 120, operation: 1, description: '第一栋住宅，熟悉弹射、覆盖与整栋交付。' },
  { key: 'res_b', name: '2 号居民楼', short: '居民 B', stage: 0, required: true, preview: 18, standard: 48, power: 0.46, reward: 180, operation: 1.4, description: '第二栋住宅，与 A 共同取得 CBD 准入。' },
  { key: 'res_c', name: '社区活动中心', short: '社区 C', stage: 0, preview: 10, standard: 24, power: 0.55, reward: 100, operation: 2.2, start: 70, description: '可选楼：交付后全局金币收益 +8%（实验）。' },
  { key: 'cbd_office', name: 'CBD 写字楼', short: '写字楼', stage: 1, required: true, preview: 24, standard: 72, power: 0.44, reward: 320, operation: 3, description: 'CBD 必经楼，解锁珠峰准入之一。' },
  { key: 'cbd_mall', name: '商业塔', short: '商业塔', stage: 1, required: true, preview: 30, standard: 90, power: 0.42, reward: 420, operation: 4, description: 'CBD 必经楼，运营收入更高。' },
  { key: 'cbd_hub', name: '商业中心', short: '商业中心', stage: 1, preview: 18, standard: 60, power: 0.5, reward: 260, operation: 7, start: 360, description: '可选楼：交付后所有运营收入 +15%（实验）。' },
  { key: 'everest_station', name: '高山施工站', short: '施工站', stage: 2, required: true, preview: 40, standard: 160, power: 0.4, reward: 800, operation: 7, description: '珠峰必经楼，超高施工与里程碑补给。' },
  { key: 'everest_lab', name: '高山研究所', short: '研究所', stage: 2, preview: 32, standard: 130, power: 0.44, reward: 680, operation: 9, start: 900, description: '可选楼：交付后自然成长 +10%（实验）。' },
  { key: 'everest_view', name: '山脊观测站', short: '观测站', stage: 2, preview: 24, standard: 96, power: 0.48, reward: 520, operation: 10, start: 1200, description: '可选楼：提供运营收入与永久收藏里程碑。' },
  { key: 'moon_base', name: '月面基地', short: '月面基地', stage: 3, required: true, preview: 60, standard: 240, power: 0.38, reward: 1600, operation: 14, description: '月球必经楼，低重力长飞行。' },
  { key: 'moon_rail', name: '轨道升降站', short: '轨道站', stage: 3, preview: 42, standard: 180, power: 0.42, reward: 1200, operation: 18, start: 2600, description: '可选楼：交付后自动施工频率 +12%（实验）。' },
  { key: 'deep_beacon', name: '深空信标', short: '深空信标', stage: 4, required: true, preview: 90, standard: 360, power: 0.36, reward: 3600, operation: 28, description: '终局必经建筑，建成后触发阶段结局。' },
  { key: 'deep_port', name: '星港', short: '星港', stage: 4, preview: 64, standard: 260, power: 0.4, reward: 2600, operation: 40, start: 6000, description: '可选楼：极高运营产出与收官展示。' },
]

function makeBuildings(mode: 'preview' | 'standardCandidate'): BuildingDef[] {
  return ROWS.map((row, i) => {
    const floors = mode === 'preview' ? row.preview : row.standard
    const k = mode === 'preview' ? 3 : 4
    const initial = Array.from({ length: k }, (_, j) => Math.min(floors, Math.round(floors * 0.04 * j)))
    return {
      id: i,
      key: row.key,
      name: row.name,
      short: row.short,
      stage: row.stage,
      required: !!row.required,
      floors,
      k,
      initial,
      initialPower: Math.max(3, Math.round(floors * row.power)),
      startCost: row.start ?? 0,
      deliveryReward: Math.round(row.reward * (mode === 'preview' ? 1 : 1.35)),
      operationReward: row.operation * (mode === 'preview' ? 1 : 1.6),
      keys: REQUIRED_KEYS[row.key] ?? [],
      branches: [Math.min(2, row.stage)],
      description: row.description,
      x: row.stage * 46 + (i % 3) * 14,
    }
  })
}

const ICONS: SkillDef['icon'][] = ['power', 'speed', 'work', 'building', 'coin', 'qte', 'area', 'team', 'building', 'coin']

function skill(
  id: string, name: string, description: string, baseCost: number, factor: number,
  cap: number, unlockStage: number, effect: (level: number) => string,
  requiresDelivered = 0,
): SkillDef {
  const index = ['power', 'speed', 'growth', 'efficiency', 'coin', 'luck', 'operation', 'autoRate', 'autoGrowth', 'qte'].indexOf(id)
  return {
    id, name, icon: ICONS[index] ?? 'building', description,
    baseCost, costFactor: factor, cap, unlockStage, effect, requiresDelivered,
  }
}

const SKILLS: SkillDef[] = [
  skill('power', '弹射力度', '提高满蓄力可达高度；在途飞行锁定，下一趟生效。', 15, 1.42, 12, 0, l => `每级 +${4 + Math.min(4, l)} 层力度（当前 Lv.${l}）`),
  skill('speed', '运行速度', '缩短上升与下落时间，不改变金币总量。', 15, 1.48, 10, 0, l => `往返速度 +${Math.round(18 * (l - 1))}%`),
  skill('growth', '自然成长', '每次到达顶点永久提高力度，是突破楼顶的核心。', 20, 1.5, 12, 0, l => `每趟成长 +${l - 1} 层`),
  skill('coin', '金币收益', '提高普通施工、落地与连击金币。', 35, 1.55, 10, 0, l => `金币 +${12 * (l - 1)}%`),
  skill('qte', 'QTE 校准', '扩大判定窗口，但不代替你按下判定。', 30, 1.55, 8, 0, l => `判定窗口 +${8 * (l - 1)}%`),
  skill('autoRate', '自动调度', '缩短施工队两趟之间的等待。', 45, 1.6, 8, 0, l => `自动间隔 -${Math.round(8 * (l - 1))}%`, 1),
  skill('efficiency', '施工效率', '每趟额外插入一次前缀施工；额外施工不产普通金币、不递归。', 70, 1.75, 4, 1, l => `每趟 +${l - 1} 次额外覆盖`),
  skill('luck', '额外幸运', '提高每层普通施工的额外金币概率。', 50, 1.6, 8, 1, l => `额外概率 +${Math.round(3 * (l - 1))}%`),
  skill('operation', '运营管理', '提高所有已交付建筑的运营产出。', 60, 1.6, 10, 1, l => `运营 +${25 * (l - 1)}%`),
  skill('autoGrowth', '自动成长', '提高自动施工允许达到的高度比例，满级可自行封顶。', 80, 1.7, 9, 0, l => `自动高度上限 ${Math.round(Math.min(1, 0.32 + 0.085 * (l - 1)) * 100)}%`, 1),
]

const LEGACY_SKILLS: SkillDef[] = [
  { ...SKILLS[0], id: 'power', name: '弹射力度', baseCost: 20, costFactor: 1.65, cap: 10, effect: l => `满蓄力 +${3 * (l - 1)} 层` },
  { ...SKILLS[1], id: 'speed', name: '运行速度', baseCost: 20, costFactor: 1.65, cap: 10, effect: l => `往返速度 +${Math.round(18 * (l - 1))}%` },
  { ...SKILLS[2], id: 'growth', name: '施工效率', baseCost: 30, costFactor: 1.65, cap: 10, effect: l => `每趟自然成长 +${l - 1} 层` },
]

function legacyBuildings(): BuildingDef[] {
  return residences.map(s => ({
    id: s.id, key: `legacy_${s.id}`, name: s.name, short: s.name,
    stage: 0, required: true, floors: s.floors, k: s.initialTopK.length,
    initial: [...s.initialTopK], initialPower: s.initialPower,
    startCost: 0, deliveryReward: s.deliveryReward, operationReward: 1,
    keys: [], branches: s.branches, description: '', x: s.id * 14,
  }))
}

const previewRules: Partial<typeof legacyRules> = {
  baseCosts: [15, 15, 20],
  costFactor: 1.45,
  initialCap: 12,
  branchCap: 16,
  operationSeconds: 5,
  coinsPerFloor: 4,
  growthPerFlight: 1.4,
  growthPerLevel: 0.8,
  powerPerLevel: 4,
}

export const PROFILES: Record<string, ProfileDef> = {
  legacy: {
    id: 'legacy', label: 'V0.0.3 旧数值', description: '保留双楼 36/48 层与原公式，仅用于回归测试。',
    ruleOverrides: {}, buildings: legacyBuildings(), stages: [STAGES[0]], skills: LEGACY_SKILLS,
    initialCoins: 0, powerPerLevel: 3, growthPerLevel: 1,
    coinPerSkillLevel: 0, luckPerSkillLevel: 0, operationPerSkillLevel: 0,
    auto: { interval: 2.2, intervalPerLevel: 0.08, minInterval: 0.7, incomeFactor: 0.65, growthFactor: 0.8, initialRatio: 0.3, ratioPerLevel: 0.09 },
    crew: { firstCost: 60, costFactor: 1.8, maxByStage: [1, 3, 4, 5, 6] },
    debt: { mode: 'none', principal: 0, cycleSeconds: 45, interest: 0.01, releaseShare: 0.35, repayShare: 0.5, progressGrace: 60 },
    tech: { perTier: 0.1, cap: 2.5, mode: 'A' }, ending: { fakeRun: 0, trueRequiresClearDebt: true },
    growthFloorShare: 0.1, growthLevelShare: 0.025, comboCap: 30,
  },
  preview: {
    id: 'preview', label: '快速试玩（推荐）', description: '完整五阶段与结局，缩短楼层和成本；不是正式时长平衡。',
    ruleOverrides: previewRules, buildings: makeBuildings('preview'), stages: STAGES, skills: SKILLS,
    initialCoins: 0, powerPerLevel: 4, growthPerLevel: 0.8,
    coinPerSkillLevel: 0.12, luckPerSkillLevel: 0.03, operationPerSkillLevel: 0.25,
    auto: { interval: 2.0, intervalPerLevel: 0.08, minInterval: 0.65, incomeFactor: 0.65, growthFactor: 0.85, initialRatio: 0.32, ratioPerLevel: 0.095 },
    crew: { firstCost: 55, costFactor: 1.75, maxByStage: [1, 3, 4, 5, 6] },
    debt: { mode: 'B', principal: 160, cycleSeconds: 40, interest: 0.008, releaseShare: 0.35, repayShare: 0.5, progressGrace: 55 },
    tech: { perTier: 0.1, cap: 2.5, mode: 'A' }, ending: { fakeRun: 0, trueRequiresClearDebt: true },
    growthFloorShare: 0.16, growthLevelShare: 0.035, comboCap: 20,
  },
  standardCandidate: {
    id: 'standardCandidate', label: '常规数值候选', description: '更接近原策划的高楼与成本，用于节奏模拟，不代表正式平衡。',
    ruleOverrides: { ...previewRules, growthPerFlight: 1, growthPerLevel: 1, powerPerLevel: 3, coinsPerFloor: 4 },
    buildings: makeBuildings('standardCandidate'), stages: STAGES, skills: SKILLS,
    initialCoins: 0, powerPerLevel: 3, growthPerLevel: 1,
    coinPerSkillLevel: 0.12, luckPerSkillLevel: 0.03, operationPerSkillLevel: 0.25,
    auto: { interval: 2.4, intervalPerLevel: 0.08, minInterval: 0.8, incomeFactor: 0.65, growthFactor: 0.8, initialRatio: 0.3, ratioPerLevel: 0.09 },
    crew: { firstCost: 80, costFactor: 1.8, maxByStage: [1, 3, 4, 5, 6] },
    debt: { mode: 'B', principal: 400, cycleSeconds: 60, interest: 0.01, releaseShare: 0.3, repayShare: 0.5, progressGrace: 75 },
    tech: { perTier: 0.1, cap: 2.5, mode: 'A' }, ending: { fakeRun: 0, trueRequiresClearDebt: true },
    growthFloorShare: 0.1, growthLevelShare: 0.025, comboCap: 30,
  },
}

export function getProfile(id: string | null | undefined): ProfileDef {
  return PROFILES[id ?? 'preview'] ?? PROFILES.preview
}

export function stageForBuilding(def: BuildingDef): StageDef {
  return STAGES[def.stage] ?? STAGES[0]
}
