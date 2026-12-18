import { rank, effect, candidateLimit, delta, upgrades, upgradeIds, quote, migrateUpgrades } from './upgrades'
import { options } from './presentation'
import { abilities, shaftWidth } from './config'
import { economy, steep, breakthroughs } from './config'
import { Surprise } from './surprise'
import { automation, regions, worldSpecs, beaconId, legacyWorldSize, siteGeometry } from './config'
import { type Relic, validSet, relicSource } from './relics'
import { Debt } from './debt'
import {
  applyGear,
  compatible,
  effectSet,
  resolveStats,
  Rhythm,
  candidates,
  supported,
  talentTuning,
  type Talent,
} from './effects'
import { type BuildingSpec, residences, rules, business, districtKeys } from './config'
import { countAt, insertTopK, progress, workState, workBudget, workRules } from './construction'
import { servicePosition, createProfile, sample, crossingTime, type MotionProfile } from './motion'

// 仅消除跨帧累加在时间边界上的浮点误差。
const natural = (v: number) => Number.isSafeInteger(v) && v >= 0
const epsilon = 1e-9
const normalize = (n: number) => Math.max(0, Math.min(1, n))

type LaunchSource = 'manual' | 'qte' | 'auto'
const channels = [
  'passUp',
  'passDown',
  'recovery',
  'descent',
  'sweep',
  'floor',
  'landing',
  'combo',
  'delivery',
  'operation',
  'surprise',
] as const
export type Income = (typeof channels)[number]
function emptyLedger() {
  return Object.fromEntries(channels.map((k) => [k, 0])) as Record<Income, number>
}
export type GameEvent = {
  uid?: string
  leg?: 'up' | 'down' | 'other'
  id?: number
  flightId?: number
  launchSource?: LaunchSource
  at?: number
  impact?: number
  balanceAfter?: number
  price?: number
  kind:
    | 'work'
    | 'cross'
    | 'accepted'
    | 'miss'
    | 'launch'
    | 'coin'
    | 'apex'
    | 'land'
    | 'combo'
    | 'upgrade'
    | 'delivery'
  index: number
  floor: number
  amount: number
  source?: Income
}

export class Game {
  breakthrough: keyof typeof breakthroughs = 'A'
  curve: 'base' | 'steep' = 'base'
  get prices() {
    return this.curve === 'steep' ? steep : economy
  }
  passPercent: number = rules.passPercent
  time = 0
  private sequence = 0
  private notifying = false
  surprise: Surprise
  rewardView() {
    const { pending, award, sequence } = this.surprise
    if (!award && !pending) return null
    return Object.freeze({
      kind: 'surprise' as const,
      name: '惊喜',
      description: '每完成 25% 施工可免费开启一次',
      asset: 'fx.coin',
      options: Object.freeze([]),
      pending,
      rewardId: award?.id ?? 'open/' + this.run + '/' + (sequence + 1),
      state: award?.state ?? 'available',
      coins: award?.coins ?? 0,
      site: award?.site ?? this.surprise.origins[0] ?? -1,
      rarity: award?.index ?? -1,
    })
  }
  choiceView() {
    if (this.preparing)
      return Object.freeze({
        kind: 'equipment',
        name: '预装备',
        description: '选择至多两件',
        asset: 'ui.equipment',
        options: options(this.collection),
        rewardId: 'equip/' + this.run,
        candidates: Object.freeze([...this.collection]),
        selected: Object.freeze([...this.preparing]),
      })
    if (this.current.pendingChoice)
      return Object.freeze({
        kind: 'talent',
        site: this.selected,
        name: '竣工天赋',
        description: '本周目生效',
        asset: 'ui.talent',
        options: options(this.choices(this.selected)),
        rewardId: 'choice/' + this.run + '/' + this.selected,
        candidates: Object.freeze(this.choices(this.selected)),
      })
    return null
  }
  respond(id: string, action: 'open' | 'claim' | 'close' | 'skip') {
    const view = this.rewardView()
    if (view?.rewardId !== id) return false
    if (action === 'skip') return view.state !== 'available'
    if (action !== ({ available: 'open', committed: 'claim', claimed: 'close' } as const)[view.state])
      return false
    return this.openPrize()
  }
  openPrize() {
    if (this.notifying) return false
    const s = this.surprise,
      a = s.award
    if (!a) return s.commit(this.run)
    if (a.state === 'committed') {
      const amount = a.coins
      this.deposit('surprise', amount)
      s.record()
      a.state = 'claimed'
      this.notify({ kind: 'coin', index: a.site, amount, source: 'surprise', floor: 0 })
    } else s.award = null
    return true
  }
  private income = emptyLedger()
  totals() {
    return Object.freeze({ ...this.income })
  }
  deposit(source: Income, amount: number) {
    if (
      this.notifying ||
      !natural(amount) ||
      !natural(this.coins + amount) ||
      !natural(this.income[source] + amount)
    )
      throw RangeError('非法入账')
    this.coins += amount
    this.income[source] += amount
  }
  coins = 0
  notify(event: GameEvent) {
    if (!natural(this.sequence + 1)) throw RangeError('事件序号溢出')
    const leg =
      event.source === 'passUp' || event.source === 'floor'
        ? 'up'
        : event.source === 'passDown' || event.source === 'descent' || event.source === 'sweep'
          ? 'down'
          : 'other'
    this.notifying = true
    try {
      this.onEvent(
        Object.freeze({
          ...event,
          leg,
          uid: this.run + '/' + (this.sequence + 1),
          id: ++this.sequence,
          balanceAfter: this.coins,
          at: event.at ?? this.time,
        }),
      )
    } finally {
      this.notifying = false
    }
  }
  collection: Relic[] = []
  readonly talentClaims: { id: string; site: number; result: Talent | null }[] = []
  readonly relicClaims: { id: string; site: number; result: Relic; roll: number; seen?: boolean }[] = []
  private relicRoll(site: number) {
    // Domain-separated roll for this box. The initial sources each guarantee one item.
    return (Math.imul((this.draftSeed ^ 0xbe53c7 ^ 0xf4a923) + site, 1664525) + 1013904223) >>> 0
  }
  private equipment: readonly Relic[] = []
  get equipped() {
    return this.equipment
  }
  preparing: Relic[] | null = null
  private confirmed = false
  get fullWorld() {
    return this.buildings.length === worldSpecs.length
  }
  get finished() {
    return (
      this.buildings.length >= 2 &&
      this.buildings.every((b) => !siteGeometry[b.spec.id].required || (b.delivered && !b.pendingChoice))
    )
  }
  get ending() {
    return this.run > 1 && !this.debt.outstanding ? '真结局候选' : '阶段结局'
  }
  prepare() {
    if (!this.finished || this.confirmed || this.preparing) return false
    this.preparing = []
    return true
  }
  equip(items: Relic[]) {
    if (
      !this.preparing ||
      this.confirmed ||
      !validSet(items, 2) ||
      !items.every((k) => this.collection.includes(k))
    )
      return false
    this.preparing = [...items]
    return true
  }
  cancelPreparation() {
    if (this.confirmed || !this.preparing || this.notifying) return false
    this.preparing = null
    return true
  }
  nextRun() {
    if (
      this.notifying ||
      !natural(this.run + 1) ||
      !this.finished ||
      !this.preparing ||
      this.confirmed ||
      !this.equip(this.preparing)
    )
      return
    const next = new Game(
      undefined,
      undefined,
      (Math.imul(this.draftSeed, 1664525) + 1013904223 + this.run) >>> 0,
      this.fullWorld ? 'world' : this.buildings.length >= 4,
      this.labCrew,
    )
    if (this.fineWork) next.enableFineWork()
    next.experimental = this.experimental
    next.manualQte = this.manualQte
    next.passPercent = this.passPercent
    next.breakthrough = this.breakthrough
    next.controls = { ...this.controls }
    next.cooperation = this.cooperation
    next.curve = this.curve
    next.run = this.run + 1
    next.draft = this.draft
    next.collection = [...this.collection]
    next.equipment = Object.freeze([...this.preparing])
    next.debt = Debt.restore(this.debt)
    this.confirmed = true
    return next
  }
  run = 1
  debt = new Debt()
  repay(amount = Math.min(this.coins, this.debt.due || this.debt.outstanding)) {
    if (this.notifying || amount > this.coins || !this.debt.pay(amount)) return false
    this.coins -= amount
    return true
  }
  // A completed stop can supply one subsequent flight. No stockpiling and
  // no extra random rolls. The legacy one-time final payout stays separate.
  controls = { breakthrough: true, reserve: false, support: false }
  supply = false
  assisted = 0
  toggleControl(key: keyof Game['controls']) {
    if (
      this.notifying ||
      !this.authorized(({ breakthrough: 'autoBreak', reserve: 'invest', support: 'support' } as const)[key])
    )
      return false
    this.controls[key] = !this.controls[key]
    if (!this.controls.support) this.supply = false
    return true
  }
  get protectedCoins() {
    return (this.controls.reserve ? this.debt.outstanding : this.debt.due) + this.investment.keep
  }
  get coverage() {
    return this.routes.map((r) => r?.zone ?? null)
  }
  localOnly(id: number, zone: number | null) {
    if (!this.parallel) return false
    return this.route(id, this.routes[id]?.queue ?? null, zone)
  }
  cooperation = false
  cooperationPaid = false
  authorized(key: keyof typeof abilities) {
    if ((key === 'cooperation' && !this.cooperation) || (key === 'invest' && !automation.investmentEnabled))
      return false
    return (
      (this.labCrew && (key === 'crew' || key === 'dispatch')) || this.completions >= abilities[key].after
    )
  }
  notice = ''
  noticeEnd = 0
  plannedStop = 0
  get parallel() {
    return this.authorized('dispatch')
  }
  plan(id: number) {
    const b = this.buildings[id]
    if (
      this.notifying ||
      !b?.unlocked ||
      id !== beaconId ||
      !this.authorized('stop') ||
      b.delivered ||
      b.delivering ||
      !b.auto
    )
      return false
    this.plannedStop = this.plannedStop ? 0 : Math.floor(b.progress * 4) + 1
    return true
  }
  delivered(spec: BuildingSpec) {
    const unlocked = Object.values(abilities).find(
      (item) => item.after === this.completions && (item !== abilities.cooperation || this.cooperation),
    )?.label
    if (unlocked) {
      this.notice = unlocked
      this.noticeEnd = this.time + 4
    }

    const reward = relicSource[spec.id]
    if (reward && !this.collection.includes(reward)) {
      this.collection.push(reward)
      this.relicClaims.push({
        id: 'relic/' + this.run + '/' + spec.id,
        site: spec.id,
        result: reward,
        roll: this.relicRoll(spec.id),
      })
    }
    const stage = siteGeometry[spec.id].regionId
    if (siteGeometry[spec.id].required && this.stageDone(stage)) this.debt.mark(this.run, stage)
    this.notifying = true
    try {
      this.onDelivery?.(spec)
    } finally {
      this.notifying = false
    }
  }
  teams = [0, 1].map((id) => ({ id, target: null as number | null, ready: 0, policy: 0 }))
  get crew() {
    return this.teams[0].target
  }
  get completions() {
    return this.buildings.reduce((count, b) => count + Number(b.delivered), 0)
  }
  get crewUnlocked() {
    return this.authorized('crew')
  }
  get teamCount() {
    return this.authorized('dispatch') ? 2 : this.crewUnlocked ? 1 : 0
  }
  get delay() {
    return (
      (this.completions >= automation.fast ? automation.fastDelay : rules.crewDelay) -
      effect(this, 'dispatch')
    )
  }
  teamAt(index: number) {
    return this.teams.find((t) => t.target === index)
  }
  running(id: number) {
    return this.buildings.find((b) => b.autoFlight && b.operator === id)
  }
  intent(id: number) {
    const t = this.teams[id],
      active = this.running(id)
    if (t.target === null) return active ? 'release' : 'none'
    return active
      ? active.spec.id === t.target
        ? 'none'
        : 'move'
      : this.buildings[t.target].phase === 'idle'
        ? 'none'
        : 'move'
  }
  assign(index: number | null, id = 0) {
    const t = this.teams[id]
    if (this.notifying || !t || id >= this.teamCount) return false
    if (index !== null) {
      const b = this.buildings[index]
      if (
        !Number.isInteger(index) ||
        !b?.unlocked ||
        b.delivered ||
        b.delivering ||
        ['drag', 'rebound', 'land'].includes(b.phase) ||
        (b.autoFlight && b.operator !== id) ||
        (b.auto && t.target !== index)
      )
        return false
    }
    if (t.target === beaconId && index !== beaconId) this.plannedStop = 0
    if (index === null) {
      if (t.target !== null) this.buildings[t.target].manualPriority = true
      t.policy = 0
    } else this.buildings[index].manualPriority = false
    if (t.target !== index) {
      t.target = index
      t.ready = this.time + this.delay
    }
    return true
  }
  get pendingCrewSite() {
    return this.intent(0) === 'move' ? this.crew : null
  }
  private routes: ({ queue: number[] | null; zone: number | null } | null)[] = [null, null]
  route(id: number, queue: number[] | null, zone: number | null) {
    if (
      this.notifying ||
      !natural(id) ||
      !this.teams[id] ||
      (zone !== null && (!natural(zone) || !regions[zone])) ||
      (queue !== null &&
        (!Array.isArray(queue) ||
          queue.length > this.buildings.length ||
          queue.some((n) => !natural(n) || !this.buildings[n]) ||
          new Set(queue).size !== queue.length))
    )
      return false
    this.routes[id] = { queue: queue?.slice() ?? null, zone }
    return true
  }
  private dispatch(id: number) {
    const team = this.teams[id]
    if (!team.policy || team.target !== null || this.running(id)) return
    const route = this.routes[id]
    const score = (b: Building) => {
      if (route?.queue) return route.queue.indexOf(b.spec.id)
      const seconds = createProfile(b.autoHeight, this.levels[1]).duration + this.delay
      if (team.policy === 2)
        return (
          (((1 - b.progress) * b.spec.floors * b.topK.length) / (b.autoHeight * b.crewPlan.work)) * seconds
        )
      if (team.policy === 3)
        return (
          (-this.prices.construction[b.region] *
            (b.topK.reduce((s, n) => s + Math.max(0, b.autoHeight - n), 0) / b.topK.length)) /
          seconds
        )
      return b.spec.id
    }
    const next = this.buildings
      .filter(
        (b) =>
          (siteGeometry[b.spec.id].required || !!route?.queue || route?.zone != null) &&
          (route?.zone == null || b.region === route.zone) &&
          (!route?.queue || route.queue.includes(b.spec.id)) &&
          b.unlocked &&
          !b.manualPriority &&
          !b.delivered &&
          !b.auto &&
          !b.autoFlight &&
          b.phase === 'idle',
      )
      .sort((a, b) => score(a) - score(b) || a.spec.id - b.spec.id)[0]
    if (next) this.assign(next.spec.id, id)
  }
  levels = upgrades.map(() => 1)
  landingShare: number = rules.landingShare
  readonly buildings: Building[]
  selected = 0
  view: 'L1' | 'L2' | 'L3' = 'L1'

