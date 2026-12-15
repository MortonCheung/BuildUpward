// V0.0.2 实验参数。高度以楼层计，时间为秒。每栋 K = initialTopK.length，升序，不足补零。
export interface BuildingSpec {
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
  // 运动时间预算（秒）。随高度缓增后饱和：短跳轻快，极高楼不会慢落。
  // 速度技能以 speedPerLevel 缩放真实速度（v0、触底速度），不只是压缩时长。
  upBase: 0.72,
  upPerFloor: 0.035,
  upMin: 0.62,
  upMax: 1.85,
  dnBase: 0.55,
  dnPerFloor: 0.035,
  dnMin: 0.48,
  dnMax: 1.35,
  apexPause: 0.05, // 顶点停顿，方向转换自然
  fallAccelShare: 0.6, // 下落加速段距离占比，其余为限速段
  keyChargeSeconds: 0.9, // 键盘按住蓄满所需秒数
  baseCosts: [20, 20, 30],
  costFactor: 1.65,
  initialCap: 5,
  branchCap: 10,
  secondUnlockHeight: 0, // 1 号楼达到该高度时解锁 2 号楼
  operationSeconds: 5,
  deliveredComboCoins: 1,
  powerPerLevel: 3,
  speedPerLevel: 0.18,
  growthPerFlight: 1,
  growthPerLevel: 1,
  coinsPerFloor: 4,
  extraChance: 0.2,
  landingShare: 0.15,
  overflowCap: 1.2,
  previewSeconds: 0.65,
  earlyWindow: 0.18,
  lateWindow: 0.2,
  reboundSeconds: 0.14,
  reboundBoost: 0.08,
  bonusCoins: 5,
  comboStep: 0.15,
}

export type RuleSet = {
  [K in Exclude<keyof typeof rules, 'baseCosts'>]: number
} & { baseCosts: readonly number[] }
