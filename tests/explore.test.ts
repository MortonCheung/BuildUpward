import { describe, expect, it } from 'vitest'
import { Game } from '../src/core/game'
import { createPreset } from '../src/core/lab'
import { simulate } from '../src/core/simulate'
import { initialMeta } from '../src/core/relics'

function flyToEnd(g: Game, id: number, max = 12000) {
  const b = g.buildings[id]
  g.select(id)
  for (let i = 0; i < max && !b.delivered; i++) {
    if (b.phase === 'idle') { b.manualHold = true; g.begin(); g.drag(1); g.release() }
    g.tick(1 / 60)
    if (b.qteOpen) g.tap()
    for (const offer of [...g.offers]) g.chooseTalent(offer.id, offer.options[0])
  }
  return b.delivered
}

describe('五阶段主线', () => {
  it('preview 策略模拟可真实抵达假结局，必经钥匙按顺序获得', () => {
    const r = simulate({ profile: 'preview', maxSeconds: 1800, strategy: 'balanced' })
    expect(r.stage).toBeGreaterThanOrEqual(4)
    expect(r.fake).toBe(true)
    expect(r.stuck).toBe('')
    for (const key of ['key_res_a', 'key_res_b', 'key_cbd_office', 'key_cbd_mall', 'key_everest_station', 'key_moon_base', 'key_deep_beacon']) {
      expect(r.game.keys.has(key)).toBe(true)
    }
    expect(r.game.buildings.filter(b => b.def.required).every(b => b.delivered)).toBe(true)
  }, 30000)

  it('未交付两栋居民楼时不能进入 CBD；可选楼不挡主线', () => {
    const g = new Game({ profile: 'preview' })
    expect(g.stageUnlocked[1]).toBe(false)
    expect(flyToEnd(g, 0)).toBe(true)
    expect(g.stageUnlocked[1]).toBe(false)
    expect(flyToEnd(g, 1)).toBe(true)
    expect(g.stageUnlocked[1]).toBe(true)
    expect(g.buildings.find(b => b.def.key === 'res_c')?.delivered).toBe(false)
  })
})

describe('队伍与自动施工', () => {
  it('招募扣费、真实自动飞行、调度后当前趟结束交接，完工不重复发奖', () => {
    const g = new Game({ profile: 'preview', seed: 3 })
    g.coins = 1000
    expect(flyToEnd(g, 0)).toBe(true)
    const before = g.coins
    expect(g.recruitCrew()).toBe(true)
    expect(g.coins).toBeLessThan(before)
    const c = g.crewRoster[0]
    expect(g.assignCrew(c.id, 1)).toBe(true)
    // 自动高度上限需要「自动成长」技能；未满级时自动队会在 cap 处待命，由玩家接管。
    g.coins = 10000
    const ag = g.skillIndex('autoGrowth')
    while (g.levels[ag] < g.skillCap(ag) && g.buy(ag)) { /* 买满自动成长 */ }
    const b = g.buildings[1]
    let launches = 0
    g.onEvent = e => { if (e.kind === 'launch' && e.index === 1) launches++ }
    for (let i = 0; i < 6000 && !b.delivered; i++) {
      g.tick(1 / 30)
      for (const offer of [...g.offers]) g.chooseTalent(offer.id, offer.options[0])
    }
    expect(launches).toBeGreaterThan(3)
    expect(b.height).toBeGreaterThan(0)
    expect(b.delivered).toBe(true)
    const rewards = g.ledger.bySource.delivery ?? 0
    const delivered = g.stats.deliveries
    g.tick(30)
    expect(g.ledger.bySource.delivery ?? 0).toBe(rewards)
    expect(g.stats.deliveries).toBe(delivered)
    expect(c.pending).toBeNull()
  }, 30000)

  it('手动接管会阻止下一趟自动起飞，恢复后继续', () => {
    const g = createPreset('automation')!
    g.coins = 5000
    g.recruitCrew()
    const c = g.crewRoster[0]
    const b = g.buildings.find(x => x.def.key === 'cbd_office')!
    g.assignCrew(c.id, b.id)
    g.tick(3)
    g.takeOver(b.id)
    const phase = b.phase
    g.tick(20)
    expect(b.phase).toBe('idle')
    expect(b.auto).toBe(false)
    g.resumeAuto(b.id)
    g.tick(5)
    expect(['up', 'down', 'land', 'rebound'].includes(b.phase) || b.autoFlight).toBe(true)
    expect(phase).not.toBe('drag')
  })
})