  onEvent: (e: GameEvent) => void = () => {}

  // 留给后续一次性天赋选择与主线道具。当前原型直接投入运营。
  onDelivery?: (spec: BuildingSpec) => void

  readonly rhythm = new Rhythm()
  draft = false
  private draftSeed = 0
  get visualSeed() {
    return this.draftSeed
  }
  get draftAvailable() {
    return candidates.some((key) => compatible(key, this.rhythm.active))
  }
  private offers: Record<number, Talent[]> = {}
  decline(index: number) {
    if (this.notifying || this.view !== 'L1' || this.selected !== index || !this.current.pendingChoice)
      return false
    this.talentClaims.push({ id: 'choice/' + this.run + '/' + index, site: index, result: null })
    this.current.pendingChoice = false
    this.current.landingAge = 0
    delete this.offers[index]
    return true
  }
  choices(index: number): Talent[] {
    const b = this.buildings[index]
    if (!b?.pendingChoice) return []
    if (this.offers[index]) return this.offers[index].filter((k) => compatible(k, this.rhythm.active))
    const unfinished = this.buildings.filter((site) => !site.delivered && !site.delivering).length
    const pool = candidates.filter((t) => {
      if (!compatible(t, this.rhythm.active)) return false
      if (this.buildings.length === 1) return ['momentum', 'finisher', 'relay'].includes(t)
      if (t === 'relay') return unfinished >= 2
      if (t === 'tandem') return this.crewUnlocked && unfinished > 0
      if (t === 'momentum' || t === 'finisher') return unfinished > 0
      return true
    })
    let seed = (this.draftSeed + index) >>> 0
    for (let i = pool.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const j = Math.floor(((i + 1) * seed) / 2 ** 32)
      const temp = pool[j]
      pool[j] = pool[i]
      pool[i] = temp
    }
    // Keep one manual option on the introductory delivery.
    if (this.completions === 1 && pool.includes('momentum'))
      pool.unshift(...pool.splice(pool.indexOf('momentum'), 1))
    this.offers[index] = pool.slice(0, 3)
    return this.offers[index].slice()
  }
  prepareOffer(index: number) {
    if (this.choices(index).length) return true
    delete this.offers[index]
    return false
  }
  choose(index: number, talent: Talent) {
    if (
      this.notifying ||
      this.view !== 'L1' ||
      index !== this.selected ||
      !this.choices(index).includes(talent)
    )
      return false
    this.talentClaims.push({ id: 'choice/' + this.run + '/' + index, site: index, result: talent })
    this.rhythm.active.push(talent)
    delete this.offers[index]
    this.buildings[index].pendingChoice = false
    this.buildings[index].landingAge = 0
    // Resolve only exhausted snapshots. A later delivery can still draw from the rest of the pool.
    for (const site of this.buildings) {
      if (site.pendingChoice && !this.choices(site.spec.id).length) {
        site.pendingChoice = false
        site.landingAge = 0
        delete this.offers[site.spec.id]
      }
    }
    return true
  }
  tiers = [1, 1, 1]
  experimental = true
  manualQte = true
  private streams: number[] = []
  private externalRandom = false
  constructor(
    random?: (index: number) => number,
    stressFloors?: number,
    seed?: number,
    expansion: boolean | 'world' = false,
    readonly labCrew = true,
  ) {
    this.externalRandom = !!random
    const base = seed ?? Math.floor(Math.random() * 2 ** 32)
    const draw = (i: number) =>
      (this.streams[i] = (Math.imul(this.streams[i], 1664525) + 1013904223) >>> 0) / 2 ** 32
    const n = stressFloors
    const specs =
      n && Number.isSafeInteger(n) && n > 0
        ? [
            {
              ...residences[0],
              floors: n,
              initialPower: n,
              initialTopK: [0, Math.floor(n / 3), Math.floor((2 * n) / 3), n],
            },
          ]
        : expansion === 'world'
          ? worldSpecs
          : expansion
            ? [...residences, ...business]
            : residences
    this.surprise = new Surprise((base ^ 0x72ad1) >>> 0)
    this.draftSeed = (base ^ 0xbe53c7) >>> 0
    this.rhythm.stream = (base ^ 0xa31c22) >>> 0
    this.streams = specs.map((s) => (base + s.id + 1) >>> 0)
    this.buildings = specs.map((s) => new Building(s, this, () => (random ?? draw)(s.id)))
  }

