// V0.0.2 实验参数。高度以楼层计，时间为秒。每栋 K = initialTopK.length，升序，不足补零。
export interface BuildingSpec {
  minTier?: number
  id: number
  name: string
  floors: number
  initialTopK: readonly number[]
  initialPower: number
  branches: readonly number[]
  deliveryReward: number
}

export const residences: readonly BuildingSpec[] = [
  {
    id: 0,
    name: '1 号居民楼',
    floors: 36,
    initialTopK: [0, 2, 4, 6],
    initialPower: 8,
    branches: [0],
    deliveryReward: 100,
  },
  {
    id: 1,
    name: '2 号居民楼',
    floors: 48,
    initialTopK: [0, 0, 0, 0],
    initialPower: 6,
    branches: [1],
    deliveryReward: 150,
  },
]

export const rules = {
  minCharge: 0.035,
  baseCosts: [20, 20, 30],
  costFactor: 1.65,
  initialCap: 5,
  branchCap: 10,
  secondUnlockHeight: 0, // 1 号楼达到该高度时解锁 2 号楼
  operationSeconds: 5,
  deliveredComboCoins: 1,
  recoveryCoins: 1,
  powerPerLevel: 3,
  growthPerFlight: 1,
  manualStep: 0.25,
  breakthrough: 1,
  growthThreshold: 0.8,
  growthPerLevel: 1,
  coinsPerFloor: 4,
  passPercent: 10,
  extraChance: 0.2,
  landingShare: 0.35,
  overflowCap: 1.2,
  armBefore: 0.3,
  armAfter: 0.18,
  previewSeconds: 0.65,
  earlyWindow: 0.1,
  lateWindow: 0.1,
  reboundSeconds: 0.042,
  sweepShare: 0.8,
  crewDelay: 0.46,
  crewGrowth: 0.8,
  crewRate: 0.65,
  crewPower: 1,
  reboundBoost: 0.08,
  bonusCoins: 5,
  comboStep: 0.15,
} as const

