// 本周目天赋池：V2.1 节奏三张 + 15 张候选的实验实现。
// 数值均为探索值；具体触发逻辑集中在 Game，避免事件监听器递归。
export interface TalentDef {
  id: string
  name: string
  rarity: '节奏' | '成长' | '运营' | '协同'
  description: string
  maxStack: number
  minStage: number
  requires?: 'crew' | 'delivered' | 'oldBuilding' | 'multiUnfinished'
}

export const TALENTS: TalentDef[] = [
  { id: 'insurance', name: '节奏保险', rarity: '节奏', description: '每栋楼一次：一次 QTE 失误不清空连击，但不视为成功、不给奖励。', maxStack: 1, minStage: 0 },
  { id: 'closer', name: '压轴一击', rarity: '节奏', description: '每 3 次真实手动 QTE 成功，本次落地额外追加 1 次前缀施工；不产普通金币。', maxStack: 1, minStage: 0 },
  { id: 'rebound', name: '回弹装置', rarity: '节奏', description: '真实手动 QTE 成功后 25% 概率追加 1 次前缀施工；不产普通金币、不递归。', maxStack: 1, minStage: 0 },
  { id: 'milestone', name: '突破专列', rarity: '成长', description: '每栋首次达到 25%/50%/75%/100% 高度里程碑时发放金币。', maxStack: 1, minStage: 0 },
  { id: 'fine', name: '精装修', rarity: '成长', description: '手动飞行每次新增饱和层时，每层额外获得 3 金币；追加施工不触发。', maxStack: 1, minStage: 0 },
  { id: 'rebate', name: '预算返还', rarity: '运营', description: '购买技能后，按实际支付的 20% 建立返还池；之后有效手动施工逐步返还，总额不超过支付。', maxStack: 1, minStage: 0 },
  { id: 'early', name: '提前投产', rarity: '运营', description: '进度达到 60% 的未交付建筑也产生 25% 运营收益，但不提前给钥匙或天赋。', maxStack: 1, minStage: 0 },
  { id: 'foreman', name: '领班示范', rarity: '协同', description: '手动达到新的固定高度里程碑后，该楼施工队接下来 12 秒调度加速。', maxStack: 1, minStage: 0, requires: 'crew' },
  { id: 'succession', name: '默契接班', rarity: '协同', description: '手动完成一次不少于 3 个有效层的飞行后切走，原建筑施工队获得 15 秒加速。', maxStack: 1, minStage: 1, requires: 'crew' },
  { id: 'relay', name: '竣工接力', rarity: '协同', description: '每次交付后，下一次在其他未完工建筑的发射获得 1 次额外覆盖。', maxStack: 1, minStage: 1 },
  { id: 'redpacket', name: '开工红包', rarity: '成长', description: '每栋新楼前 3 次有效手动施工额外获得金币，防止开楼即弃。', maxStack: 1, minStage: 0 },
  { id: 'support', name: '老城支援', rarity: '协同', description: '有已交付建筑时，每累计 20 个有效手动施工层，获得一次支援金币。', maxStack: 1, minStage: 0, requires: 'delivered' },
  { id: 'return', name: '返乡工程', rarity: '协同', description: '解锁新阶段后，旧建筑前 5 次飞行金币 +50%、成长 +50%。', maxStack: 1, minStage: 1 },
  { id: 'fullload', name: '满载而归', rarity: '成长', description: '手动飞行中每个新覆盖的有效层，在落地时额外提供 0.5 金币（上限 60）。', maxStack: 1, minStage: 0 },
  { id: 'reserve', name: '封顶余力', rarity: '成长', description: '当力度已覆盖整栋楼时，手动飞行普通金币 +25%。', maxStack: 1, minStage: 1 },
  { id: 'finisher', name: '收尾专家', rarity: '成长', description: '高度已达楼顶但尚未饱和时，每趟额外追加 1 次前缀施工。', maxStack: 1, minStage: 1 },
  { id: 'joint', name: '联合采购', rarity: '运营', description: '同时存在至少两栋未完工建筑时，新 optional 建筑开工费用 -25%。', maxStack: 1, minStage: 1, requires: 'multiUnfinished' },
  { id: 'doublejoy', name: '双喜临门', rarity: '协同', description: '两栋不同建筑在 12 次有效施工内相继交付，第二栋获得一笔额外交付金币。', maxStack: 1, minStage: 1 },
]

export const talentById = (id: string) => TALENTS.find(t => t.id === id)

// 抽牌过滤：已拥有且满层、阶段未解锁、依赖不满足的牌不进入正常池。
export function eligibleTalents(
  owned: Record<string, number>,
  stage: number,
  ctx: { crew: boolean; delivered: boolean; oldBuilding: boolean; multiUnfinished: boolean },
): TalentDef[] {
  return TALENTS.filter(t => {
    if ((owned[t.id] ?? 0) >= t.maxStack) return false
    if (stage < t.minStage) return false
    if (t.requires === 'crew' && !ctx.crew) return false
    if (t.requires === 'delivered' && !ctx.delivered) return false
    if (t.requires === 'oldBuilding' && !ctx.oldBuilding) return false
    if (t.requires === 'multiUnfinished' && !ctx.multiUnfinished) return false
    return true
  })
}