  private fine = false
  get fineWork() {
    return this.fine
  }
  enableFineWork() {
    if (this.notifying) throw Error('不能在结算回调中迁移')
    this.fine = true
    for (const b of this.buildings) b.migrateWork()
    return this
  }

  // Kernel checkpoint only. No wall clock, DOM, callbacks or externally supplied RNG.
  checkpoint() {
    if (this.externalRandom || this.notifying) throw Error('不可在外部随机源或结算回调中保存')
    const { time, sequence, coins, levels, selected, view, crew, landingShare, streams } = this
    return JSON.stringify({
      schemaVersion: this.fine ? 2 : 1,
      siteCount: this.buildings.length,
      curve: this.curve,
      breakthrough: this.breakthrough,
      income: this.income,
      controls: this.controls,
      supply: this.supply,
      assisted: this.assisted,
      plannedStop: this.plannedStop,
      cooperation: this.cooperation,
      cooperationPaid: this.cooperationPaid,
      investment: this.investment,
      surprise: this.surprise,
      collection: this.collection,
      equipment: this.equipment,
      preparing: this.preparing,
      debt: this.debt,
      run: this.run,
      crewUnlocked: this.labCrew,
      teams: this.teams,
      routes: this.routes,
      draft: this.draft,
      offers: this.offers,
      talentClaims: this.talentClaims,
      relicClaims: this.relicClaims,
      draftSeed: this.draftSeed,
      rhythm: this.rhythm,
      upgradeIds,
      tiers: this.tiers,
      time,
      sequence,
      coins,
      levels,
      selected,
      view,
      crew,
      landingShare,
      streams,
      nextAuto: crew === null ? null : this.teams[0].ready,
      sites: this.buildings.map((b) => b.snapshot()),
    })
  }
  static restore(text: string, allowCrew = true) {
    const data = JSON.parse(text)
    if (
      ![1, 2].includes(data?.schemaVersion) ||
      !Array.isArray(data.sites) ||
      (data.siteCount !== undefined && data.siteCount !== data.sites.length) ||
      ![1, 2, 4, legacyWorldSize, worldSpecs.length].includes(data.sites.length)
    )
      throw Error('无法读取存档版本')
    migrateUpgrades(data)
    const n = data.sites.length === 1 ? data.sites[0].floors : undefined
    if (n !== undefined && (!natural(n) || !n || n > 1000000)) throw Error('非法压力场景')
    const g = new Game(
      undefined,
      n,
      0,
      data.sites.length >= legacyWorldSize ? 'world' : data.sites.length === 4,
      allowCrew && (data.crewUnlocked ?? true),
    )
    if (data.curve !== undefined && data.curve !== 'base' && data.curve !== 'steep')
      throw Error('非法经济方案')
    if (data.breakthrough !== undefined && !['A', 'B', 'C'].includes(data.breakthrough))
      throw Error('非法突破方案')
    g.breakthrough = data.breakthrough ?? 'A'
    g.curve = data.curve ?? 'base'
    if (data.income !== undefined) {
      for (const key of channels) {
        if (!natural(data.income?.[key])) throw Error('收入记录无效')
        g.income[key] = data.income[key]
      }
    }
    const owned = data.collection ?? [],
      items = data.equipment ?? []
    if (
      !validSet(owned, 3) ||
      !validSet(items, 2) ||
      !items.every((k: Relic) => owned.includes(k)) ||
      ((data.run ?? 1) === 1 && items.length)
    )
      throw Error('遗物无效')
    g.collection = owned
    g.equipment = Object.freeze(items)
    if (data.debt) g.debt = Debt.restore(data.debt)
    g.run = data.run ?? 1
    if (data.surprise) g.surprise.restore(data.surprise, g.run, g.buildings.length)
    if (!natural(g.run) || !g.run) throw Error('周目无效')
    const { time, sequence, coins, levels, selected, view, crew, landingShare, streams, nextAuto } = data
    if (
      !natural(coins) ||
      !natural(sequence) ||
      !Number.isFinite(time) ||
      time < 0 ||
      time > 1e10 ||
      !Array.isArray(levels) ||
      levels.length !== upgrades.length ||
      !levels.every((v, i) => natural(v) && v >= 1 && v <= (i < 3 ? 100 : candidateLimit)) ||
      !Array.isArray(streams) ||
      streams.length !== data.sites.length ||
      !streams.every((v) => natural(v) && v < 2 ** 32) ||
      !natural(selected) ||
      !data.sites[selected] ||
      !['L1', 'L2', 'L3'].includes(view) ||
      normalize(landingShare) !== landingShare ||
      (crew !== null && (!natural(crew) || !g.buildings[crew] || !Number.isFinite(nextAuto) || nextAuto < 0))
    )
      throw Error('非法全局状态')
    Object.assign(g, {
      time,
      sequence,
      coins,
      levels,
      selected,
      view,
      landingShare,
      streams: streams.concat(
        g.streams
          .slice(streams.length)
          .map((_, i) => ((data.draftSeed ^ 0xbe53c7) + streams.length + i + 1) >>> 0),
      ),
    })
    if (data.teams) g.teams = data.teams
    else Object.assign(g.teams[0], { target: crew, ready: nextAuto ?? 0 })
    if (
      data.routes !== undefined &&
      (!Array.isArray(data.routes) ||
        data.routes.length !== 2 ||
        !data.routes.every((r: any, i: number) => r === null || (r && g.route(i, r.queue, r.zone))))
    )
      throw Error('非法自动路线')
    const { rhythm: r, tiers } = data
    if (
      !Array.isArray(tiers) ||
      tiers.length !== 3 ||
      !tiers.every(natural) ||
      !Array.isArray(r?.active) ||
      !r.active.every((v: unknown) => supported.some((t) => t === v)) ||
      effectSet(r.active).length !== r.active.length ||
      !natural(r.successes) ||
      !natural(r.stream) ||
      typeof r.insured !== 'boolean'
    )
      throw Error('非法成长状态')
    if (typeof data.draft !== 'boolean' || !natural(data.draftSeed)) throw Error('非法抽取状态')
    g.draft = data.draft
    g.draftSeed = data.draftSeed
    g.tiers = tiers
    Object.assign(g.rhythm, {
      active: r.active,
      insured: r.insured,
      successes: r.successes,
      stream: r.stream,
    })
    g.fine = data.schemaVersion === 2
    g.buildings.forEach((b, i) => {
      if (i >= data.sites.length) {
        if (g.fine) b.migrateWork()
        return
      }
      const site = data.sites[i]
      if (g.fine && site?.topK?.length === workRules.units) b.migrateWork()
      else if (g.fine && !['up', 'down', 'land'].includes(site?.phase)) throw Error('施工版本不匹配')
      b.restoreState(site)
    })
    // Old saves have no receipts. Never generate new opportunities from delivered sites on restore.
    for (const key of ['talentClaims', 'relicClaims'] as const) {
      const records = data[key] === undefined ? [] : data[key]
      const visitedSites = new Set<number>()
      if (!Array.isArray(records) || records.length > g.buildings.length) throw Error('非法奖励记录')
      for (const { id, site, result, roll, seen } of records) {
        const b = g.buildings[site]
        if (!natural(site) || !b?.delivered || visitedSites.has(site)) throw Error('非法奖励来源')
        visitedSites.add(site)
        if (key === 'talentClaims') {
          if (
            !g.draft ||
            b.pendingChoice ||
            id !== 'choice/' + g.run + '/' + site ||
            (result !== null &&
              (!candidates.includes(result) ||
                !g.rhythm.active.includes(result) ||
                g.talentClaims.some((r) => r.result === result)))
          )
            throw Error('非法天赋领取')
          g.talentClaims.push({ id, site, result })
        } else {
          if (
            id !== 'relic/' + g.run + '/' + site ||
            roll !== g.relicRoll(site) ||
            relicSource[site] !== result ||
            !g.collection.includes(result)
          )
            throw Error('非法遗物领取')
          if (seen !== undefined && typeof seen !== 'boolean') throw Error('非法开盒记录')
          g.relicClaims.push({ id, site, result, roll, seen })
        }
      }
    }
    if (data.offers !== undefined) {
      if (!data.offers || typeof data.offers !== 'object' || Array.isArray(data.offers))
        throw Error('非法天赋快照')
      for (const [id, list] of Object.entries(data.offers)) {
        if (
          String(+id) !== id ||
          !g.buildings[+id]?.pendingChoice ||
          !Array.isArray(list) ||
          list.length > 3 ||
          new Set(list).size !== list.length ||
          !list.every((t) => candidates.includes(t)) ||
          !list.some((t) => compatible(t, g.rhythm.active))
        )
          throw Error('非法候选')
        g.offers[+id] = list
      }
    }
    for (const b of g.buildings) if (b.pendingChoice) g.choices(b.spec.id)
    if (
      !g.current.unlocked ||
      (crew !== null && !g.buildings[crew].unlocked) ||
      g.buildings.some((b) => !b.unlocked && (b.delivered || b.flightId > 0)) ||
      !Array.isArray(g.teams) ||
      g.teams.length !== 2 ||
      g.crew !== crew ||
      g.teams.some(
        (t, i) =>
          t.id !== i ||
          !natural(t.policy) ||
          t.policy > 3 ||
          !Number.isFinite(t.ready) ||
          t.ready < 0 ||
          (i >= g.teamCount && (t.target !== null || t.policy || g.running(i))) ||
          g.buildings.filter((b) => b.autoFlight && b.operator === i).length > 1 ||
          (t.target !== null &&
            (!natural(t.target) ||
              !g.buildings[t.target]?.unlocked ||
              g.buildings[t.target].delivered ||
              g.teamAt(t.target) !== t ||
              (g.buildings[t.target].autoFlight && g.buildings[t.target].operator !== i))),
      ) ||
      (crew !== null &&
        (g.buildings[crew].delivered ||
          !g.crewUnlocked ||
          ['drag', 'land', 'rebound'].includes(g.buildings[crew].phase)))
    )
      throw Error('非法施工队状态')
    for (const key of ['cooperation', 'cooperationPaid'] as const) {
      if (data[key] !== undefined && typeof data[key] !== 'boolean') throw Error('协作记录无效')
      g[key] = data[key] ?? false
    }
    if (g.cooperationPaid && !g.authorized('cooperation')) throw Error('协作未解锁')
    if (data.controls !== undefined) {
      for (const key of Object.keys(g.controls) as (keyof Game['controls'])[]) {
        const value = data.controls?.[key]
        if (typeof value !== 'boolean') throw Error('调度开关无效')
        g.controls[key] = value
      }
      if (
        typeof data.supply !== 'boolean' ||
        !natural(data.assisted) ||
        (data.supply && (!g.controls.support || !g.authorized('support')))
      )
        throw Error('支援记录无效')
      g.supply = data.supply
      g.assisted = data.assisted
    }
    g.plannedStop = data.plannedStop ?? 0
    if (!natural(g.plannedStop) || g.plannedStop > 4) throw Error('停工计划无效')
    // Older saves could retain a stop after the final manual delivery.
    if (g.buildings[beaconId]?.delivered) g.plannedStop = 0
    if (g.plannedStop && !g.teamAt(beaconId)) throw Error('停工计划无效')
    if (data.investment && !g.invest(data.investment.skill, data.investment.keep, data.investment.backup))
      throw Error('投资配置无效')
    if (data.preparing && (!g.prepare() || !g.equip(data.preparing))) throw Error('准备状态无效')
    return g
  }
  stageDone(i: number) {
    return regions[i]?.required.every((id) => this.buildings[id]?.delivered) ?? false
  }
  get milestones() {
    return regions.filter((_, i) => this.stageDone(i)).map((r) => r.key)
  }
  get keys() {
    return districtKeys.filter((_, i) => this.buildings[i]?.delivered)
  }
  get businessOpen() {
    return this.buildings.length >= 4 && this.buildings[0].delivered && this.buildings[1].delivered
  }
  get district() {
    return regions[siteGeometry[this.selected].regionId].sites[0]
  }
  get sites() {
    return regions[siteGeometry[this.selected].regionId].spatial
      .map((id) => this.buildings[id])
      .filter(Boolean)
  }
  // In-flight, crew-owned, pending choice and operating sites each have a free handover.
  canActivelyProgress() {
    return this.buildings.some(
      (b) =>
        b.unlocked &&
        (!b.pendingChoice || this.choices(b.spec.id).length > 0) &&
        (!b.delivered || rules.recoveryCoins > 0),
    )
  }
  get current() {
    return this.buildings[this.selected]
  }
  select(index: number) {
    if (this.notifying || !Number.isInteger(index) || !this.buildings[index]?.unlocked) return false
    this.cancel()
    this.selected = index
    this.view = 'L1'
    return true
  }
  overview() {
    if (this.notifying) return
    this.cancel()
    this.view = 'L2'
  }
  investment = { skill: -1, keep: 0, backup: -1 }
  lastPurchase?: { skill: number; price: number; at: number }
  get canInvest() {
    return this.authorized('invest')
  }
  invest(skill: number, keep: number, backup = this.investment.backup) {
    if (
      this.notifying ||
      !natural(keep) ||
      !Number.isInteger(backup) ||
      backup < -1 ||
      backup >= this.levels.length ||
      !Number.isInteger(skill) ||
      skill < -1 ||
      skill >= this.levels.length ||
      (skill !== -1 && !this.canInvest)
    )
      return false
    this.investment = { skill, keep, backup: skill < 0 || backup === skill ? -1 : backup }
    return true
  }
  settleInvestment() {
    const { skill, backup } = this.investment
    if (skill < 0 || !this.canInvest) return false
    for (const i of [skill, backup]) {
      if (i < 0) continue
      const price = this.cost(i)
      if (this.coins - this.protectedCoins >= price && this.buy(i)) {
        this.lastPurchase = { skill: i, price, at: this.time }
        return true
      }
    }
    return false
  }
  cost(i: number) {
    return upgrades[i]?.price(this, this.levels[i]) ?? Infinity
  }
  cap(i: number): number {
    return upgrades[i]?.limit(this) ?? 0
  }
  buy(i: number) {
    if (this.notifying || !Number.isInteger(i) || !upgrades[i]) return false
    const { price, reason } = quote(this, i)
    if (reason) return false
    this.coins -= price
    this.levels[i]++
    this.notify({ kind: 'upgrade', index: this.selected, floor: 0, amount: i, price })
    return true
  }
  begin() {
    return !this.notifying && this.view === 'L1' && this.current.begin()
  }
  drag(ratio: number) {
    if (!this.notifying) this.current.drag(ratio)
  }
  cancel() {
    if (!this.notifying) this.current.cancel()
  }
  release() {
    return !this.notifying && this.view === 'L1' && this.current.release()
  }
  tap() {
    return !this.notifying && this.view === 'L1' && this.current.tap()
  }
  tick(dt: number) {
    if (!(dt > 0) || !Number.isFinite(dt)) return
    if (this.notifying) return
    const end = this.time + dt
    if (!Number.isFinite(end) || end > Number.MAX_SAFE_INTEGER) throw RangeError('时钟越界')
    // Split on either team's next release or contact, even off camera.
    while (this.time < end) {
      let step = end - this.time
      for (const t of this.teams) {
        this.dispatch(t.id)
        const b = t.target === null ? undefined : this.buildings[t.target]
        if (b?.phase === 'idle' && !this.running(t.id)) {
          if (t.ready <= this.time + epsilon) b.startAuto()
          else step = Math.min(step, t.ready - this.time)
        }
      }
      for (const b of this.buildings)
        if ((b.phase === 'up' || b.phase === 'down') && b.timeToLand > 0) step = Math.min(step, b.timeToLand)
      if (!(step > 0) || this.time + step === this.time) throw Error('施工时钟无法前进')
      // Most ticks have no handover. Allocate a list only when a flight actually ends.
      let completed: Building[] | undefined
      for (const b of this.buildings) {
        const active = b.autoFlight
        b.tick(step)
        if (active && !b.autoFlight) (completed ??= []).push(b)
      }
      this.time += step
      if (completed)
        for (const b of completed) {
          if (b.spec.id === beaconId && this.plannedStop && b.progress * 4 >= this.plannedStop)
            this.assign(null, b.operator)
          this.settleInvestment()
          const t = this.teams[b.operator]
          t.ready = this.time + (b.autoHit && t.target === b.spec.id ? rules.reboundSeconds : this.delay)
        }
      for (const t of this.teams) {
        if (t.target === null || !this.buildings[t.target].delivered) continue
        // A manual delivery can finish before the assigned team takes control.
        if (t.target === beaconId) this.plannedStop = 0
        t.target = null
      }
    }
  }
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
  sweepPlan: {
    at: number
    flightId: number
    target: number
    upTime: number
    width: number
    ground: number
  } | null = null
  get sweepAge() {
    return this.sweepPlan ? this.game.time - this.sweepPlan.at : Infinity
  }
  delivering = false
  delivered = false
  pendingChoice = false
  launchSource: LaunchSource = 'manual'
  operator = 0
  manualPriority = false
  autoHit = false
  autoGrowth = 0
  autoRate: number = rules.crewRate
  autoFlight = false
  litCount = 0
  private swept = 0
  private launchTime = 0
  private now = 0
  get accepted() {
    return this.pendingTap
  }
  get contactRatio() {
    return this.reboundAge / rules.reboundSeconds
  }
  get autoCharge() {
    if (!this.auto || this.phase !== 'idle' || this.game.running(this.game.teamAt(this.spec.id)!.id)) return 0
    return normalize(1 - (this.game.teamAt(this.spec.id)!.ready - this.game.time) / 0.16)
  }
  startAuto() {
    if (!this.auto || this.phase !== 'idle' || this.delivered) return
    this.operator = this.game.teamAt(this.spec.id)!.id
    this.autoHit = false
    this.launch(rules.crewPower, 'auto')
  }

