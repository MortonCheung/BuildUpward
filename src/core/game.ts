// 探索版游戏内核。legacy 配置保持 V0.0.3 的数值与事件口径；
// preview/standard 在同一运动与 Top-K 内核上扩展：技能、队伍、交付、债务、天赋、周目。
import { rules as baseRules, residences, type BuildingSpec, type RuleSet } from './config'
import { countAt, insertTopK, progress } from './construction'
import { flight, sample, apexAt, descendAt, type FlightProfile, type MotionState } from './motion'
import {
  PROFILES, STAGES, getProfile, type BuildingDef, type ProfileDef,
} from './content'
import { eligibleTalents, talentById } from './talents'
import { RELIC_SLOTS, initialMeta, unlockRelic, type MetaState } from './relics'
import { Rng, seedFor } from './rng'

const epsilon = 1e-9
const normalize = (n: number) => Math.max(0, Math.min(1, n))
const finite = (n: unknown, fallback = 0) => (typeof n === 'number' && Number.isFinite(n) ? n : fallback)
const numFrom = (n: unknown, fallback = 0) => finite(n, fallback) as number

export type Income = 'floor' | 'landing' | 'combo' | 'delivery' | 'operation' | 'milestone' | 'talent' | 'relic' | 'debt' | 'start' | 'refund'
export type GameEvent = {
  kind: 'launch' | 'coin' | 'apex' | 'land' | 'combo' | 'upgrade' | 'delivery' | 'talent' | 'crew' | 'stage' | 'debt' | 'ending' | 'milestone' | 'relic'
  index: number
  floor: number
  amount: number
  source?: Income
  impact?: number
  text?: string
}

export interface Ledger {
  totalEarned: number
  totalSpent: number
  bySource: Record<string, number>
}

export interface TalentOffer {
  id: string
  options: string[]
  saved: boolean
}

export interface Crew {
  id: number
  name: string
  building: number | null
  pending: number | null
  boostUntil: number
}

export interface BankSettlement {
  time: number
  release: number
  repay: number
  retained: number
  reason: string
  debtAfter: number
}

export type EndingKind = 'fake' | 'true' | null

type LegacyBuildingView = BuildingSpec

export class Game {
  // ---- 基础状态（旧 UI/测试直接读取）----
  coins = 0
  levels: number[] = [1, 1, 1]
  landingShare: number = baseRules.landingShare
  readonly buildings: Building[]
  selected = 0
  view: 'L1' | 'L2' | 'L3' = 'L1'
  crew: number | null = null // 旧字段：仅表示 0 号楼是否被自动接管
  onEvent: (e: GameEvent) => void = () => {}
  autosave: () => void = () => {}
  onDelivery?: (spec: LegacyBuildingView) => void

  // ---- 探索状态 ----
  profile: ProfileDef
  readonly cfg: RuleSet
  meta: MetaState
  runId: string
  runSeed: number
  logicalTime = 0
  paused = false
  keys = new Set<string>()
  talents: Record<string, number> = {}
  activeRelics: string[] = []
  relicUses: Record<string, number> = {}
  relicFlags: Record<string, number> = {}
  skillPurchases = 0
  freeSkillUsed = false
  discountUses = 0
  crewRoster: Crew[] = []
  crewRecruited = 0
  autoGrowthMode: 'A' | 'B' = 'A'
  debt = 0
  escrow = 0
  bankTimer = 0
  bankHistory: BankSettlement[] = []
  lastProgressAt = 0
  debtStartDelay = 150 // 首个周期只计息不催收，给新手留出施工与理解时间
  debtGrace = 0
  offers: TalentOffer[] = []
  pendingTalents = 0
  ledger: Ledger = { totalEarned: 0, totalSpent: 0, bySource: {} }
  stats = { flights: 0, manualFlights: 0, autoFlights: 0, qteSuccess: 0, qteMiss: 0, extraFloors: 0, deliveries: 0, stages: 0 }
  ending: EndingKind = null
  fakeEndingSeen = false
  trueEndingSeen = false
  continueAfterEnding = false
  currentStage = 0
  stageUnlocked = [true, false, false, false, false]
  newStageNotice = -1
  rng: Rng
  rebatePool = 0
  supportProgress = 0
  relayReady = false
  lastDeliverySerial = -100
  lastDeliveryAt = -100
  lastDeliveryBuilding = -1
  deliverySerial = 0
  insuranceAvailable: Record<number, number> = {}
  relicInsuranceAvailable: Record<number, number> = {}
  milestones: Record<number, number[]> = {}
  returnFlights: Record<number, number> = {}
  redpacketFlights: Record<number, number> = {}
  successions: Record<number, number> = {}
  runStartedAt = 0
  lab = false
  labTag = ''

  constructor(opts?: {
    profile?: string
    random?: (index: number) => number
    stressFloors?: number
    seed?: number
    meta?: MetaState
    activeRelics?: string[]
    autoGrowthMode?: 'A' | 'B'
    lab?: boolean
  } | ((index: number) => number), legacyStress?: number) {
    if (typeof opts === 'function') opts = { random: opts, stressFloors: legacyStress, profile: 'legacy' }
    opts = opts ?? {}
    if (!opts.profile) opts.profile = 'legacy'
    this.profile = getProfile(opts.profile)
    this.cfg = { ...(baseRules as unknown as RuleSet), ...this.profile.ruleOverrides }
    this.runSeed = opts.seed ?? 1
    this.rng = new Rng(this.runSeed)
    this.meta = opts.meta ?? initialMeta()
    this.activeRelics = (opts.activeRelics ?? []).filter(id => this.meta.unlockedRelics.includes(id)).slice(0, RELIC_SLOTS)
    if (opts.autoGrowthMode) this.autoGrowthMode = opts.autoGrowthMode
    this.lab = !!opts.lab
    this.runId = `run-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`
    this.coins = this.profile.initialCoins
    this.debt = this.profile.debt.mode === 'none' ? 0 : this.profile.debt.principal
    this.stageUnlocked = STAGES.map((_, i) => i === 0)
    this.levels = this.profile.skills.map(() => 1)
    const randomFor = (b: BuildingDef) => {
      if (opts.random) return () => opts.random!(b.id)
      const r = new Rng(seedFor(this.runSeed, b.key.length * 131 + b.id))
      return () => r.next()
    }
    let defs = this.profile.buildings
    if (opts.stressFloors && Number.isSafeInteger(opts.stressFloors) && opts.stressFloors > 0) {
      const n = opts.stressFloors
      defs = [{
        ...defs[0], floors: n, initial: [0, Math.floor(n / 3), Math.floor(2 * n / 3), n],
        initialPower: n, k: 4,
      }]
    }
    this.buildings = defs.map(def => new Building(def, this, randomFor(def)))
    for (const b of this.buildings) this.milestones[b.id] = []
    this.crewRoster = []
    this.emitSilentStart()
  }

  private emitSilentStart() {
    if (this.profile.initialCoins > 0) this.credit('start', this.profile.initialCoins)
  }

  get legacy() { return this.profile.id === 'legacy' }
  get current() { return this.buildings[this.selected] }
  get stage() { return STAGES[this.currentStage] ?? STAGES[0] }
  get debtMode() { return this.profile.debt.mode }
  get nextStage() { return STAGES[this.currentStage + 1] ?? null }
  get canPrestige() { return this.fakeEndingSeen }

  buildingByKey(key: string) { return this.buildings.find(b => b.def.key === key) }
  buildingByLegacyId(id: number) { return this.buildings[id] }
  isUnlocked(def: BuildingDef) {
    if (this.legacy) return def.id === 0 || this.buildings[0].height >= baseRules.secondUnlockHeight
    return this.stageUnlocked[def.stage]
  }
  isStarted(def: BuildingDef) { return def.startCost === 0 || this.keys.has(`start_${def.key}`) }

  startBuilding(id: number) {
    const b = this.buildings[id]
    if (!b || !this.stageUnlocked[b.def.stage] || this.isStarted(b.def)) return false
    let cost = b.def.startCost
    if (this.talents.joint && this.buildings.filter(x => x.started && !x.delivered).length >= 2) cost = Math.ceil(cost * 0.75)
    if (!this.spend(cost, 'start')) return false
    this.keys.add(`start_${b.def.key}`)
    b.started = true
    this.emit({ kind: 'stage', index: id, floor: 0, amount: cost, text: `${b.def.name} 已开工` })
    this.autosave()
    return true
  }

