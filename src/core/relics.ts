// 永久遗物：跨周目收藏，默认 2 个装备槽。获取里程碑由 Game 检查并写入 MetaState。
export interface RelicDef {
  id: string
  name: string
  slot: string
  description: string
  unlock: string
}

export const RELIC_SLOTS = 2

export const RELICS: RelicDef[] = [
  { id: 'helmet', name: '旧安全帽', slot: '开局', description: '每周目前 2 次交付额外获得 60 金币。', unlock: '首次交付居民 A' },
  { id: 'watch', name: '校准怀表', slot: 'QTE', description: 'QTE 判定窗口 +25%，不自动成功。', unlock: '交付居民 B' },
  { id: 'blueprint', name: '折痕图纸', slot: '技能', description: '本周目前 3 次成功购买技能享受 8 折。', unlock: '首次交付 CBD 建筑' },
  { id: 'whistle', name: '领班哨子', slot: '队伍', description: '本周目第一支施工队招募费用 -40%。', unlock: '首次招募施工队' },
  { id: 'stamp', name: '验收印章', slot: '天赋', description: '每周目一次：重抽当前待选天赋。', unlock: '首次看到假结局' },
  { id: 'spring', name: '备用弹簧', slot: '弹射', description: '每栋楼首次手动发射的可达高度 +12%。', unlock: '抵达珠峰阶段' },
  { id: 'gloves', name: '防滑手套', slot: 'QTE', description: '每栋楼首次 QTE 失误由手套保护：保留连击，不视为成功。优先于节奏保险。', unlock: '首次 QTE 失误' },
  { id: 'compass', name: '测绘罗盘', slot: '里程碑', description: '每个阶段首栋楼的前 4 个高度里程碑奖励翻倍。', unlock: '交付高山施工站' },
  { id: 'ticket', name: '回乡车票', slot: '回补', description: '每进入一个新阶段，首次交付旧阶段建筑时额外获得 150 金币。', unlock: '抵达月球阶段' },
  { id: 'toolpass', name: '工具借用证', slot: '技能', description: '本周目第一次购买基础价不高于 40 的技能免费；优先于折痕图纸。', unlock: '交付 CBD 写字楼' },
  { id: 'checklist', name: '验收清单', slot: '交付', description: '每阶段首次交付额外获得该建筑交付奖励的 15%。', unlock: '首次交付月球建筑' },
  { id: 'log', name: '旧施工日志', slot: '回补', description: '新周目中，在旧周目已到达阶段之前的每阶段首次交付获得追赶金币。', unlock: '完成一次假结局' },
]

export const relicById = (id: string) => RELICS.find(r => r.id === id)

export interface MetaState {
  schemaVersion: number
  unlockedRelics: string[]
  farthestStage: number
  fakeEndings: number
  trueEndings: number
  totalRuns: number
  debtResidual: number
  escrowResidual: number
  milestones: string[]
  stats: { deliveries: number; qteSuccess: number; playSeconds: number }
}

export function initialMeta(): MetaState {
  return {
    schemaVersion: 1,
    unlockedRelics: [],
    farthestStage: 0,
    fakeEndings: 0,
    trueEndings: 0,
    totalRuns: 0,
    debtResidual: 0,
    escrowResidual: 0,
    milestones: [],
    stats: { deliveries: 0, qteSuccess: 0, playSeconds: 0 },
  }
}

export function unlockRelic(meta: MetaState, id: string): boolean {
  if (meta.unlockedRelics.includes(id)) return false
  meta.unlockedRelics.push(id)
  return true
}