  private operationAge = 0
  service = { from: 0, to: 0, wait: 0, duration: 0, trip: 0, manual: false }
  requestBase() {
    if (!this.delivered || this.pendingChoice || this.phase !== 'idle') return
    const s = this.service
    s.manual = true
    if (this.operationAge <= s.wait) {
      s.duration = 0
      s.to = s.from
      this.operationAge = 0
    }
  }
  private growth = 0
  profile?: MotionProfile
  flightId = 0
  v = 0
  a = 0
  get flightSeconds() {
    return this.profile?.duration ?? 0
  }
  private gain = 0
  private bonusRanks = [0, 0, 0]
  private unit = 1
  get region() {
    return siteGeometry[this.spec.id].regionId
  }
  private multiplier = 1
  private baseline: number[]
  private reached = 0
  private cursor = 0
  // A prefix of saturated floors. Derive both passes from one fixed-point sum.
  private transit = { carry: 0, start: 0, rate: 0, limit: 0, up: 0, down: 0 }
  // Whole percentages use integer products, without changing legacy in-flight rounding.
  private descending(total: number) {
    if (this.topK.length === workRules.units && this.share === 0.35)
      return Math.floor(total / 20) * 7 + Math.floor(((total % 20) * 7) / 20)
    return Math.floor(total * this.share)
  }
  private passage(y: number, down: boolean) {
    const t = this.transit
    if (!t.limit) return
    const bins = Math.min(t.limit, this.spec.floors > 4096 ? 4 : t.limit)
    const boundary = (i: number) => Math.floor((t.limit * i) / bins)
    const sum = (i: number) => Math.floor((t.start + t.rate * boundary(i)) / 10000)
    while (down ? t.down > 0 : t.up < bins) {
      const i = down ? t.down : t.up + 1
      if (down ? y > boundary(i - 1) + epsilon : y < boundary(i)) break
      const total = sum(i) - sum(i - 1)
      const reserved = this.descending(sum(i)) - this.descending(sum(i - 1))
      const amount = down ? reserved : total - reserved
      const floor = down ? boundary(i - 1) + 1 : boundary(i)
      if (down) {
        if (this.delivering) this.light(floor - 1)
        t.down--
      } else {
        t.up++
        t.carry = (t.start + t.rate * floor) % 10000
      }
      const source = down ? 'passDown' : 'passUp'
      if (amount) this.credit(source, amount, floor)
      else this.emit('cross', floor, 0, source)
    }
  }
  private reserve: { floor: number; amount: number }[] = []
  private gross = 0
  private share = 0
  window: number[] = [
    rules.previewSeconds,
    rules.armBefore,
    rules.earlyWindow,
    rules.lateWindow,
    rules.armAfter,
  ]
  attempt: 'late' | 'ready' | 'early' | 'accepted' | 'expired' = 'ready'
  private pendingTap = false
  private reboundAge = 0