  select(index: number) {
    const b = this.buildings[index]
    if (!b || !this.isUnlocked(b.def) || !b.started) return false
    // 默契接班：手动完成一次 ≥3 有效层的飞行后切走，原楼施工队短时加速。
    const old = this.current
    if (old && old.id !== index && this.talents.succession && old.flightManual && old.lastFlightEffective >= 3) {
      const crew = this.crewFor(old.id)
      if (crew) old.boostUntil = this.logicalTime + 15
    }
    this.cancel()
    this.selected = index
    this.view = 'L1'
    return true
  }
  overview() { this.cancel(); this.view = 'L2' }
  map() { this.cancel(); this.view = 'L3' }

  // ---- 技能 ----
  skillIndex(id: string) { return this.profile.skills.findIndex(s => s.id === id) }
  level(id: string) { const i = this.skillIndex(id); return i < 0 ? 1 : this.levels[i] ?? 1 }
  skillCost(index: number) {
    const s = this.profile.skills[index]
    if (!s) return Infinity
    return Math.ceil(s.baseCost * s.costFactor ** (this.levels[index] - 1))
  }
  cost(i: number) {
    if (this.legacy) return Math.ceil(baseRules.baseCosts[i] * baseRules.costFactor ** (this.levels[i] - 1))
    return this.skillCost(i)
  }
  skillCap(index: number) {
    const s = this.profile.skills[index]
    if (!s) return 1
    if (this.legacy) {
      return this.buildings.some(b => b.delivered && b.def.branches.includes(index)) ? baseRules.branchCap : baseRules.initialCap
    }
    if (this.currentStage < s.unlockStage) return 0
    if (s.requiresDelivered && this.deliveredCount() < s.requiresDelivered) return 0
    return s.cap
  }
  cap(i: number) { return this.skillCap(i) }
  skillLockedReason(index: number) {
    const s = this.profile.skills[index]
    if (!s) return '未知技能'
    if (this.legacy) return this.levels[index] >= this.cap(index) ? '已满级' : ''
    if (this.currentStage < s.unlockStage) return `需要抵达${STAGES[s.unlockStage].name}`
    if (s.requiresDelivered && this.deliveredCount() < s.requiresDelivered) return `需先交付 ${s.requiresDelivered} 栋建筑（当前 ${this.deliveredCount()}）`
    if (this.levels[index] >= s.cap) return '已满级'
    return ''
  }

  buy(i: number) {
    const s = this.profile.skills[i]
    if (!s || this.levels[i] >= this.cap(i) || this.cap(i) === 0) return false
    let price = this.cost(i)
    let free = false
    if (!this.legacy && this.activeRelics.includes('toolpass') && !this.freeSkillUsed && s.baseCost <= 40) {
      free = true; price = 0
    } else if (!this.legacy && this.activeRelics.includes('blueprint') && this.discountUses < 3) {
      price = Math.ceil(price * 0.8)
    }
    if (!free && price > this.coins) return false
    const paid = this.spend(price, 'upgrade')
    if (!paid && price > 0) return false
    if (free) this.freeSkillUsed = true
    else if (this.activeRelics.includes('blueprint') && this.discountUses < 3) this.discountUses++
    this.levels[i]++
    this.skillPurchases++
    if (this.talents.rebate) this.rebatePool += Math.floor(price * 0.2)
    this.emit({ kind: 'upgrade', index: this.selected, floor: 0, amount: i, text: `${s.name} Lv.${this.levels[i]}` })
    this.autosave()
    return true
  }

  // ---- 金币账本 ----
  spend(amount: number, source: string) {
    if (!(amount > 0)) return amount === 0
    if (!Number.isSafeInteger(amount) || amount > this.coins) return false
    this.coins -= amount
    this.ledger.totalSpent += amount
    this.ledger.bySource[source] = (this.ledger.bySource[source] ?? 0) + amount
    return true
  }
  credit(source: Income, amount: number, index = this.selected, floor = 0, text?: string) {
    if (!(amount > 0) || !Number.isFinite(amount)) return 0
    const value = Math.floor(amount)
    if (value <= 0) return 0
    this.coins += value
    this.ledger.totalEarned += value
    this.ledger.bySource[source] = (this.ledger.bySource[source] ?? 0) + value
    return value
  }
  emit(e: GameEvent) { this.onEvent(e) }

  // ---- 输入转发 ----
  begin() { return this.current.begin() }
  drag(ratio: number) { this.current.drag(ratio) }
  cancel() { this.current.cancel() }
  release() { return this.current.release() }
  tap() { return this.current.tap() }

  // ---- 队伍 ----
  crewCap() {
    const p = this.profile.crew.maxByStage
    return p[Math.min(this.currentStage, p.length - 1)]
  }
  recruitCrew() {
    if (this.crewRoster.length >= this.crewCap() || this.deliveredCount() < 1) return false
    let cost = Math.ceil(this.profile.crew.firstCost * this.profile.crew.costFactor ** this.crewRecruited)
    if (this.crewRecruited === 0 && this.activeRelics.includes('whistle')) cost = Math.ceil(cost * 0.6)
    if (!this.spend(cost, 'crew')) return false
    this.crewRecruited++
    const id = this.crewRoster.length
    this.crewRoster.push({ id, name: `施工队 ${'一二三四五六'[id] ?? id + 1}`, building: null, pending: null, boostUntil: 0 })
    if (this.activeRelics.includes('whistle')) this.unlock('whistle')
    this.emit({ kind: 'crew', index: this.selected, floor: 0, amount: cost, text: '新施工队已招募，可分配到任意已开工建筑' })
    this.autosave()
    return true
  }
  assignCrew(crewId: number, buildingId: number | null) {
    const c = this.crewRoster.find(x => x.id === crewId)
    const b = buildingId === null ? null : this.buildings[buildingId]
    if (!c || (buildingId !== null && (!b || !b.started || b.delivered))) return false
    const occupant = b ? this.crewRoster.find(x => x.building === buildingId && x.id !== crewId) : null
    if (occupant) return false
    if (c.building !== null && c.building !== buildingId) {
      const old = this.buildings[c.building]
      if (old && (old.phase === 'up' || old.phase === 'down')) c.pending = buildingId
      else c.building = buildingId
    } else c.building = buildingId
    if (buildingId !== null) b!.autoEnabled = true
    for (const other of this.buildings) other.autoEnabled = this.crewRoster.some(x => x.building === other.id)
    this.crew = this.crewRoster.some(x => x.building === 0) ? 0 : null
    this.emit({ kind: 'crew', index: buildingId ?? this.selected, floor: 0, amount: 0, text: c.pending !== null ? '当前趟结束后转移' : '施工队已调度' })
    this.autosave()
    return true
  }
  crewFor(buildingId: number) { return this.crewRoster.find(c => c.building === buildingId) ?? null }
  takeOver(buildingId: number) {
    const b = this.buildings[buildingId]
    const c = this.crewFor(buildingId)
    if (!b || !c) return false
    b.manualHold = true
    return true
  }
  resumeAuto(buildingId: number) {
    const b = this.buildings[buildingId]
    if (!b) return false
    b.manualHold = false
    return true
  }
  releasePending(c: Crew) {
    if (c.pending === null) return
    c.building = c.pending
    c.pending = null
    for (const b of this.buildings) b.autoEnabled = this.crewRoster.some(x => x.building === b.id)
    this.crew = this.crewRoster.some(x => x.building === 0) ? 0 : null
  }