// Experimental second district. Completion keys are derived from durable delivery flags.
export const business: readonly BuildingSpec[] = [
  {
    id: 2,
    name: '商务楼 A',
    floors: 56,
    initialTopK: [0, 0, 0, 0],
    initialPower: 9,
    branches: [2],
    deliveryReward: 180,
    minTier: 2,
  },
  {
    id: 3,
    name: '商务楼 B',
    floors: 64,
    initialTopK: [0, 0, 0, 0],
    initialPower: 10,
    branches: [],
    deliveryReward: 200,
    minTier: 2,
  },
]
export const districtKeys = ['residential.0', 'residential.1'] as const
export const frontier: BuildingSpec[] = ['珠峰施工站', '月面基地', '深空信标'].map((name, i) => ({
  id: 4 + i,
  name,
  floors: 72 + i * 8,
  initialTopK: [0, 0, 0, 0],
  initialPower: 12 + i * 2,
  branches: [],
  deliveryReward: 240 + i * 60,
}))
const regionInfo = [
  { name: '住宅区', key: '住宅验收证' },
  { name: '商务区', key: '登山许可' },
  { name: '珠峰', key: '月轨通行证' },
  { name: '月球', key: '深空坐标' },
  { name: '深空', key: '信标回执' },
]
// Experimental world units. Index is the durable building ID, not spatial order.
export const shaftWidth = 1.02 * 1.34
export const buildingWidth = 4.2
// Append-only save slots. Region order, construction order and spatial order are independent.
export const legacyWorldSize = 7
export const beaconId = 6
export const siteGeometry = [
  { id: 0, regionId: 0, x: 0, y: 0, family: 'home', required: true, prerequisite: null },
  { id: 1, regionId: 0, x: 12.8, y: 0, family: 'home', required: true, prerequisite: null },
  { id: 2, regionId: 1, x: 25.6, y: 0, family: 'office', required: true, prerequisite: 0 },
  { id: 3, regionId: 1, x: 38.4, y: 0, family: 'commerce', required: true, prerequisite: 0 },
  { id: 4, regionId: 2, x: -112, y: 0, family: 'summit', required: true, prerequisite: 1 },
  { id: 5, regionId: 3, x: -168, y: 76, family: 'habitat', required: true, prerequisite: 2 },
  { id: 6, regionId: 4, x: 112, y: 126, family: 'beacon', required: true, prerequisite: 3 },
  { id: 7, regionId: 2, x: -92, y: 0, family: 'relay', required: false, prerequisite: 1 },
  { id: 8, regionId: 3, x: -188, y: 76, family: 'mine', required: false, prerequisite: 2 },
  { id: 9, regionId: 4, x: 132, y: 126, family: 'dock', required: false, prerequisite: 3 },
] as const
export const annexes: BuildingSpec[] = ['高山中继站', '月面采矿场', '轨道船坞'].map((name, i) => ({
  id: legacyWorldSize + i,
  name,
  floors: 44 + i * 8,
  initialTopK: [0, 0, 0, 0],
  initialPower: 11 + i * 2,
  branches: [],
  deliveryReward: 150 + i * 30,
}))
export const worldSpecs = [...residences, ...business, ...frontier, ...annexes]
export const regions = regionInfo.map(({ name, key }, i) => {
  const group = siteGeometry.filter((s) => s.regionId === i)
  const sites = group.map((s) => Number(s.id))
  return {
    name,
    key,
    sites,
    spatial: [...sites].sort((a, b) => siteGeometry[a].x - siteGeometry[b].x),
    required: group.filter((s) => s.required).map((s) => Number(s.id)),
  }
})
export const positions = siteGeometry.map((s) => s.x)
export const elevations = siteGeometry.map((s) => s.y)
const station = siteGeometry[4]
export const summit = { x: station.x - 16, y: station.y + frontier[0].floors }
export const mountain = {
  left: summit.x - 32,
  right: station.x - buildingWidth / 2 - 0.6,
  peak: summit,
}
export const bounds = {
  left: Math.min(...positions, mountain.left, positions[5] - 15) - 16,
  right: Math.max(...positions, positions[6] + 9, mountain.right) + 16,
  top: Math.max(summit.y, ...worldSpecs.map((b) => elevations[b.id] + b.floors)) + 4,
}
// Experimental unlocks by number of completed sites.
export const automation = {
  first: 1,
  second: 2,
  fast: 2,
  rate: 3,
  work: 4,
  qte: 4,
  chance: 0.52,
  autoBreakthrough: 0.5,
  supportGrowth: 0.35,
  investmentAfter: 5,
  investmentEnabled: true,
  cap: 1,
  advancedRate: 0.94,
  growthPerPowerLevel: 0.06,
  fastDelay: 0.23,
}
// Experimental purchasing-power curve. A site never changes scale after a later unlock.
export const economy = {
  construction: [1, 7, 16, 64, 256],
  pass: [1, 2, 4, 8, 16],
  comboCap: 6,
  advancedPrice: 2.2,
}

// Alternative curve for lab comparisons only. Leave historic floors untouched.
export const steep = { ...economy, construction: [1, 8, 25, 125, 625], advancedPrice: 2.5 }

export const breakthroughs = {
  A: { step: rules.manualStep, power: rules.powerPerLevel },
  B: { step: 0, power: 8 }, // 16 + 9 * 8 reaches the final 88-floor site without timing input.
  C: { step: 1 / 8, power: rules.powerPerLevel },
}

export const abilities = {
  crew: { region: 0, after: automation.first, label: '施工队 · 可派往下一栋' },
  dispatch: { region: 1, after: automation.second, label: '二队与跨区接班' },
  autoBreak: { region: 2, after: automation.qte, label: '珠峰 · 自动突破' },
  invest: { region: 3, after: automation.investmentAfter, label: '月球 · 可设自动投资' },
  support: { region: 4, after: 6, label: '深空 · 停站支援与刻度停工' },
  stop: { region: 4, after: 6, label: '深空 · 可按进度停工' },
  cooperation: { region: 4, after: 7, label: '协作 · 下一次停站加 1 金' },
} as const
