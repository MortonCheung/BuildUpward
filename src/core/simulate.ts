// 无渲染策略模拟：直接驱动真实 Game，用于发现主线不可达/经济死锁，不是真人平衡结论。
import { Game } from './game'
import { STAGES } from './content'

export interface SimOptions {
  profile?: string
  seed?: number
  maxSeconds?: number
  qteRate?: number
  buy?: boolean
  automate?: boolean
  repay?: boolean
  strategy?: 'balanced' | 'growth' | 'auto' | 'wait'
  verbose?: boolean
}

export interface SimResult {
  game: Game
  seconds: number
  stage: number
  deliveries: number
  fake: boolean
  trueEnding: boolean
  debt: number
  coins: number
  stuck: string
  log: string[]
  perStage: number[]
}

export function simulate(opts: SimOptions = {}): SimResult {
  const g = new Game({ profile: opts.profile ?? 'preview', seed: opts.seed ?? 1 })
  const maxSeconds = opts.maxSeconds ?? 2400
  const qteRate = opts.qteRate ?? 0.85
  const log: string[] = []
  const perStage = STAGES.map(() => -1)
  let stuck = ''
  let lastDelivery = 0
  let rngState = opts.seed ?? 1
  const rnd = () => ((rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0) / 4294967296)
  const wanted = opts.strategy === 'growth' ? ['growth', 'power', 'coin', 'speed', 'autoGrowth', 'autoRate']
    : opts.strategy === 'auto' ? ['autoRate', 'autoGrowth', 'power', 'growth', 'coin']
      : ['power', 'growth', 'coin', 'autoRate', 'autoGrowth', 'qte', 'speed', 'operation', 'luck', 'efficiency']

  function requiredRemaining(stage: number) {
    return g.buildings.filter(b => b.def.stage === stage && b.def.required && !b.delivered)
  }
  function chooseNext() {
    // 优先当前阶段必经；当前阶段清空后若下一阶段已开放则进入。
    let list = requiredRemaining(g.currentStage)
    if (!list.length) {
      const next = STAGES.find((s, i) => i > g.currentStage && g.stageUnlocked[i] && requiredRemaining(i).length)
      if (next) g.enterStage(next.index)
      list = requiredRemaining(g.currentStage)
    }
    return list[0] ?? null
  }
  function doSkills() {
    if (opts.buy === false) return
    for (const id of wanted) {
      const i = g.skillIndex(id)
      if (i < 0 || g.skillLockedReason(i)) continue
      const reserve = g.debt > 0 && opts.repay !== false ? Math.min(120, Math.max(20, g.debt * 0.05)) : 10
      if (g.coins >= g.cost(i) + reserve && g.buy(i)) {
        if (opts.verbose) log.push(`${g.logicalTime.toFixed(0)}s 买 ${id} Lv.${g.level(id)}`)
      }
    }
  }
  function doCrew() {
    if (opts.automate === false) return
    if (g.deliveredCount() >= 1 && g.crewRoster.length < g.crewCap() && g.coins > 120) g.recruitCrew()
    for (const c of g.crewRoster) {
      if (c.pending !== null) continue
      if (c.building === null || g.buildings[c.building]?.delivered) {
        const candidate = g.buildings.find(b => b.started && !b.delivered && !g.crewRoster.some(x => x.building === b.id))
        if (candidate) g.assignCrew(c.id, candidate.id)
      }
    }
  }
  function doTalents() {
    for (const offer of [...g.offers]) {
      const choice = offer.options[0]
      if (choice) g.chooseTalent(offer.id, choice)
    }
  }

  let next = chooseNext()
  let selectId = -1
  let idleSince = 0
  for (let step = 0; step < maxSeconds / 0.05; step++) {
    const dt = 0.05
    g.tick(dt)
    const t = g.logicalTime
    if (g.ending === 'fake') { g.continueFree(); break }
    if (g.ending === 'true') break
    doTalents()
    if (step % 10 === 0) { doSkills(); doCrew() }
    // 阶段记录
    for (let s = 0; s < STAGES.length; s++) {
      if (perStage[s] < 0 && g.stageUnlocked[s]) perStage[s] = t
    }
    next = chooseNext()
    if (next) {
      if (selectId !== next.id) {
        if (selectId >= 0) g.resumeAuto(selectId)
        g.select(next.id)
        g.takeOver(next.id)
        selectId = next.id
      }
      const b = next
      if (b.phase === 'idle') {
        if (b.auto) g.takeOver(b.id)
        if (b.begin()) { b.drag(1); g.release() }
        idleSince += dt
      } else idleSince = 0
      if (b.qteOpen && rnd() < qteRate) g.tap()
      if (idleSince > 20 && b.height === 0) { stuck = 'launch-blocked'; break }
    } else if (g.currentStage === 4 && g.deepDelivered()) {
      // 终局后继续还款；手动还款在下方。
    }
    if (opts.repay !== false && g.debt > 0 && g.coins > 200) {
      const pay = Math.min(g.debt, Math.floor(g.coins * 0.5))
      if (pay > 0) g.manualRepay(pay)
    }
    if (g.stats.deliveries > lastDelivery) {
      lastDelivery = g.stats.deliveries
      if (opts.verbose) log.push(`${t.toFixed(0)}s 交付 #${lastDelivery} ${g.buildings.find(b => b.delivered && b.id === selectId)?.def.key ?? ''} coins=${g.coins} debt=${g.debt}`)
    }
    if (g.logicalTime > maxSeconds) break
  }
  if (!stuck && !g.fakeEndingSeen && !g.trueEndingSeen) {
    const remaining = g.buildings.filter(b => b.def.required && !b.delivered)
    stuck = remaining.length ? `未交付: ${remaining.map(b => `${b.def.key}(${b.height}/${b.def.floors},power=${b.maxHeight.toFixed(1)},coins=${g.coins})`).join(', ')}` : '未触发结局'
  }
  return {
    game: g, seconds: g.logicalTime, stage: g.currentStage, deliveries: g.stats.deliveries,
    fake: g.fakeEndingSeen, trueEnding: g.trueEndingSeen, debt: g.debt, coins: g.coins,
    stuck, log, perStage,
  }
}