  // ---- 钥匙 / 阶段 / 里程碑 ----
  addKey(key: string, building: Building) {
    if (this.keys.has(key)) return false
    this.keys.add(key)
    this.emit({ kind: 'milestone', index: building.id, floor: building.def.floors, amount: 0, text: `获得钥匙：${keyName(key)}` })
    this.checkStages()
    return true
  }
  checkStages() {
    for (const stage of STAGES) {
      if (this.stageUnlocked[stage.index]) continue
      if (stage.requires.every(k => this.keys.has(k))) {
        this.stageUnlocked[stage.index] = true
        for (const b of this.buildings) if (b.def.stage === stage.index && b.def.startCost === 0) b.started = true
        this.newStageNotice = stage.index
        this.meta.farthestStage = Math.max(this.meta.farthestStage, stage.index)
        if (stage.index >= 2) this.unlock(stage.index >= 3 ? 'ticket' : 'spring')
        this.emit({ kind: 'stage', index: this.selected, floor: 0, amount: 0, text: `新阶段开放：${stage.name}` })
      }
    }
  }
  enterStage(index: number) {
    if (!this.stageUnlocked[index]) return false
    this.currentStage = index
    this.newStageNotice = -1
    const first = this.buildings.find(b => b.def.stage === index && b.started)
    if (first) this.select(first.id)
    else {
      const available = this.buildings.find(b => b.def.stage === index && this.isUnlocked(b.def))
      if (available) {
        this.selected = available.id
        this.view = 'L2'
      }
    }
    this.emit({ kind: 'stage', index: this.selected, floor: 0, amount: 0, text: `已进入${STAGES[index].name}` })
    return true
  }
  deliveredCount(stage = -1) {
    return this.buildings.filter(b => b.delivered && (stage < 0 || b.def.stage === stage)).length
  }

  // ---- 天赋 ----
  talentLevel(id: string) { return this.talents[id] ?? 0 }
  offerFor(b: Building) {
    if (this.legacy) return null
    const pool = eligibleTalents(this.talents, this.currentStage, {
      crew: this.crewRoster.length > 0,
      delivered: this.deliveredCount() > 0,
      oldBuilding: this.buildings.some(x => x.def.stage < this.currentStage && !x.delivered),
      multiUnfinished: this.buildings.filter(x => x.started && !x.delivered).length >= 2,
    })
    // 每栋竣工使用独立稳定种子，读档后由 offers 保存结果。
    const rng = new Rng(seedFor(this.runSeed, b.id, this.deliverySerial + 991))
    const options: string[] = []
    const copy = [...pool]
    while (options.length < 3 && copy.length) {
      const i = Math.floor(rng.next() * copy.length)
      options.push(copy.splice(i, 1)[0].id)
    }
    return options
  }
  queueTalent(b: Building) {
    if (this.legacy) return
    const existing = this.offers.find(o => o.id === `delivery-${b.id}-${this.deliverySerial}`)
    if (existing) { this.pendingTalents = this.offers.length; return }
    const options = this.offerFor(b) ?? []
    this.offers.push({ id: `delivery-${b.id}-${this.deliverySerial}`, options, saved: true })
    this.pendingTalents = this.offers.length
  }
  chooseTalent(offerId: string, talentId: string) {
    const offer = this.offers.find(o => o.id === offerId)
    if (!offer || !offer.options.includes(talentId)) return false
    const def = talentById(talentId)
    if (!def || (this.talents[talentId] ?? 0) >= def.maxStack) return false
    this.talents[talentId] = (this.talents[talentId] ?? 0) + 1
    this.offers = this.offers.filter(o => o.id !== offerId)
    this.sanitizeOffers()
    this.pendingTalents = this.offers.length
    this.emit({ kind: 'talent', index: this.selected, floor: 0, amount: 0, text: `获得天赋：${def.name}` })
    this.afterTalentChosen(talentId)
    this.autosave()
    return true
  }
  // 同时竣工可能生成重复候选；已选满的牌从后续 offer 移除，整份失效则自动跳过，绝不留死弹窗。
  sanitizeOffers() {
    for (const offer of this.offers) {
      offer.options = offer.options.filter(id => {
        const def = talentById(id)
        return def && (this.talents[id] ?? 0) < def.maxStack
      })
    }
    this.offers = this.offers.filter(o => o.options.length > 0)
    this.pendingTalents = this.offers.length
  }
  rerollTalent(offerId: string) {
    if (!this.activeRelics.includes('stamp') || (this.relicUses.stamp ?? 0) >= 1) return false
    const offer = this.offers.find(o => o.id === offerId)
    if (!offer) return false
    const b = this.buildings.find(x => offer.id.startsWith(`delivery-${x.id}-`))
    if (!b) return false
    const pool = eligibleTalents(this.talents, this.currentStage, {
      crew: this.crewRoster.length > 0, delivered: this.deliveredCount() > 0,
      oldBuilding: false, multiUnfinished: false,
    }).filter(t => !offer.options.includes(t.id))
    if (!pool.length) return false
    const rng = new Rng(seedFor(this.runSeed, b.id, this.deliverySerial + 1777 + (this.relicUses.stamp ?? 0)))
    const next: string[] = []
    const copy = [...pool]
    while (next.length < 3 && copy.length) next.push(copy.splice(Math.floor(rng.next() * copy.length), 1)[0].id)
    offer.options = next
    this.relicUses.stamp = 1
    return true
  }
  private afterTalentChosen(id: string) {
    if (id === 'relay') this.relayReady = true
  }

  // ---- 遗物 ----
  unlock(id: string) {
    if (unlockRelic(this.meta, id)) {
      this.emit({ kind: 'relic', index: this.selected, floor: 0, amount: 0, text: `永久收藏新遗物：${relicName(id)}` })
    }
  }

  // ---- 债务 / 托管 ----
  private settleBank() {
    // 保留给旧存档引用；实际周期结算见 bankCycle。
    this.bankTimer = Math.min(this.bankTimer, this.profile.debt.cycleSeconds)
  }
  private bankCycle() {
    const p = this.profile.debt
    if (p.mode === 'none') return
    this.debt = Math.min(this.debt + Math.ceil(this.debt * p.interest), this.debt + 1)
    const recent = this.stats.flights > 0 && this.logicalTime - this.lastProgressAt <= p.progressGrace
    let release = 0, repay = 0, reason = ''
    if (p.mode === 'B') {
      const available = Math.floor(this.escrow)
      if (recent) {
        release = Math.min(this.coins >= 0 ? Math.floor(available * p.releaseShare) : 0, available)
        const afterRelease = available - release
        repay = Math.min(this.debt, Math.floor(afterRelease * p.repayShare))
        reason = this.stats.flights > 0 && recent ? '近期有有效施工：释放运营金并偿还部分债务' : '无近期有效施工：托管金保留'
        if (!recent) { release = 0; repay = 0 }
      } else reason = '无近期有效施工：托管金冻结，不自动清偿'
      release = Math.min(release, this.escrow)
      repay = Math.min(repay, this.escrow - release, this.debt)
      this.escrow -= release + repay
      this.coins += release
      this.debt = Math.max(0, this.debt - repay)
      if (this.debt === 0 && this.escrow > 0) { release += this.escrow; this.coins += this.escrow; this.escrow = 0; reason += '；债务已清偿，剩余托管金全部释放' }
    } else {
      const due = Math.min(this.debt, Math.max(0, Math.ceil(this.debt * 0.08)))
      repay = Math.min(this.debt, Math.floor(this.coins * 0.2), due)
      this.coins -= repay
      this.debt -= repay
      reason = repay > 0 ? '旧方案：到期从现金中自动偿还最低还款' : '旧方案：现金不足，进入宽限（不做现实时间惩罚）'
    }
    const row = { time: this.logicalTime, release, repay, retained: this.escrow, reason, debtAfter: this.debt }
    this.bankHistory.unshift(row)
    this.bankHistory = this.bankHistory.slice(0, 20)
    this.emit({ kind: 'debt', index: this.selected, floor: 0, amount: repay, text: `银行结算：释放 ${release}，还款 ${repay}，剩余债务 ${this.debt}` })
  }
  manualRepay(amount: number) {
    const value = Math.max(0, Math.floor(amount))
    const pay = Math.min(value, this.coins, this.debt)
    if (pay <= 0) return false
    this.coins -= pay
    this.debt -= pay
    this.ledger.totalSpent += pay
    this.ledger.bySource.debt = (this.ledger.bySource.debt ?? 0) + pay
    this.emit({ kind: 'debt', index: this.selected, floor: 0, amount: pay, text: `手动还款 ${pay}` })
    this.checkTrueEnding()
    this.autosave()
    return true
  }
  clearDebtForEnding() { return this.debt <= 0 }
  deepDelivered() { return !!this.buildings.find(b => b.def.key === 'deep_beacon')?.delivered }
  checkTrueEnding() {
    if (!this.legacy && this.meta.totalRuns > 0 && this.fakeEndingSeen && !this.trueEndingSeen && this.deepDelivered() && this.clearDebtForEnding()) {
      this.reachTrueEnding()
      return true
    }
    return false
  }

