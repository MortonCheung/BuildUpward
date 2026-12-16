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
  recoveryCoins:1,
  powerPerLevel: 3,
  growthPerFlight: 1,
  growthPerLevel: 1,
  coinsPerFloor: 4,
  extraChance: 0.2,
  landingShare: 0.35,
  overflowCap: 1.2,
  armBefore:.30,armAfter:.18,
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
