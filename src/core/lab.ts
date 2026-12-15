// 独立 Lab 预设：只写入 bup-explore:run:<profile>:lab，永久带实验标记。
// 预设通过真实游戏状态/命令构造，不向正常存档注入任何东西。
import { Game } from './game'
import { initialMeta, RELICS, type MetaState } from './relics'
import { simulate } from './simulate'

export interface LabPreset {
  id: string
  name: string
  description: string
  create: (profile: string) => Game
}

function base(profile: string): Game {
  const meta = initialMeta()
  meta.unlockedRelics = RELICS.map(r => r.id)
  meta.farthestStage = 4
  return new Game({ profile, meta, lab: true, seed: 42 })
}

function giveKeysToStage(g: Game, stage: number) {
  for (const s of g.profile.stages) {
    if (s.index > stage) break
    for (const req of s.requires) g.keys.add(req)
  }
  for (const b of g.buildings) {
    if (b.def.stage < stage && b.def.required) {
      b.topK = Array(b.def.k).fill(b.def.floors)
      b.restore({ ...b.snapshot(), delivered: true, started: true, topK: Array(b.def.k).fill(b.def.floors) })
      for (const key of b.def.keys) g.keys.add(key)
      g.stats.deliveries++
    }
    if (b.def.stage <= stage && b.def.startCost > 0) g.keys.add(`start_${b.def.key}`)
  }
  g.checkStages()
  g.currentStage = stage
  g.newStageNotice = -1
  const firstHere = g.buildings.find(b => b.def.stage === stage && b.started)
  if (firstHere) g.selected = firstHere.id
}

export const LAB_PRESETS: LabPreset[] = [
  {
    id: 'opening', name: '① 开场与第一队', description: '第一栋已交付、有足够金币；可招募队伍、买技能、体验第二栋。',
    create: p => {
      const g = base(p); g.coins = 500
      const b = g.current
      b.topK = Array(b.def.k).fill(b.def.floors)
      b.restore({ ...b.snapshot(), delivered: true, topK: b.topK })
      for (const key of b.def.keys) g.keys.add(key); g.stats.deliveries = 1; g.unlock('helmet')
      g.queueTalent(b); g.chooseTalent(g.offers[0].id, g.offers[0].options[0])
      return g
    },
  },
  {
    id: 'automation', name: '② 多队自动化', description: 'CBD 开放、三队可招募；观察自动 Top-K、调度、接管和交付。',
    create: p => {
      const g = base(p); giveKeysToStage(g, 1); g.coins = 4000
      g.currentStage = 1
      for (const b of g.buildings) if (b.def.stage === 1 && b.def.required) g.keys.add(`start_${b.def.key}`)
      return g
    },
  },
  {
    id: 'talents', name: '③ 天赋三选一', description: '竣工待选队列中放入多份 offer，验证排队、按键选择与重抽。',
    create: p => {
      const g = base(p); g.coins = 2000
      for (let i = 0; i < 3; i++) g.offers.push({ id: `delivery-0-${i + 1}`, options: ['closer', 'rebound', 'insurance'], saved: true })
      g.pendingTalents = g.offers.length
      return g
    },
  },
  {
    id: 'synergy', name: '④ 天赋组合与回补', description: '已拥有压轴+回弹+精装修+返乡；直接在旧楼与新阶段间切换。',
    create: p => {
      const g = base(p); giveKeysToStage(g, 2); g.coins = 6000
      g.talents = { closer: 1, rebound: 1, fine: 1, return: 1, milestone: 1, foreman: 1, fullload: 1 }
      return g
    },
  },
  {
    id: 'debt-b', name: '⑤ 债务 B · 托管临界', description: '有运营楼、托管金与债务；观察近期施工资格如何释放资金。',
    create: p => {
      const g = base(p); giveKeysToStage(g, 1); g.coins = 300; g.escrow = 500; g.debt = 800
      g.lastProgressAt = g.logicalTime
      return g
    },
  },
  {
    id: 'debt-a', name: '⑤b 债务 A · 旧方案对照', description: '同样的现金/债务与周期，对比自动最低还款和宽限逻辑。',
    create: p => {
      const g = base(p)
      g.profile = { ...g.profile, debt: { ...g.profile.debt, mode: 'A' } }
      g.coins = 600; g.debt = 800; g.debtStartDelay = 0
      return g
    },
  },
  {
    id: 'debt-none', name: '⑤c 无债务基线', description: '关闭债务与托管，作为纯建设/运营效率对照。',
    create: p => {
      const g = base(p)
      g.profile = { ...g.profile, debt: { ...g.profile.debt, mode: 'none' } }
      g.debt = 0; g.escrow = 0
      return g
    },
  },
  {
    id: 'everest', name: '⑥ 珠峰里程碑', description: '珠峰阶段已开放，高楼与里程碑补给可立即体验。',
    create: p => { const g = base(p); giveKeysToStage(g, 2); g.coins = 8000; return g },
  },
  {
    id: 'moon', name: '⑦ 月球低重力', description: '月球阶段开放，飞行时间 ×1.3，QTE 预读变化明显。',
    create: p => { const g = base(p); giveKeysToStage(g, 3); g.coins = 16000; return g },
  },
  {
    id: 'deep', name: '⑧ 深空终局前', description: '深空信标已完成 80% 覆盖；补完最后施工即可触发假结局。',
    create: p => {
      const g = base(p); giveKeysToStage(g, 4); g.coins = 30000; g.currentStage = 4
      const b = g.buildings.find(x => x.def.key === 'deep_beacon')!
      b.started = true
      b.topK = b.topK.map(() => Math.floor(b.def.floors * 0.8))
      g.select(b.id)
      return g
    },
  },
  {
    id: 'prestige', name: '⑨ 假结局后 · 装备遗物重开', description: '已看过假结局、收藏全部遗物、债务残留；可直接开启下一周目验证继承。',
    create: p => {
      const g = base(p); g.fakeEndingSeen = true; g.meta.fakeEndings = 1; g.meta.totalRuns = 1
      g.debt = 500; g.escrow = 200
      return g
    },
  },
  {
    id: 'true-ending', name: '⑩ 真结局前', description: '第二周目、深空已交付、债务即将清偿；手动还一笔钱触发真结局。',
    create: p => {
      const g = base(p); g.fakeEndingSeen = true; g.meta.totalRuns = 1; g.currentStage = 4
      const b = g.buildings.find(x => x.def.key === 'deep_beacon')!
      b.restore({ ...b.snapshot(), delivered: true, started: true, topK: Array(b.def.k).fill(b.def.floors) })
      for (const key of b.def.keys) g.keys.add(key); g.debt = 100; g.coins = 1000
      return g
    },
  },
  {
    id: 'sim-fast', name: '⑪ 模拟：真实策略快速通关', description: '用真实核心跑一个自动/手动混合策略到假结局，用于检查经济与解锁时间（非真人操作）。',
    create: p => {
      const result = simulate({ profile: p, maxSeconds: 2400, strategy: 'balanced' })
      const g = result.game
      g.lab = true
      g.labTag = 'sim-fast'
      g.meta.unlockedRelics = RELICS.map(r => r.id)
      return g
    },
  },
]

export function createPreset(id: string, profile = 'preview'): Game | null {
  const preset = LAB_PRESETS.find(x => x.id === id)
  if (!preset) return null
  const g = preset.create(profile)
  g.lab = true
  g.labTag = id
  return g
}

export function labMeta(): MetaState {
  const m = initialMeta()
  m.unlockedRelics = RELICS.map(r => r.id)
  return m
}