  // ---- 结局 / 周目 ----
  reachEnding() {
    if (this.ending === 'fake' || this.ending === 'true') return
    this.fakeEndingSeen = true
    this.meta.fakeEndings++
    this.meta.farthestStage = 4
    this.unlock('stamp')
    this.unlock('log')
    this.ending = 'fake'
    this.emit({ kind: 'ending', index: this.selected, floor: 0, amount: 0, text: '阶段结局：深空信标已点亮' })
  }
  reachTrueEnding() {
    if (this.ending === 'true') return
    this.trueEndingSeen = true
    this.meta.trueEndings++
    this.ending = 'true'
    this.emit({ kind: 'ending', index: this.selected, floor: 0, amount: 0, text: '真结局：债务清偿，深空航线贯通' })
  }
  continueFree() { this.continueAfterEnding = true; this.ending = null }

  prestige(): Game {
    // 先结算并迁移托管/债务；旧档由 Save 负责备份。
    this.meta.debtResidual = this.debt
    this.meta.escrowResidual = this.escrow
    this.meta.totalRuns++
    const next = new Game({
      profile: this.profile.id, seed: this.runSeed + 1, meta: this.meta,
      activeRelics: this.activeRelics, autoGrowthMode: this.autoGrowthMode,
    })
    next.debt = this.meta.debtResidual
    next.escrow = this.meta.escrowResidual
    next.fakeEndingSeen = true
    next.trueEndingSeen = this.trueEndingSeen
    next.stageUnlocked = [true, false, false, false, false]
    return next
  }

  // 从 snapshot 原地恢复（不重发钥匙/成就/奖励）。调用方保证 profile 匹配。
  restore(data: Record<string, any>) {
    const num = (k: string, d = 0) => finite(data[k], d) as number
    this.coins = Math.max(0, num('coins'))
    this.logicalTime = num('logicalTime')
    this.runId = String(data.runId ?? this.runId)
    this.runSeed = num('runSeed', this.runSeed)
    this.selected = Math.min(this.buildings.length - 1, Math.max(0, num('selected')))
    this.view = ['L1', 'L2', 'L3'].includes(data.view) ? data.view : 'L1'
    if (Array.isArray(data.levels)) this.levels = this.profile.skills.map((_, i) => Math.max(1, numFrom(data.levels[i], 1)))
    if (Array.isArray(data.keys)) this.keys = new Set(data.keys.map(String))
    if (data.talents && typeof data.talents === 'object') this.talents = { ...data.talents }
    if (Array.isArray(data.activeRelics)) this.activeRelics = data.activeRelics.filter((id: string) => this.meta.unlockedRelics.includes(id)).slice(0, RELIC_SLOTS)
    this.relicUses = data.relicUses ?? {}
    this.relicFlags = data.relicFlags ?? {}
    this.skillPurchases = num('skillPurchases'); this.freeSkillUsed = !!data.freeSkillUsed
    this.discountUses = num('discountUses'); this.crewRecruited = num('crewRecruited')
    this.crewRoster = Array.isArray(data.crewRoster) ? data.crewRoster.map((c: any) => ({
      id: Number(c.id), name: String(c.name ?? `施工队 ${c.id + 1}`),
      building: c.building === null || c.building === undefined ? null : Number(c.building),
      pending: c.pending === null || c.pending === undefined ? null : Number(c.pending),
      boostUntil: numFrom(c.boostUntil),
    })) : []
    this.autoGrowthMode = data.autoGrowthMode === 'B' ? 'B' : 'A'
    this.crew = this.crewRoster.some(c => c.building === 0) ? 0 : null
    this.debt = Math.max(0, num('debt')); this.escrow = Math.max(0, num('escrow'))
    this.bankTimer = num('bankTimer'); this.bankHistory = Array.isArray(data.bankHistory) ? data.bankHistory : []
    this.debtStartDelay = num('debtStartDelay', 150)
    this.lastProgressAt = num('lastProgressAt')
    this.offers = Array.isArray(data.offers) ? data.offers.filter((o: any) => o && Array.isArray(o.options)) : []
    this.pendingTalents = this.offers.length
    this.ledger = data.ledger ?? this.ledger
    this.stats = { ...this.stats, ...(data.stats ?? {}) }
    this.ending = data.ending === 'true' ? 'true' : data.ending === 'fake' ? 'fake' : null
    this.fakeEndingSeen = !!data.fakeEndingSeen; this.trueEndingSeen = !!data.trueEndingSeen
    this.currentStage = Math.min(4, Math.max(0, num('currentStage')))
    this.stageUnlocked = STAGES.map((_, i) => Array.isArray(data.stageUnlocked) ? !!data.stageUnlocked[i] : i === 0)
    for (const s of STAGES) if (s.requires.every(k => this.keys.has(k))) this.stageUnlocked[s.index] = true
    this.newStageNotice = num('newStageNotice', -1)
    this.rng.state = num('rngState', this.runSeed)
    this.rebatePool = num('rebatePool'); this.supportProgress = num('supportProgress')
    this.relayReady = !!data.relayReady; this.deliverySerial = num('deliverySerial')
    this.insuranceAvailable = data.insuranceAvailable ?? {}
    this.relicInsuranceAvailable = data.relicInsuranceAvailable ?? {}
    this.milestones = data.milestones ?? {}
    this.returnFlights = data.returnFlights ?? {}; this.redpacketFlights = data.redpacketFlights ?? {}
    this.continueAfterEnding = !!data.continueAfterEnding
    if (data.lab) this.lab = true
    this.labTag = String(data.labTag ?? '')
    if (Array.isArray(data.buildings)) {
      for (const bs of data.buildings) {
        const b = this.buildings.find(x => x.id === Number(bs.id))
        if (b) b.restore(bs)
      }
    }
    for (const b of this.buildings) b.awaitingTalent = this.offers.some(o => o.id.startsWith(`delivery-${b.id}-`))
    this.sanitizeOffers()
    return this
  }

  // ---- 时间推进 ----
  tick(dt: number) {
    if (!(dt > 0) || !Number.isFinite(dt) || this.paused) return
    // 飞行事件在 Building 内部按触底点切分；银行按完整周期补结算，大 dt 不丢事件。
    this.logicalTime += dt
    this.meta.stats.playSeconds += dt
    for (const b of this.buildings) b.tick(dt)
    if (!this.legacy && this.profile.debt.mode !== 'none') {
      this.bankTimer += dt
      const cycle = this.profile.debt.cycleSeconds
      let guard = 0
      while (this.bankTimer >= cycle && guard++ < 1000) {
        this.bankTimer -= cycle
        if (this.logicalTime >= this.debtStartDelay) this.bankCycle()
      }
    }
  }

  // 供模拟/测试直接下达自动命令：推进到下一个逻辑事件。
  command(cmd: { type: 'buy'; index: number } | { type: 'select'; index: number } | { type: 'crew'; id: number; building: number | null } | { type: 'talent'; offer: string; id: string } | { type: 'repay'; amount: number } | { type: 'start'; index: number }) {
    switch (cmd.type) {
      case 'buy': return this.buy(cmd.index)
      case 'select': return this.select(cmd.index)
      case 'crew': return this.assignCrew(cmd.id, cmd.building)
      case 'talent': return this.chooseTalent(cmd.offer, cmd.id)
      case 'repay': return this.manualRepay(cmd.amount)
      case 'start': return this.startBuilding(cmd.index)
    }
  }