  constructor(
    readonly spec: BuildingSpec,
    private readonly game: Game,
    private readonly random: () => number,
  ) {
    this.topK = [...spec.initialTopK]
    this.baseline = this.topK
  }
  // Keep a legacy flight intact through descent and its single QTE decision.
  // At a transaction boundary, expanding each prefix preserves every floor ratio.
  migrateWork() {
    if (
      !this.game.fineWork ||
      this.topK.length === workRules.units ||
      this.phase === 'up' ||
      this.phase === 'down' ||
      this.phase === 'land'
    )
      return
    const repeats = workRules.units / this.topK.length
    const expand = (v: number[]) => v.flatMap((h) => Array<number>(repeats).fill(h))
    this.topK = expand(this.topK)
    this.baseline = expand(this.baseline)
    this.cursor *= repeats
  }
  // Cumulative ceiling in fifths. A first partial payment advances <1 coin;
  // the next work units repay it. Never reset at a flight or a frame boundary.
  private workCarry = 4
  private work = 1
  private speedLevel = 1
  snapshot() {
    const {
      y,
      earnedCoins,
      combo,
      topK,
      flightAge,
      releaseCharge,
      flightTarget,
      delivering,
      delivered,
      launchSource,
      autoFlight,
      litCount,
      swept,
      launchTime,
      now,
      operationAge,
      growth,
      flightId,
      v,
      a,
      gain,
      multiplier,
      baseline,
      reached,
      cursor,
      gross,
      share,
      pendingTap,
      reboundAge,
      speedLevel,
    } = this
    return {
      sweepPlan: this.sweepPlan,
      manualPriority: this.manualPriority,
      operator: this.operator,
      autoHit: this.autoHit,
      autoGrowth: this.autoGrowth,
      autoRate: this.autoRate,
      workCarry: this.workCarry,
      work: this.work,
      service: this.service,
      bonusRanks: this.bonusRanks,
      unit: this.unit,
      transit: this.transit,
      reserve: this.reserve,
      window: this.window,
      attempt: this.attempt,
      pendingChoice: this.pendingChoice,
      siteId: this.spec.id,
      floors: this.spec.floors,
      phase: this.phase === 'drag' ? 'idle' : this.phase,
      landingAge: Number.isFinite(this.landingAge) ? this.landingAge : null,
      y,
      earnedCoins,
      combo,
      topK,
      flightAge,
      releaseCharge,
      flightTarget,
      delivering,
      delivered,
      launchSource,
      autoFlight,
      litCount,
      swept,
      launchTime,
      now,
      operationAge,
      growth,
      flightId,
      v,
      a,
      gain,
      multiplier,
      baseline,
      reached,
      cursor,
      gross,
      share,
      pendingTap,
      reboundAge,
      speedLevel,
    }
  }
  restoreState(d: ReturnType<Building['snapshot']>) {
    if (d.siteId === undefined) d.siteId = this.spec.id
    if (d.siteId !== this.spec.id) throw Error('建筑编号无效')
    d.sweepPlan ??= null
    if (d.sweepPlan !== null) {
      const p = d.sweepPlan
      if (
        !p ||
        !natural(p.target) ||
        !p.target ||
        p.target > this.spec.floors ||
        !Number.isFinite(p.at) ||
        p.at < 0 ||
        p.at > this.game.time + epsilon ||
        !Number.isFinite(p.upTime) ||
        p.upTime <= 0 ||
        p.width !== shaftWidth ||
        p.ground !== siteGeometry[this.spec.id].y ||
        p.flightId !== d.flightId + Number(d.pendingTap || d.phase === 'rebound')
      )
        throw Error('回弹计划无效')
    }
    d.manualPriority ??= false
    d.operator ??= 0
    d.autoHit ??= false
    d.autoGrowth ??= d.growth
    d.autoRate ??= rules.crewRate
    if (![0, 1].includes(d.operator) || d.autoRate >= 1) throw Error('非法队伍参数')
    if (d.workCarry === undefined && this.topK.length === 4) d.workCarry = 4
    if (!natural(d.workCarry) || d.workCarry >= 5) throw Error('非法施工余数')
    d.work ??= 1
    if (!natural(d.work) || !d.work || d.work > workRules.perFlight) throw Error('非法施工量')
    if (!d.service) {
      d.service = this.service
      d.operationAge = (d.operationAge / rules.operationSeconds) * 3
    }
    if (
      !['from', 'to', 'wait', 'duration', 'trip'].every((k) => {
        const value = d.service[k as keyof typeof d.service]
        return typeof value === 'number' && Number.isFinite(value) && value >= 0
      }) ||
      d.service.to > this.spec.floors ||
      d.service.from > this.spec.floors ||
      typeof d.service.manual !== 'boolean'
    )
      throw Error('非法运营计划')
    d.bonusRanks ??= [0, 0, 0]
    if (
      !Array.isArray(d.bonusRanks) ||
      d.bonusRanks.length !== 3 ||
      d.bonusRanks.some((v) => !natural(v) || v >= candidateLimit)
    )
      throw Error('飞行技能快照非法')
    d.unit ??= 1
    // Previous CBD saves keep the actual launch unit through descent and delivery.
    const oldBusiness = this.region === 1 && d.unit === (this.game.curve === 'steep' ? 5 : 4)
    if (!oldBusiness && d.unit !== 1 && d.unit !== this.game.prices.construction[this.region])
      throw Error('阶段倍率无效')
    d.transit ??= this.transit
    const t = d.transit
    if (
      !t ||
      ![t.carry, t.start, t.rate, t.limit, t.up, t.down].every(natural) ||
      t.carry >= 10000 ||
      t.start >= 10000 ||
      t.rate > 1e7 ||
      t.limit > d.flightTarget ||
      t.limit > d.baseline[0] ||
      Math.max(t.up, t.down) > Math.min(t.limit, this.spec.floors > 4096 ? 4 : t.limit)
    )
      throw Error('通行账本无效')
    d.reserve ??= []
    if (
      !Array.isArray(d.reserve) ||
      d.reserve.length > 16384 ||
      d.reserve.some(
        (r, i) =>
          !natural(r.amount) ||
          !natural(r.floor) ||
          !r.floor ||
          r.floor > d.flightTarget ||
          (i && r.floor < d.reserve[i - 1].floor),
      )
    )
      throw Error('非法下降预留')
    if (
      (d.phase === 'up' || d.phase === 'down') &&
      d.reserve.reduce((sum, r) => sum + r.amount, d.earnedCoins) >
        (d.autoFlight ? Math.floor(d.gross * d.autoRate) : d.gross)
    )
      throw Error('在途收入超过施工总额')
    d.window ??= this.window
    const [p, a, h, l, e] = d.window
    if (
      d.window.length !== 5 ||
      !d.window.every(Number.isFinite) ||
      !(p >= a && a > h && h >= 0 && l >= 0 && l < e)
    )
      throw Error('判定时间非法')
    d.attempt ??= d.pendingTap ? 'accepted' : 'ready'
    if (!['late', 'ready', 'early', 'accepted', 'expired'].includes(d.attempt)) throw Error('非法判定')
    const n = this.spec.floors
    const sorted = (v: number[]) =>
      Array.isArray(v) &&
      v.length === this.topK.length &&
      v.every((x, i) => natural(x) && x <= n && (!i || v[i - 1] <= x))
    const shape = this.snapshot()
    const flight = d.phase === 'up' || d.phase === 'down'
    if (
      (d.pendingChoice && (!d.delivered || !this.game.draft)) ||
      Object.keys(d).length !== Object.keys(shape).length ||
      Object.entries(shape).some(([k, t]) => {
        const x = d[k as keyof typeof shape]
        if (k === 'landingAge') return x !== null && (typeof x !== 'number' || !Number.isFinite(x) || x < 0)
        return (
          typeof x !== typeof t ||
          (typeof x === 'number' &&
            (!Number.isFinite(x) ||
              Math.abs(x) > Number.MAX_SAFE_INTEGER ||
              (x < 0 && !['v', 'a'].includes(k))))
        )
      }) ||
      d.floors !== n ||
      !sorted(d.topK) ||
      !sorted(d.baseline) ||
      !['idle', 'up', 'down', 'land', 'rebound'].includes(d.phase) ||
      !['manual', 'qte', 'auto'].includes(d.launchSource) ||
      d.autoFlight !== (flight && d.launchSource === 'auto') ||
      (d.delivering && (d.phase !== 'down' || d.delivered)) ||
      (d.delivered && d.topK[0] !== n) ||
      ![
        d.earnedCoins,
        d.gross,
        d.combo,
        d.flightId,
        d.flightTarget,
        d.litCount,
        d.swept,
        d.reached,
        d.cursor,
        d.speedLevel,
      ].every(natural) ||
      d.reached > d.flightTarget ||
      d.flightTarget > n ||
      d.litCount > n ||
      d.cursor > d.topK.length ||
      d.swept !==
        Math.floor((d.litCount * Math.floor(this.spec.deliveryReward * d.unit * rules.sweepShare)) / n) ||
      (d.delivered && d.litCount !== n) ||
      (d.delivering && d.topK[0] !== n) ||
      (d.pendingChoice && !this.game.draftAvailable) ||
      (d.phase === 'land' && d.landingAge === null) ||
      (d.phase === 'rebound' && (!d.flightTarget || d.reboundAge >= rules.reboundSeconds)) ||
      d.operationAge > 10 ||
      d.speedLevel < 1 ||
      d.speedLevel > 100 ||
      d.share > 1 ||
      d.releaseCharge > 1 ||
      d.reboundAge > rules.reboundSeconds + epsilon ||
      (d.pendingTap && d.phase !== 'down')
    )
      throw Error('非法施工状态')
    const { siteId, floors, landingAge, ...state } = d
    const profile = d.flightTarget ? createProfile(d.flightTarget, d.speedLevel) : undefined
    if (flight && (!profile || d.flightAge >= profile.duration)) throw Error('非法飞行进度')
    Object.assign(this, state, { landingAge: landingAge ?? Infinity, profile })
  }
  get unlocked() {
    const { prerequisite } = siteGeometry[this.spec.id]
    if (prerequisite !== null) return this.game.stageDone(prerequisite)
    return this.spec.id === 0 || this.game.buildings[0].height >= rules.secondUnlockHeight
  }
  get auto() {
    return !!this.game.teamAt(this.spec.id)
  }
  get height() {
    return this.topK[this.topK.length - 1]
  }
  get progress() {
    return progress(this.topK, this.spec.floors)
  }
  get timeToLand() {
    return Math.max(0, this.flightSeconds - this.flightAge)
  }
  private get stats() {
    return this.statsAt(this.growth)
  }
  private statsAt(growth: number) {
    const stats = resolveStats(this.spec, this.game.levels, this.game.tiers, Math.floor(growth))
    if (this.game.tiers[0] >= (this.spec.minTier ?? 1))
      stats.power +=
        (this.game.levels[0] - 1) * (breakthroughs[this.game.breakthrough].power - rules.powerPerLevel)
    return applyGear(stats, this.game.equipped)
  }
  get crewPlan() {
    const done = this.game.completions
    const support = this.game.controls.support && this.game.supply && this.game.authorized('support')
    return {
      support,
      delay: this.game.delay,
      target: this.autoHeight,
      work: workBudget(this.topK.length, this.stats.work + Number(done >= automation.work)),
      rate: done >= automation.rate ? automation.advancedRate : rules.crewRate,
      growth:
        this.stats.gain *
          rules.crewGrowth *
          (1 + automation.growthPerPowerLevel * (this.game.levels[0] - 1)) +
        (support ? automation.supportGrowth : 0) +
        this.game.rhythm.amount('tandem', 'dispatch'),
    }
  }
  get autoHeight() {
    const power = applyGear(
      resolveStats(this.spec, this.game.levels, this.game.tiers, this.autoGrowth),
      this.game.equipped,
    ).power
    return Math.max(
      1,
      Math.min(Math.round(power * rules.crewPower), Math.floor(this.spec.floors * automation.cap)),
    )
  }
  get maxHeight() {
    return this.delivered ? this.spec.floors : Math.min(this.spec.floors, this.stats.power)
  }
  floorState(floor: number) {
    return workState(this.count(floor), this.topK.length)
  }
  count(floor: number) {
    return countAt(this.topK, floor)
  }