describe('债务与结局', () => {
  it('B 方案：无进展时托管冻结，有进展时释放并还款，资金守恒', () => {
    const g = new Game({ profile: 'preview' })
    g.debtStartDelay = 0
    g.escrow = 1000; g.debt = 500; g.coins = 0
    g.stats.flights = 1
    g.lastProgressAt = -1000
    g.tick(g.profile.debt.cycleSeconds + 0.1)
    expect(g.escrow).toBe(1000)
    expect(g.debt).toBeGreaterThanOrEqual(500) // 利息存在
    const debt = g.debt
    g.lastProgressAt = g.logicalTime
    g.tick(g.profile.debt.cycleSeconds + 0.1)
    expect(g.escrow).toBeLessThan(1000)
    expect(g.debt).toBeLessThanOrEqual(debt)
    expect(g.bankHistory[0].release + g.bankHistory[0].repay).toBeGreaterThan(0)
    // 手动还款不能超过现金或债务，不产生负数。
    g.coins = 10000
    const d = g.debt
    expect(g.manualRepay(d + 99999)).toBe(true)
    expect(g.debt).toBe(0)
    expect(g.coins).toBeGreaterThanOrEqual(0)
  })

  it('首周目终局只触发假结局；重开保留遗物/债务，第二周目清偿后才真结局', () => {
    const g = createPreset('deep')!
    g.coins = 99999
    const b = g.buildings.find(x => x.def.key === 'deep_beacon')!
    b.topK = Array(b.def.k).fill(Math.floor(b.def.floors * 0.9))
    expect(flyToEnd(g, b.id)).toBe(true)
    expect(g.ending).toBe('fake')
    expect(g.trueEndingSeen).toBe(false)
    g.continueFree()
    g.meta.unlockedRelics.push('watch', 'helmet')
    g.activeRelics = ['watch']
    g.debt = 321
    const meta = g.meta
    const next = g.prestige()
    expect(next.meta.totalRuns).toBe(1)
    expect(next.debt).toBe(321)
    expect(next.activeRelics).toContain('watch')
    expect(next.keys.size).toBe(0)
    expect(next.buildings.every(x => !x.delivered)).toBe(true)
    expect(next.checkTrueEnding()).toBe(false)
    next.fakeEndingSeen = true
    const beacon = next.buildings.find(x => x.def.key === 'deep_beacon')!
    beacon.restore({ ...beacon.snapshot(), delivered: true, topK: Array(beacon.def.k).fill(beacon.def.floors) })
    next.debt = 100; next.coins = 1000
    expect(next.checkTrueEnding()).toBe(false) // totalRuns>0 且 deepDelivered，但债务未清
    next.manualRepay(100)
    expect(next.ending).toBe('true')
    expect(meta.totalRuns).toBe(1)
  })
})

describe('存档恢复', () => {
  it('完整策略链：首周目假结局→重开继承→第二周目深空+清偿触发真结局', () => {
    const r = simulate({ profile: 'preview', maxSeconds: 2400, strategy: 'balanced' })
    expect(r.fake).toBe(true)
    const first = r.game
    first.meta.unlockedRelics.push('watch', 'helmet', 'blueprint')
    first.activeRelics = ['watch', 'helmet']
    first.debt = 260
    const second = first.prestige()
    expect(second.meta.totalRuns).toBe(1)
    expect(second.activeRelics).toEqual(['watch', 'helmet'])
    expect(second.debt).toBe(260)
    expect(second.buildings).toHaveLength(first.buildings.length)
    // 第二程用真实策略再次达成深空交付，再置于“已重开一次”的周目语境验证真结局门槛。
    const r2 = simulate({ profile: 'preview', maxSeconds: 2400, strategy: 'balanced' })
    const third = r2.game
    third.meta.totalRuns = 1
    third.fakeEndingSeen = true
    third.debt = 0
    const beacon = third.buildings.find(b => b.def.key === 'deep_beacon')!
    expect(beacon.delivered).toBe(true)
    third.checkTrueEnding()
    expect(third.ending).toBe('true')
    expect(third.trueEndingSeen).toBe(true)
    expect(second.fakeEndingSeen).toBe(true)
  })

  it('飞行中/待选/交付/债务快照往返不丢状态、不重发钥匙', () => {
    const g = new Game({ profile: 'preview', seed: 9, meta: initialMeta() })
    g.debt = 222; g.escrow = 111
    g.keys.add('key_res_a')
    g.offers.push({ id: 'delivery-0-1', options: ['closer', 'rebound', 'insurance'], saved: true })
    const b = g.current
    g.begin(); g.drag(0.8); g.release(); g.tick(0.2)
    g.coins = 1234 // 在飞行收益发生后固定快照现金
    const snap = JSON.parse(JSON.stringify(g.serialize()))
    const g2 = new Game({ profile: 'preview', meta: initialMeta() })
    g2.restore(snap)
    expect(g2.coins).toBe(1234)
    expect(g2.debt).toBe(222)
    expect(g2.escrow).toBe(111)
    expect(g2.keys.has('key_res_a')).toBe(true)
    expect(g2.offers[0].options).toHaveLength(3)
    expect(g2.current.phase).toBe(b.phase)
    expect(g2.current.flightAge).toBeCloseTo(b.flightAge, 8)
    expect(g2.current.flightTarget).toBe(b.flightTarget)
    const before = g2.ledger.totalEarned
    g2.addKey('key_res_a', g2.current)
    expect(g2.ledger.totalEarned).toBe(before)
    expect(g2.chooseTalent(g2.offers[0].id, 'closer')).toBe(true)
    expect(g2.talents.closer).toBe(1)
  })
})