  serialize() { return { version: 2, lab: this.lab, labTag: this.labTag, ...this.snapshot() } }
  snapshot() {
    return {
      profileId: this.profile.id, runId: this.runId, runSeed: this.runSeed, logicalTime: this.logicalTime,
      coins: this.coins, levels: this.levels, selected: this.selected, view: this.view,
      keys: [...this.keys], talents: this.talents, activeRelics: this.activeRelics, relicUses: this.relicUses,
      relicFlags: this.relicFlags, skillPurchases: this.skillPurchases, freeSkillUsed: this.freeSkillUsed,
      discountUses: this.discountUses, crewRoster: this.crewRoster, crewRecruited: this.crewRecruited,
      autoGrowthMode: this.autoGrowthMode, debt: this.debt, escrow: this.escrow, bankTimer: this.bankTimer, debtStartDelay: this.debtStartDelay,
      bankHistory: this.bankHistory, lastProgressAt: this.lastProgressAt, offers: this.offers,
      pendingTalents: this.pendingTalents, ledger: this.ledger, stats: this.stats, ending: this.ending,
      fakeEndingSeen: this.fakeEndingSeen, trueEndingSeen: this.trueEndingSeen, currentStage: this.currentStage,
      stageUnlocked: this.stageUnlocked, newStageNotice: this.newStageNotice, rngState: this.rng.state,
      rebatePool: this.rebatePool, supportProgress: this.supportProgress, relayReady: this.relayReady,
      deliverySerial: this.deliverySerial, insuranceAvailable: this.insuranceAvailable,
      relicInsuranceAvailable: this.relicInsuranceAvailable, milestones: this.milestones,
      returnFlights: this.returnFlights, redpacketFlights: this.redpacketFlights, successions: this.successions,
      continueAfterEnding: this.continueAfterEnding,
      buildings: this.buildings.map(b => b.snapshot()),
    }
  }
}

function keyName(key: string) {
  const found = PROFILES.preview.buildings.find(b => b.keys.includes(key))
  return found ? `${found.short}竣工印章` : key
}
function relicName(id: string) {
  // 避免循环导入：从 RELICS 懒查。
  const names: Record<string, string> = {
    helmet: '旧安全帽', watch: '校准怀表', blueprint: '折痕图纸', whistle: '领班哨子', stamp: '验收印章',
    spring: '备用弹簧', gloves: '防滑手套', compass: '测绘罗盘', ticket: '回乡车票', toolpass: '工具借用证',
    checklist: '验收清单', log: '旧施工日志',
  }
  return names[id] ?? id
}

export class Building {
  phase: 'idle' | 'drag' | 'up' | 'down' | 'land' | 'rebound' = 'idle'
  y = 0
  charge = 0
  earnedCoins = 0
  combo = 0
  topK: number[]
  landingAge = Infinity
  flightAge = 0
  releaseCharge = 0
  flightTarget = 0
  delivering = false
  delivered = false
  autoFlight = false
  autoEnabled = false
  manualHold = false
  started: boolean
  awaitingTalent = false
  operationStarted = false
  operationAge = 0
  autoCooldown = 0
  boostUntil = 0
  extraThisFlight = 0
  private pendingExtra = 0
  lastFlightEffective = 0

  private growth = 0
  private profile: FlightProfile = flight(1, 1)
  private gain = 0
  private multiplier = 1
  private baseline: number[] = []
  private reached = 0
  private cursor = 0
  private gross = 0
  private share = 0
  private pendingTap = false
  private reboundAge = 0
  private autoPending = false
  private autoQte = false
  private qteSuccesses = 0
  flightManual = true
  private flightEffective = 0
  private milestonePaid = new Set<number>()
  private lastLaunchAt = 0

  constructor(
    readonly def: BuildingDef,
    private readonly game: Game,
    private readonly random: () => number,
  ) {
    this.topK = [...def.initial]
    this.baseline = this.topK
    this.started = (def.startCost === 0 && game.stageUnlocked[def.stage]) || game.keys.has(`start_${def.key}`)
    for (const m of game.milestones[def.id] ?? []) this.milestonePaid.add(m)
    this.insuranceAvailable = 1
    this.relicInsuranceAvailable = game.activeRelics.includes('gloves') ? 1 : 0
  }

  private insuranceAvailable = 1
  private relicInsuranceAvailable = 0

  get id() { return this.def.id }
  get spec(): LegacyBuildingView {
    return {
      id: this.def.id, name: this.def.name, floors: this.def.floors,
      initialTopK: this.def.initial, initialPower: this.def.initialPower,
      branches: this.def.branches, deliveryReward: this.def.deliveryReward,
    }
  }
  get unlocked() { return this.game.isUnlocked(this.def) && this.started }
  get auto() { return !!this.game.crewFor(this.def.id) && !this.manualHold }
  get height() { return this.topK[this.topK.length - 1] }
  get progress() { return progress(this.topK, this.def.floors) }
  get saturated() { return this.topK[0] >= this.def.floors }
  get timeToLand() { return Math.max(0, this.profile.total - this.flightAge) }
  get techTier() { return Math.min(3, this.def.stage) }
  get stageIndex() { return this.def.stage }
  get operationRate() {
    const g = this.game
    const skill = 1 + g.profile.operationPerSkillLevel * (g.level('operation') - 1)
    // 提前投产：进度≥60% 时按 25% 运营；交付后全额。
    const maturity = this.delivered ? 1 : (g.talents.early && this.progress >= 0.6 ? 0.25 : 0)
    const stageBonus = 1 + (g.currentStage > this.def.stage ? 0.08 * (g.currentStage - this.def.stage) : 0)
    const hub = g.buildings.some(b => b.def.key === 'cbd_hub' && b.delivered) ? 1.15 : 1
    return this.def.operationReward * skill * stageBonus * maturity * hub
  }
  private get power() {
    const g = this.game
    let p = this.def.initialPower + this.growth + (g.profile.powerPerLevel) * (g.level('power') - 1)
    if (!g.legacy) {
      // 技术适配：高阶技术对低阶建筑回溯加成；A 为逐层乘算并封顶。
      const tier = Math.min(3, g.currentStage)
      const diff = Math.max(0, tier - this.techTier)
      if (diff > 0) {
        const mult = g.profile.tech.mode === 'A'
          ? Math.min(g.profile.tech.cap, (1 + g.profile.tech.perTier) ** diff)
          : 1 + g.profile.tech.perTier * diff
        p *= mult
      }
      if (g.activeRelics.includes('spring') && (g.relicFlags[`spring_${this.id}`] ?? 0) === 0) p *= 1.12 // 发射时再实际加高度
      // 返乡工程的增益在 launch 中按剩余次数结算，避免只读 getter 消耗状态。
    }
    return p
  }
  get maxHeight() { return Math.min(this.def.floors, this.power) }
  count(floor: number) { return countAt(this.topK, floor) }
  get canAutoLaunch() {
    return this.started && !this.delivered && this.auto && !this.manualHold && this.phase === 'idle' && this.autoCooldown <= 0
  }
  get autoTarget() {
    const g = this.game
    const level = g.level('autoGrowth')
    const ratio = Math.min(1, g.profile.auto.initialRatio + g.profile.auto.ratioPerLevel * (level - 1))
    let cap = ratio
    if (g.autoGrowthMode === 'B') {
      const c = g.crewFor(this.id)
      if (c) cap = Math.max(cap, g.relicFlags[`crewRatio_${c.id}`] ?? cap)
    }
    return Math.max(1, Math.min(this.maxHeight, this.def.floors * cap))
  }

  private emit(kind: GameEvent['kind'], floor = 0, amount = 0, source?: Income, impact?: number, text?: string) {
    this.game.emit({ kind, index: this.def.id, floor, amount, source, impact, text })
  }
  private credit(source: Income, amount: number, floor = 0) {
    const value = this.game.credit(source, amount, this.id, floor)
    if (source === 'floor' || source === 'landing') this.earnedCoins += value
    if (value > 0) this.emit('coin', floor, value, source)
    return value
  }

  begin() {
    if (this.phase !== 'idle' || this.auto) return false
    this.phase = 'drag'
    this.autoCooldown = 0
    return true
  }
  drag(ratio: number) { if (this.phase === 'drag' && Number.isFinite(ratio)) this.charge = normalize(ratio) }
  cancel() {
    if (this.phase !== 'drag') return
    this.charge = 0
    this.phase = 'idle'
  }
  release() {
    if (this.phase !== 'drag') return false
    if (this.charge < this.game.cfg.minCharge) { this.cancel(); return false }
    this.launch(this.charge, true)
    return true
  }