  private emit(kind: GameEvent['kind'], floor = 0, amount = 0, source?: Income) {
    let at = Math.max(this.now, this.game.time)
    if (this.profile) {
      if (source === 'floor' || source === 'passUp')
        at = this.launchTime + crossingTime(this.profile, floor, 'up')
      if (source === 'passDown' || source === 'sweep' || source === 'descent')
        at = this.launchTime + crossingTime(this.profile, floor - 1, 'down')
      if (kind === 'apex') at = this.launchTime + this.profile.upTime
    }
    this.game.notify({
      kind,
      index: this.spec.id,
      floor,
      amount,
      source,
      at,
      flightId: this.flightId,
      launchSource: this.launchSource,
      impact: this.profile?.impactSpeed,
    })
  }
  private credit(source: Income, amount: number, floor = 0) {
    if (amount <= 0) return
    if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(this.game.coins + amount))
      throw RangeError('金币超过安全范围')
    this.game.deposit(source, amount)
    if (source === 'floor' || source === 'descent' || source === 'landing') this.earnedCoins += amount
    this.emit('coin', floor, amount, source)
  }

  get decorationSeed() {
    return this.game.visualSeed ^ Math.imul(this.spec.id + 1, 0x45d9f3b)
  }
  spring = { held: false, pull: 0 }
  grabSpring() {
    if (this.auto || this.autoFlight || this.delivering || this.armed || !['up', 'down'].includes(this.phase))
      return false
    return (this.spring.held = true)
  }
  get doorsOpen() {
    return (
      this.delivered &&
      !this.pendingChoice &&
      this.phase === 'idle' &&
      this.service.duration > 0 &&
      this.operationAge < this.service.wait
    )
  }
  get serviceY() {
    const s = this.service
    if (!this.delivered || this.pendingChoice || this.phase !== 'idle' || !s.duration) return s.from
    return servicePosition(s.from, s.to, (this.operationAge - s.wait) / s.duration)
  }
  begin() {
    if (this.phase !== 'idle' || this.auto || this.serviceY > 0 || this.pendingChoice) return false
    if (this.delivered) {
      this.landingAge = 0
      this.operationAge = 0
      this.service = { from: 0, to: 0, trip: this.service.trip, manual: false, wait: 0, duration: 0 }
    }
    this.phase = 'drag'
    return true
  }
  drag(ratio: number) {
    if (this.phase === 'drag' && Number.isFinite(ratio)) this.charge = normalize(ratio)
  }
  cancel() {
    if (this.phase !== 'drag') return
    this.charge = 0
    this.phase = 'idle'
  }
  release() {
    if (this.phase !== 'drag') return false
    if (this.charge < rules.minCharge) {
      this.cancel()
      return false
    }
    this.launch(this.charge)
    return true
  }

  // 运动、成长及分成在发射时锁定，中途升级从下一趟生效。
  private launch(ratio: number, source: LaunchSource = 'manual') {
    this.launchTime = Math.max(this.now, this.game.time)
    this.launchSource = source
    this.autoFlight = source === 'auto'
    this.releaseCharge = ratio
    this.charge = 0
    if (source !== 'qte') this.sweepPlan = null
    this.flightTarget = this.sweepPlan?.target ?? Math.max(1, Math.round(this.maxHeight * ratio))
    const plan = this.autoFlight ? this.crewPlan : null
    if (plan) {
      if (plan.support) {
        this.game.supply = false
        this.game.assisted++
      }
      this.flightTarget = plan.target
      this.autoRate = plan.rate
    }
    this.work = workBudget(this.topK.length, plan?.work ?? this.stats.work)
    this.bonusRanks = (['yield', 'luck', 'chain'] as const).map((id) => rank(this.game, id))
    this.speedLevel = this.stats.speed
    this.profile = createProfile(this.flightTarget, this.speedLevel)
    this.flightId++
    this.v = this.profile.v0
    this.gain =
      plan?.growth ??
      (ratio >= rules.growthThreshold && !this.delivered
        ? breakthroughs[this.game.breakthrough].step * this.stats.gain
        : 0)
    const overflow = Math.min(rules.overflowCap, Math.max(1, (this.stats.power * ratio) / this.spec.floors))
    if (!this.delivered) this.unit = this.game.prices.construction[this.region]
    this.multiplier = overflow * (1 + Math.min(economy.comboCap, this.combo) * rules.comboStep)
    const limit = Math.min(this.topK[0], this.flightTarget),
      start = this.transit.carry
    const rate = Math.round(
      rules.coinsPerFloor *
        this.game.passPercent *
        100 *
        economy.pass[this.region] *
        (this.autoFlight ? this.autoRate : 1),
    )
    this.transit = {
      carry: start,
      start,
      rate,
      limit,
      up: 0,
      down: Math.min(limit, this.spec.floors > 4096 ? 4 : limit),
    }
    this.reserve = []
    this.share = normalize(this.game.landingShare)
    this.baseline = this.topK
    this.gross = this.earnedCoins = this.reached = this.cursor = this.flightAge = 0
    this.landingAge = Infinity
    this.pendingTap = false
    this.attempt = 'ready'
    this.phase = 'up'
    this.emit('launch', this.flightTarget)
  }

  get delta() {
    return this.phase === 'land' ? this.landingAge : -this.timeToLand
  }
  get eligible() {
    return (
      this.game.manualQte &&
      !this.auto &&
      !this.autoFlight &&
      !this.delivering &&
      (this.phase === 'land' || this.phase === 'down')
    )
  }
  get armed() {
    return this.eligible && this.attempt === 'ready' && this.delta >= -this.window[1] - epsilon
  }
  get qteOpen() {
    return this.armed && this.delta >= -this.window[2] - epsilon && this.delta <= this.window[3] + epsilon
  }
  get qteSoon() {
    return this.eligible && this.attempt === 'ready' && !this.qteOpen && this.delta >= -this.window[0]
  }
  tap() {
    return this.tryTap() === 'accepted'
  }
  tryTap() {
    if (!this.eligible) return 'outside'
    if (this.attempt !== 'ready') return 'spent'
    if (!this.armed) return 'outside'
    if (!this.qteOpen) {
      const reason = this.delta < 0 ? 'early' : 'late'
      this.fail(reason)
      return reason
    }
    const next = this.statsAt(this.growth + this.reboundGain(this.combo + 1))
    const ceiling = this.delivered ? this.spec.floors : Math.min(this.spec.floors, next.power)
    const target = Math.max(1, Math.round(ceiling * normalize(this.releaseCharge + rules.reboundBoost)))
    this.sweepPlan = {
      flightId: this.flightId + 1,
      at: this.game.time,
      target,
      upTime: createProfile(target, next.speed).upTime,
      width: shaftWidth,
      ground: siteGeometry[this.spec.id].y,
    }
    this.attempt = 'accepted'
    this.emit('accepted')
    if (this.phase === 'down') this.pendingTap = true
    else this.rebound()
    return 'accepted'
  }
  private fail(reason: 'late' | 'early' | 'expired') {
    this.attempt = reason
    if (!this.game.rhythm.protect(this.combo)) this.combo = 0
    this.emit('miss')
  }
  private reboundGain(combo: number) {
    if (this.delivered || this.flightTarget <= 1) return 0
    return (
      rules.breakthrough + (combo % talentTuning.chain === 0 ? this.game.rhythm.amount('momentum', 'hit') : 0)
    )
  }
  private rebound() {
    this.pendingTap = false
    this.phase = 'rebound'
    this.reboundAge = 0
    this.combo++
    this.growth += this.reboundGain(this.combo)
    // Extra prefixes have neither a coin roll nor recursive triggers. A newly
    // saturated roof receives its sweep on the guaranteed rebound descent.
    const extra = workBudget(this.topK.length, this.game.rhythm.hit(), this.work)
    if (extra && !this.delivered) {
      const before = this.progress
      this.topK = insertTopK(this.topK, this.flightTarget, extra)
      this.game.surprise.earn(before, this.progress, this.spec.id)
    }
    this.migrateWork()
    this.emit('combo', 0, this.combo)
    this.credit(
      'combo',
      this.delivered
        ? rules.deliveredComboCoins
        : (rules.bonusCoins + delta('chain', this.bonusRanks[2])) *
            Math.min(this.combo, economy.comboCap) *
            this.unit,
    )
  }

  private cover(covered: number) {
    if (covered <= this.reached) return
    this.passage(covered, false)
    // 上升中的施工快照总从发射前的 Top-K 推导，不会累计同一趟的预览。
    this.topK = insertTopK(this.baseline, covered, this.work)
    const k = this.baseline.length
    // 饱和层整段跳过。游标跨越每个边界至多一次，每个有效楼层仍独立抽取额外金币。
    let first = Math.max(this.reached, this.baseline[0]) + 1
    // 常规楼仍逐层入账。压力场景仅在同帧同施工区间合并，逐层保留原随机序列。
    while (first <= covered) {
      while (this.cursor < k && this.baseline[this.cursor] < first) this.cursor++
      const last = this.spec.floors > 4096 ? Math.min(covered, this.baseline[this.cursor] ?? covered) : first
      // One contact per real construction crossing, even with fractional income.
      // Stress worlds keep their interval-only presentation.
      if (k === workRules.units && this.spec.floors <= 4096) {
        const unit = k / workRules.stages
        const before = k - this.cursor
        const stage =
          Math.floor((before + Math.min(this.work, this.cursor)) / unit) > Math.floor(before / unit)
        this.emit('work', last, stage ? 2 : 1)
      }
      for (let pass = 0; pass < Math.min(this.work, this.cursor); pass++) {
        const base = Math.ceil(
          ((rules.coinsPerFloor + delta('yield', this.bonusRanks[0])) * (this.cursor - pass)) / k,
        )
        const previous = this.autoFlight ? Math.floor(this.gross * this.autoRate) : this.gross
        const scale = k / workRules.stages
        const fixed =
          (this.workCarry % scale) + (last - first + 1) * Math.round(base * this.multiplier) * this.unit
        this.gross += Math.floor(fixed / scale)
        if (scale > 1) this.workCarry = fixed % scale
        // One original roll on entering each fifth-unit block. At most one such
        // boundary per floor per new flight, preserving traversal order under batching.
        if ((this.cursor - pass) % scale === 0)
          for (let f = first; f <= last; f++)
            this.gross +=
              Number(this.random() < rules.extraChance + delta('luck', this.bonusRanks[1])) * this.unit
        const total = this.autoFlight ? Math.floor(this.gross * this.autoRate) : this.gross
        const amount = this.descending(total) - this.descending(previous)
        if (amount && this.spec.floors <= 4096) this.reserve.push({ floor: last, amount })
        this.credit('floor', total - this.descending(total) - this.earnedCoins, last)
      }
      first = last + 1
    }
    this.reached = covered
  }

  private advanceFlight(dt: number) {
    if (!this.spring.held) this.spring.pull *= Math.exp(-32 * dt)
    this.flightAge += dt
    if (this.timeToLand <= epsilon) this.flightAge = this.flightSeconds
    const state = sample(this.profile!, this.flightAge)
    this.y = state.y
    this.v = state.v
    this.a = state.a
    if (this.phase === 'up') {
      const falling = this.flightAge + epsilon >= this.profile!.upTime
      this.cover(falling ? this.flightTarget : Math.floor(this.y + epsilon))
      if (!falling) return
      if (this.spec.floors > 4096) {
        const amount =
          (this.autoFlight ? Math.floor(this.gross * this.autoRate) : this.gross) - this.earnedCoins
        for (let i = 1; i <= 4; i++)
          this.reserve.push({
            floor: Math.ceil((i * this.flightTarget) / 4),
            amount: Math.floor((i * amount) / 4) - Math.floor(((i - 1) * amount) / 4),
          })
      }
      this.phase = 'down'
      if (this.autoFlight) this.autoGrowth = Math.min(this.spec.floors, this.autoGrowth + this.gain)
      else this.growth += this.gain
      this.delivering = !this.delivered && this.topK[0] === this.spec.floors
      if (
        this.autoFlight &&
        !this.delivering &&
        this.game.controls.breakthrough &&
        this.game.authorized('autoBreak')
      ) {
        const roll = Math.imul(this.decorationSeed ^ Math.imul(this.flightId, 0x9e3779b9), 0x45d9f3b) >>> 0
        this.autoHit = roll / 2 ** 32 < automation.chance
        if (this.autoHit)
          this.autoGrowth = Math.min(this.spec.floors, this.autoGrowth + automation.autoBreakthrough)
      }
      this.game.surprise.earn(progress(this.baseline, this.spec.floors), this.progress, this.spec.id)
      this.emit('apex', this.flightTarget, this.height - this.baseline.at(-1)!)
    }
    while (this.reserve.length && this.reserve.at(-1)!.floor - 1 >= this.y - epsilon) {
      const r = this.reserve.pop()!
      if (this.delivering) this.light(r.floor - 1)
      this.credit('descent', r.amount, r.floor)
    }
    this.passage(this.y, true)
    if (this.delivering) this.light()
    if (this.timeToLand > 0) return
    this.spring = { held: false, pull: 0 }
    this.phase = 'land'
    this.landingAge = 0
    this.emit('land')
    if (this.delivered && this.launchSource === 'manual' && this.flightTarget === this.spec.floors)
      this.credit(
        'recovery',
        rules.recoveryCoins -
          Math.floor((this.transit.start + this.transit.rate * this.transit.limit) / 10000),
      )
    this.v = this.a = 0
    this.credit(
      'landing',
      (this.autoFlight ? Math.floor(this.gross * this.autoRate) : this.gross) - this.earnedCoins,
    )
    if (this.autoFlight) {
      this.autoFlight = false
      this.phase = 'idle'
    }
    if (this.delivering) {
      this.delivering = false
      this.delivered = true
      if (this.game.businessOpen) this.game.tiers = this.game.tiers.map((t) => Math.max(t, 2))
      this.pendingChoice = this.game.draft && this.game.draftAvailable
      if (this.pendingChoice) this.pendingChoice = this.game.prepareOffer(this.spec.id)
      this.phase = 'idle'
      this.combo = 0
      this.credit('delivery', this.spec.deliveryReward * this.unit - this.swept)
      this.emit('delivery', 0, this.spec.deliveryReward * this.unit)
      if (this.game.rhythm.amount('relay', 'delivery')) {
        const next = this.game.buildings.find((b) => b.unlocked && !b.delivered && !b.delivering)
        if (next) next.growth += this.game.rhythm.amount('relay', 'delivery')
      }
      this.game.delivered(this.spec)
    } else if (this.pendingTap) this.rebound()

    if (this.auto && !this.autoFlight) {
      this.sweepPlan = null
      this.phase = 'idle'
      this.combo = 0
    }
    this.migrateWork()
  }

  private light(y = this.y) {
    const n = this.spec.floors,
      budget = Math.floor(this.spec.deliveryReward * this.unit * rules.sweepShare)
    const count = Math.min(n, Math.floor(n - y + epsilon))
    // Skip zero-value groups on virtual towers, without allocating a per-floor ledger.
    while (this.litCount < count) {
      const end = budget ? Math.min(count, Math.ceil(((this.swept + 1) * n) / budget)) : count
      this.litCount = Math.max(this.litCount + 1, end)
      const due = Math.floor((this.litCount * budget) / n)
      const delta = due - this.swept
      this.swept = due
      this.credit('sweep', delta, n - this.litCount + 1)
    }
  }

  private operate(dt: number) {
    const s = this.service,
      n = this.spec.floors
    while (dt > 0) {
      if (!s.duration) {
        if (s.manual && s.from === 0) return
        const x = Math.imul(this.decorationSeed ^ Math.imul(s.trip + 1, 2654435761), 0x45d9f3b) >>> 0
        s.to = s.manual || s.trip % 4 === 3 ? 0 : 1 + (x % Math.max(1, n - 1))
        // Commercial shuttles alternate the lobby and a public concourse.
        const family = siteGeometry[this.spec.id].family
        if (!s.manual && family === 'summit') s.to = ((s.trip + 1) % (Math.floor(n / 12) + 1)) * 12
        if (!s.manual && family === 'relay') s.to = s.from ? 0 : 11 * (1 + (x % Math.floor(n / 11)))
        if (!s.manual && family === 'dock') s.to = s.from ? 0 : 6 * (1 + (x % Math.floor(n / 6)))
        if (!s.manual && family === 'beacon') s.to = ((s.trip + 1) % (Math.floor(n / 8) + 1)) * 8
        if (!s.manual && family === 'mine') s.to = s.from ? 0 : 4 * (1 + (x % Math.floor(n / 4)))
        if (!s.manual && family === 'habitat') s.to = s.to ? 5 * Math.ceil(s.to / 5) : s.from ? 0 : 5
        if (!s.manual && family === 'commerce') s.to = s.from ? 0 : 1 + 5 * (x % Math.ceil(n / 5))
        if (!s.manual && family === 'office' && s.to % 8 === 0 && s.to > 0) s.to--
        if (s.to === s.from) s.to = s.from ? 0 : 1
        s.wait = s.manual
          ? 0.15
          : 1.7 + ((x >>> 16) / 65536) * 1.9 - this.game.rhythm.amount('express', 'dwell')
        s.duration = s.manual ? 1.05 : 1.4 + 1.8 * Math.sqrt(Math.abs(s.to - s.from) / n)
      }
      const left = s.wait + s.duration - this.operationAge
      if (dt + epsilon < left) {
        this.operationAge += dt
        return
      }
      dt -= left
      this.now += left
      this.operationAge = 0
      s.from = s.to
      s.duration = 0
      s.trip++
      if (
        !s.manual &&
        this.game.controls.support &&
        this.game.authorized('support') &&
        !this.game.buildings[beaconId]?.delivered
      )
        this.game.supply = true
      const bonus =
        this.spec.id === beaconId && !this.game.cooperationPaid && this.game.authorized('cooperation')
      if (bonus) this.game.cooperationPaid = true
      const arrival = !s.manual && s.from === 0 ? this.game.rhythm.amount('depot', 'return') : 0
      this.credit('operation', (bonus ? 2 : 1) + effect(this.game, 'service') + arrival, s.from)
    }
  }

  // 同一帧可能跨过触底、回弹和下一趟起飞，余时不能舍弃。
  tick(dt: number) {
    this.now = this.game.time

    while (dt > 0) {
      if (this.phase === 'up' || this.phase === 'down') {
        const step = Math.min(dt, this.timeToLand)

        this.now += step
        this.advanceFlight(step)
        dt -= step
      } else if (this.phase === 'rebound') {
        const step = Math.min(dt, rules.reboundSeconds - this.reboundAge)
        this.landingAge += step
        this.now += step
        this.reboundAge += step
        if (this.reboundAge + epsilon >= rules.reboundSeconds)
          this.launch(normalize(this.releaseCharge + rules.reboundBoost), 'qte')
        dt -= step
      } else {
        if (this.phase === 'idle' && this.delivered && !this.pendingChoice) this.operate(dt)
        this.landingAge += dt
        if (this.phase === 'land' && this.landingAge > this.window[4] + epsilon) {
          if (this.attempt === 'ready') this.fail('expired')
          this.phase = 'idle'
          this.migrateWork()
        }
        return
      }
    }
  }
}