  private launch(ratio: number, manual: boolean) {
    const g = this.game
    this.releaseCharge = ratio
    this.charge = 0
    let target = Math.max(1, Math.round(this.maxHeight * ratio))
    if (!manual) target = Math.min(target, Math.round(this.autoTarget))
    if (this.game.relayReady && !this.delivered) {
      this.extraThisFlight += 1
      g.relayReady = false
    }
    if (g.activeRelics.includes('spring') && (g.relicFlags[`spring_${this.id}`] ?? 0) === 0 && manual) {
      target = Math.min(this.def.floors, Math.round(target * 1.12))
      g.relicFlags[`spring_${this.id}`] = 1
    }
    if (g.talents.return && this.def.stage < g.currentStage && (g.returnFlights[this.id] ?? 0) < 5) {
      g.returnFlights[this.id] = (g.returnFlights[this.id] ?? 0) + 1
      target = Math.min(this.def.floors, Math.round(target * 1.1))
    }
    // 收尾专家：高度已到顶但未饱和时，每趟额外 prefix 覆盖一次。
    if (g.talents.finisher && this.height >= this.def.floors && !this.saturated) this.extraThisFlight += 1
    // 施工效率：每趟固定额外覆盖；extra 不产普通收益、不递归。
    if (!g.legacy && g.level('efficiency') > 1) this.extraThisFlight += g.level('efficiency') - 1
    const timeScale = this.def.stage === 3 ? 1.3 : this.def.stage === 4 ? 0.92 : 1
    this.flightTarget = target
    this.profile = flight(target, g.level('speed'), g.cfg, timeScale)
    this.gain = g.cfg.growthPerFlight + g.cfg.growthPerLevel * (g.level('growth') - 1)
    if (!g.legacy) {
      // 高楼下每趟成长必须随规模增长，否则 36→360 层会变成无效操作；
      // 但仍低于楼高层级，需要多次有效飞行，而不是一两趟直达。
      this.gain = this.def.floors * (g.profile.growthFloorShare + g.profile.growthLevelShare * (g.level('growth') - 1))
    }
    if (g.talents.return && this.def.stage < g.currentStage && (g.returnFlights[this.id] ?? 0) <= 5) this.gain *= 1.5
    if (this.def.stage === 2) this.gain *= 1.1
    if (g.buildings.some(b => b.def.key === 'everest_lab' && b.delivered)) this.gain *= 1.1
    const overflow = Math.min(g.cfg.overflowCap, Math.max(1, (this.power * ratio) / this.def.floors))
    let coinMult = overflow * (1 + Math.min(g.profile.comboCap, this.combo) * g.cfg.comboStep)
    coinMult *= 1 + g.profile.coinPerSkillLevel * (g.level('coin') - 1)
    if (g.talents.reserve && this.power >= this.def.floors) coinMult *= 1.25
    if (g.talents.return && this.def.stage < g.currentStage && (g.returnFlights[this.id] ?? 0) <= 5) coinMult *= 1.5
    if (g.buildings.some(b => b.def.key === 'res_c' && b.delivered)) coinMult *= 1.08
    this.multiplier = coinMult * (manual ? 1 : g.profile.auto.incomeFactor)
    this.share = normalize(g.landingShare)
    this.baseline = [...this.topK]
    this.gross = this.earnedCoins = this.reached = this.cursor = this.flightAge = 0
    this.landingAge = Infinity
    this.pendingTap = false
    this.autoPending = false
    this.flightManual = manual
    this.flightEffective = 0
    this.extraThisFlight = this.extraThisFlight || 0
    this.phase = 'up'
    this.autoFlight = !manual
    this.lastFlightEffective = 0
    if (this.extraThisFlight > 0) {
      const extras = this.extraThisFlight
      this.extraThisFlight = 0
      // 额外覆盖在顶点结算后统一追加，避免改变上升过程中的普通收益快照。
      this.pendingExtra = extras
    }
    this.lastLaunchAt = g.logicalTime
    g.stats.flights++
    if (manual) g.stats.manualFlights++; else g.stats.autoFlights++
    g.lastProgressAt = g.logicalTime
    this.emit('launch')
  }

  get qteOpen() {
    return !this.delivering && !this.pendingTap &&
      (this.phase === 'land' || (this.phase === 'down' && this.timeToLand <= this.qteWindow + epsilon))
  }
  private get qteWindow() {
    const base = this.game.cfg.earlyWindow * (1 + 0.08 * (this.game.level('qte') - 1))
    const relic = this.game.activeRelics.includes('watch') ? 1.25 : 1
    return base * relic
  }
  get qteSoon() {
    return this.phase === 'down' && !this.delivering && !this.pendingTap && !this.qteOpen &&
      this.timeToLand <= this.game.cfg.previewSeconds
  }
  tap() {
    if (!this.qteOpen) return false
    if (this.phase === 'down') this.pendingTap = true
    else this.rebound(true)
    return true
  }

  private qteSuccess(realManual: boolean) {
    const g = this.game
    this.combo++
    this.qteSuccesses++
    if (realManual) {
      g.stats.qteSuccess++
      g.meta.stats.qteSuccess++
      this.qteSuccesses = (this.game.relicFlags[`qte_${this.id}`] ?? 0) + 1
      this.game.relicFlags[`qte_${this.id}`] = this.qteSuccesses
    }
    this.emit('combo', 0, this.combo)
    this.credit('combo', this.delivered ? g.cfg.deliveredComboCoins : g.cfg.bonusCoins * this.combo)
    if (realManual && !g.legacy) {
      let extras = 0
      if (g.talents.closer && this.qteSuccesses % 3 === 0) extras++
      if (g.talents.rebound && this.random() < 0.25) extras++
      extras = Math.min(2, extras + this.extraThisFlight)
      if (extras > 0) {
        this.applyExtra(extras, 'qte')
        this.extraThisFlight = 0
      }
      if (g.talents.fullload && this.flightEffective > 0) {
        this.credit('talent', Math.min(60, Math.floor(this.flightEffective * 0.5)))
      }
    }
  }

  private rebound(realManual = false) {
    this.pendingTap = false
    this.phase = 'rebound'
    this.reboundAge = 0
    this.qteSuccess(realManual)
  }

  // 额外施工：只插入 Top-K，不发普通收益、不递归触发天赋。
  applyExtra(times: number, source: string) {
    if (!(times > 0)) return
    const before = this.topK[0]
    const h = Math.max(1, Math.min(this.def.floors, Math.round(this.flightTarget || this.maxHeight)))
    for (let i = 0; i < times; i++) this.topK = insertTopK(this.topK, h)
    this.game.stats.extraFloors += times
    this.emit('milestone', h, times, 'talent', undefined, `额外施工 +${times}`)
    if (this.game.talents.fine) {
      const added = Math.max(0, this.topK[0] - before)
      if (added > 0 && source !== 'extra') this.credit('talent', added * 3)
    }
    this.checkMilestones()
  }

  private checkMilestones() {
    if (this.game.legacy) return
    const thresholds = [0.25, 0.5, 0.75, 1]
    for (let i = 0; i < thresholds.length; i++) {
      if (this.milestonePaid.has(i)) continue
      if (this.height < this.def.floors * thresholds[i]) continue
      this.milestonePaid.add(i)
      const g = this.game
      let amount = Math.ceil(this.def.deliveryReward * 0.08 * (i + 1))
      if (g.talents.milestone) amount += Math.ceil(amount * 0.6)
      if (g.activeRelics.includes('compass') && g.currentStage === this.def.stage && i < 4) amount *= 2
      this.credit('milestone', amount, this.height)
      if (g.talents.foreman && this.game.crewFor(this.id)) this.boostUntil = g.logicalTime + 12
      this.emit('milestone', this.height, amount, 'milestone', undefined, `高度里程碑 ${Math.round(thresholds[i] * 100)}%`)
    }
  }

  private cover(covered: number) {
    if (covered <= this.reached) return
    const g = this.game
    const baseline = this.baseline
    this.topK = insertTopK(baseline, covered)
    const k = baseline.length
    let effective = 0
    let newlySaturated = 0
    for (let f = Math.max(this.reached, baseline[0]) + 1; f <= covered; f++) {
      while (this.cursor < k && baseline[this.cursor] < f) this.cursor++
      const count = this.cursor
      if (count <= 0) continue
      effective++
      const base = Math.ceil((g.cfg.coinsPerFloor * count) / k)
      const luck = g.cfg.extraChance + (g.profile.luckPerSkillLevel * (g.level('luck') - 1))
      const randomExtra = Number(this.random() < luck)
      this.gross += Math.round(base * this.multiplier) + randomExtra
      const due = this.gross - Math.floor(this.gross * this.share)
      const beforeCoins = this.earnedCoins
      this.credit('floor', due - beforeCoins, f)
    }
    // 新饱和层：旧最小值与当前最小值之差。
    const oldMin = this.reached > baseline[0] ? Math.max(baseline[0], this.reached) : baseline[0]
    newlySaturated = Math.max(0, Math.min(covered, this.topK[0]) - Math.max(oldMin, baseline[0]))
    this.flightEffective += effective
    this.lastFlightEffective = effective
    if (this.flightManual && !g.legacy && effective > 0) {
      g.supportProgress += effective
      if (g.talents.support && g.deliveredCount() > 0 && g.supportProgress >= 20) {
        g.supportProgress -= 20
        this.credit('talent', Math.ceil(this.def.deliveryReward * 0.12))
      }
      if (g.talents.redpacket && (g.redpacketFlights[this.id] ?? 0) < 3) {
        g.redpacketFlights[this.id] = (g.redpacketFlights[this.id] ?? 0) + 1
        this.credit('talent', 25 + this.def.stage * 15)
      }
      if (g.rebatePool > 0) {
        const pay = Math.min(g.rebatePool, Math.max(1, Math.floor(effective * 0.5)))
        g.rebatePool -= pay
        this.credit('refund', pay)
      }
    }
    if (g.talents.fine && this.flightManual && newlySaturated > 0) this.credit('talent', newlySaturated * 3)
    this.reached = covered
    this.checkMilestones()
  }

  get motion(): MotionState {
    if (this.phase !== 'up' && this.phase !== 'down') {
      return {
        height: this.y, speed: 0, accel: 0, direction: 0,
        timeToApex: 0, timeToLand: 0, impactSpeed: 0,
        charge: this.phase === 'drag' ? this.charge : this.releaseCharge,
      }
    }
    const s = sample(this.profile, this.flightAge)
    return {
      height: s.y, speed: s.v, accel: s.a,
      direction: s.v > 0 ? 1 : s.v < 0 ? -1 : 0,
      timeToApex: Math.max(0, apexAt(this.profile) - this.flightAge),
      timeToLand: this.timeToLand,
      impactSpeed: this.profile.fallTerminal,
      charge: this.releaseCharge,
    }
  }

  private advanceFlight(dt: number) {
    this.flightAge += dt
    if (this.timeToLand <= epsilon) this.flightAge = this.profile.total
    this.y = Math.max(0, sample(this.profile, this.flightAge).y)
    if (this.phase === 'up') {
      const falling = this.flightAge + epsilon >= descendAt(this.profile)
      this.cover(falling ? this.flightTarget : Math.floor(this.y + epsilon))
      if (!falling) return
      this.phase = 'down'
      this.growth += this.gain
      if (!this.flightManual) this.growth += this.gain * this.game.profile.auto.growthFactor
      this.delivering = !this.delivered && this.saturated
      if (this.pendingExtra > 0) {
        const n = Math.min(2, this.pendingExtra)
        this.pendingExtra = 0
        this.applyExtra(n, 'extra')
        this.delivering = !this.delivered && this.saturated
      }
      this.emit('apex', this.flightTarget, this.height - this.baseline.at(-1)!)
    }
    if (this.timeToLand > 0) return
    this.phase = 'land'
    this.landingAge = 0
    this.emit('land', 0, 0, undefined, this.profile.fallTerminal)
    this.credit('landing', this.gross - this.earnedCoins)
    if (this.delivering) {
      this.delivering = false
      this.completeDelivery()
      this.game.checkTrueEnding()
    } else if (this.pendingTap) this.rebound(true)
    else if (this.autoPending) this.rebound(false)
    else if (!this.flightManual && this.combo > 0) this.combo = 0
  }

  private get g() { return this.game }

  private completeDelivery() {
    const g = this.game
    this.delivered = true
    this.phase = 'idle'
    this.combo = 0
    this.operationStarted = false
    g.deliverySerial++
    g.stats.deliveries++
    g.meta.stats.deliveries++
    let reward = this.def.deliveryReward
    if (g.activeRelics.includes('helmet') && (g.relicUses.helmet ?? 0) < 2) {
      g.relicUses.helmet = (g.relicUses.helmet ?? 0) + 1
      reward += 60
    }
    if (g.activeRelics.includes('checklist') && (g.relicFlags[`checklist_${this.def.stage}`] ?? 0) === 0) {
      g.relicFlags[`checklist_${this.def.stage}`] = 1
      reward += Math.round(this.def.deliveryReward * 0.15)
    }
    if (g.activeRelics.includes('ticket') && this.def.stage < g.currentStage && (g.relicUses.ticket ?? 0) < g.currentStage) {
      g.relicUses.ticket = (g.relicUses.ticket ?? 0) + 1
      reward += 150
    }
    if (g.activeRelics.includes('log') && g.meta.farthestStage > this.def.stage && this.def.stage < g.currentStage) {
      reward += Math.round(this.def.deliveryReward * 0.5)
    }
    if (g.talents.doublejoy && g.logicalTime - g.lastDeliveryAt <= 12 && g.lastDeliveryBuilding !== this.id) {
      reward += Math.round(this.def.deliveryReward * 0.35)
    }
    g.lastDeliveryAt = g.logicalTime
    g.lastDeliveryBuilding = this.id
    this.credit('delivery', reward)
    for (const key of this.def.keys) g.addKey(key, this)
    if (this.def.key === 'res_a') g.unlock('helmet')
    if (this.def.key === 'res_b') g.unlock('watch')
    if (this.def.key.startsWith('cbd')) { g.unlock('blueprint'); g.unlock('toolpass') }
    if (this.def.key === 'everest_station') g.unlock('compass')
    if (this.def.key === 'moon_base') g.unlock('checklist')
    // 可选建筑的全局被动效果直接体现在数值上（见 power/operationRate）。
    if (this.def.key === 'res_c') g.emit({ kind: 'stage', index: this.id, floor: 0, amount: 0, text: '社区中心：全局金币 +8%（实验）' })
    if (this.def.key === 'cbd_hub') g.emit({ kind: 'stage', index: this.id, floor: 0, amount: 0, text: '商业中心：运营 +15%（实验）' })
    if (this.def.key === 'everest_lab') g.emit({ kind: 'stage', index: this.id, floor: 0, amount: 0, text: '研究所：自然成长 +10%（实验）' })
    if (this.def.key === 'moon_rail') g.emit({ kind: 'stage', index: this.id, floor: 0, amount: 0, text: '轨道站：自动频率 +12%（实验）' })
    if (!g.legacy) g.queueTalent(this)
    this.awaitingTalent = !g.legacy && this.g.offers.some(o => o.id === `delivery-${this.id}-${g.deliverySerial}`)
    this.emit('delivery')
    this.game.onDelivery?.(this.spec)
    this.game.autosave()
    // 终局：深空信标交付触发结局，但不阻止继续建设。
    if (this.def.key === 'deep_beacon') {
      if (g.meta.totalRuns > 0 && g.fakeEndingSeen && g.clearDebtForEnding()) g.reachTrueEnding()
      else if (!g.fakeEndingSeen) g.reachEnding()
    }
    // 队伍完工后待命，可由玩家调走。
    for (const c of g.crewRoster) if (c.building === this.id) c.pending = null
  }

  private operate(dt: number) {
    if (this.game.legacy) {
      if (!this.delivered) return
      this.operationAge += dt
      const coins = Math.floor((this.operationAge + epsilon) / this.game.cfg.operationSeconds)
      this.operationAge -= coins * this.game.cfg.operationSeconds
      if (coins > 0) this.credit('operation', coins)
      return
    }
    const active = this.delivered || (this.game.talents.early && this.progress >= 0.6)
    if (!active) return
    this.operationAge += dt
    const interval = this.game.cfg.operationSeconds
    const ticks = Math.floor((this.operationAge + epsilon) / interval)
    if (ticks <= 0) return
    this.operationAge -= ticks * interval
    let amount = ticks * this.operationRate
    if (amount <= 0) return
    if (this.game.debtMode === 'B' && this.delivered) {
      const escrowPart = Math.floor(amount * 0.3)
      const cashPart = Math.floor(amount) - escrowPart
      this.game.escrow += escrowPart
      this.credit('operation', cashPart)
      // 托管部分也计入来源统计，但不进入可用现金。
      this.game.ledger.totalEarned += escrowPart
      this.game.ledger.bySource.operation = (this.game.ledger.bySource.operation ?? 0) + escrowPart
    } else this.credit('operation', amount)
  }

  // 自动施工：独立冷却 + 同一 launch/cover 内核；自动 QTE 仅概率触发，不算真实手动。
  private autoTick(dt: number) {
    if (!this.auto || this.manualHold || this.delivered) { this.autoCooldown = Math.max(0, this.autoCooldown - dt); return }
    const c = this.game.crewFor(this.id)
    if (!c) return
    if (c.pending !== null) { /* 当前趟结束后由 tick 释放 */ }
    this.autoCooldown -= dt
    if (this.phase === 'idle' && this.autoCooldown <= 0 && !this.saturated) {
      const rateSkill = this.game.level('autoRate')
      let interval = Math.max(
        this.game.profile.auto.minInterval,
        this.game.profile.auto.interval - this.game.profile.auto.intervalPerLevel * (rateSkill - 1),
      )
      if (this.def.key === 'moon_rail') interval *= 0.88
      if (this.boostUntil > this.game.logicalTime) interval *= 0.6
      this.autoCooldown = interval
      this.launch(1, false)
    }
  }

  tick(dt: number) {
    const g = this.game
    if (this.delivered) this.operate(dt)
    else if (g.talents.early && this.progress >= 0.6) this.operate(dt)
    this.autoTick(dt)
    while (dt > 0) {
      if (this.phase === 'up' || this.phase === 'down') {
        const step = Math.min(dt, this.timeToLand)
        const wasOperating = this.delivered
        this.advanceFlight(step)
        dt -= step
        if (!wasOperating && this.delivered) this.operate(dt)
        // 自动 QTE：在窗口内按固定概率尝试，只产生普通连击，不计真实手动。
        if (!this.flightManual && this.phase === 'down' && this.qteOpen && !this.pendingTap && this.random() < 0.35 * Math.max(0, dt / 0.016)) {
          this.pendingTap = true
          this.autoPending = true
        }
      } else if (this.phase === 'rebound') {
        const step = Math.min(dt, g.cfg.reboundSeconds - this.reboundAge)
        this.landingAge += step
        this.reboundAge += step
        this.charge = normalize(this.releaseCharge + g.cfg.reboundBoost) *
          Math.sin((Math.PI / 2) * this.reboundAge / g.cfg.reboundSeconds)
        if (this.reboundAge + epsilon >= g.cfg.reboundSeconds) this.launch(normalize(this.releaseCharge + g.cfg.reboundBoost), this.flightManual)
        dt -= step
      } else {
        this.landingAge += dt
        if (this.phase === 'land' && this.landingAge > g.cfg.lateWindow + epsilon) {
          // 失误保护：手套优先，其次节奏保险；只保留连击，不算成功。
          if (this.combo > 0) {
            if (this.relicInsuranceAvailable > 0) {
              this.relicInsuranceAvailable--
              this.emit('milestone', 0, 0, 'relic', undefined, '防滑手套保住了连击（不算 QTE 成功）')
            } else if (this.game.talents.insurance && this.insuranceAvailable > 0) {
              this.insuranceAvailable--
              this.emit('milestone', 0, 0, 'talent', undefined, '节奏保险保住了连击（不算 QTE 成功）')
            } else {
              this.combo = 0
              if (this.game.activeRelics.includes('gloves') && (this.game.relicFlags[`gloves_${this.id}`] ?? 0) === 0) {
                this.game.relicFlags[`gloves_${this.id}`] = 1
                this.game.unlock('gloves')
              }
              g.stats.qteMiss++
            }
          }
          this.phase = 'idle'
          this.autoCooldown = Math.max(this.autoCooldown, 0.25)
          const c = g.crewFor(this.id)
          if (c?.pending !== null && c?.pending !== undefined) g.releasePending(c)
        }
        return
      }
    }
  }

  snapshot() {
    return {
      id: this.id, phase: this.phase, y: this.y, charge: this.charge, earnedCoins: this.earnedCoins,
      combo: this.combo, topK: this.topK, landingAge: this.landingAge, flightAge: this.flightAge,
      releaseCharge: this.releaseCharge, flightTarget: this.flightTarget, delivering: this.delivering,
      delivered: this.delivered, autoFlight: this.autoFlight, autoEnabled: this.autoEnabled,
      manualHold: this.manualHold, started: this.started, awaitingTalent: this.awaitingTalent,
      operationAge: this.operationAge, autoCooldown: this.autoCooldown, growth: this.growth,
      gross: this.gross, share: this.share, baseline: this.baseline, reached: this.reached,
      cursor: this.cursor, pendingTap: this.pendingTap, reboundAge: this.reboundAge,
      flightManual: this.flightManual, flightEffective: this.flightEffective,
      qteSuccesses: this.qteSuccesses, milestonePaid: [...this.milestonePaid],
      insuranceAvailable: this.insuranceAvailable, relicInsuranceAvailable: this.relicInsuranceAvailable,
      profile: this.profile,
    }
  }
  restore(s: Record<string, unknown>) {
    const num = (k: string, d = 0) => finite(s[k], d) as number
    this.phase = (['idle', 'drag', 'up', 'down', 'land', 'rebound'].includes(String(s.phase)) ? s.phase : 'idle') as Building['phase']
    this.y = num('y'); this.charge = num('charge'); this.earnedCoins = num('earnedCoins'); this.combo = num('combo')
    if (Array.isArray(s.topK) && s.topK.length === this.def.k) this.topK = s.topK.map(Number)
    this.landingAge = num('landingAge', Infinity); this.flightAge = num('flightAge')
    this.releaseCharge = num('releaseCharge'); this.flightTarget = num('flightTarget')
    this.delivering = !!s.delivering; this.delivered = !!s.delivered; this.autoFlight = !!s.autoFlight
    this.autoEnabled = !!s.autoEnabled; this.manualHold = !!s.manualHold
    this.started = (!!s.started || (this.def.startCost === 0 && this.game.stageUnlocked[this.def.stage])) && this.game.stageUnlocked[this.def.stage]
    this.awaitingTalent = !!s.awaitingTalent; this.operationAge = num('operationAge')
    this.autoCooldown = num('autoCooldown'); this.growth = num('growth'); this.gross = num('gross')
    this.share = num('share', baseRules.landingShare); this.baseline = Array.isArray(s.baseline) ? s.baseline.map(Number) : [...this.topK]
    this.reached = num('reached'); this.cursor = num('cursor'); this.pendingTap = !!s.pendingTap
    this.reboundAge = num('reboundAge'); this.flightManual = s.flightManual !== false
    this.flightEffective = num('flightEffective'); this.qteSuccesses = num('qteSuccesses')
    this.insuranceAvailable = num('insuranceAvailable', 1)
    this.relicInsuranceAvailable = num('relicInsuranceAvailable', this.game.activeRelics.includes('gloves') ? 1 : 0)
    if (Array.isArray(s.milestonePaid)) this.milestonePaid = new Set(s.milestonePaid.map(Number))
    if (s.profile && typeof s.profile === 'object') this.profile = s.profile as FlightProfile
    // 飞行中存档采用完整快照恢复；若缺少 profile 则回滚为未发射，避免半截收益。
    if ((this.phase === 'up' || this.phase === 'down' || this.phase === 'rebound') && !s.profile) {
      this.phase = 'idle'; this.y = 0; this.flightAge = 0; this.pendingTap = false
    }
  }
}

// 自动成长系数使用 profile.auto.growthFactor；无额外原型补丁。

export { STAGES, PROFILES }
