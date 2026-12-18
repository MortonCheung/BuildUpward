import { Game } from './core/game'
import { upgrades, candidateLimit } from './core/upgrades'
import { regions, siteGeometry } from './core/config'
export function labConfig(q: URLSearchParams) {
  const bounded = (name: string, fallback: number, max: number) => {
    const n = Number(q.get(name) ?? fallback)
    return Number.isSafeInteger(n) && n >= 0 && n <= max ? n : fallback
  }
  const stage = Math.max(1, bounded('stage', 1, regions.length))
  const site = bounded('site', regions[stage - 1].sites[0], siteGeometry.length - 1)
  return {
    seed: bounded('seed', 41, 0xffffffff),
    breakthrough:
      q.get('growth') === 'B' ? ('B' as const) : q.get('growth') === 'C' ? ('C' as const) : ('A' as const),
    curve: q.get('curve') === 'steep' ? ('steep' as const) : ('base' as const),
    cooperation: q.get('coop') === '1',
    local: q.get('cross') === '0',
    queue: q.has('queue') ? (q.get('queue') ? q.get('queue')!.split(',').map(Number) : []) : null,
    pending: q.get('pending') === '1',
    prize: bounded('prize', 0, 28),
    policy: bounded('policy', 0, 3),
    extraSkills: q.get('extraSkills') !== '0',
    manualQte: q.get('qte') !== '0',
    support: q.get('support') === '1',
    invest: q.get('invest'),
    levels: upgrades.map((u, i) => Math.max(1, bounded(u.id, 1, i === 2 ? 4 : i < 3 ? 10 : candidateLimit))),
    relic: q.get('relic'),
    stage,
    site,
    coins: q.has('coins') ? bounded('coins', 0, 1e9) : null,
  }
}
export function prepareLab(g: Game, c: ReturnType<typeof labConfig>) {
  g.breakthrough = c.breakthrough
  g.cooperation = c.cooperation
  g.curve = c.curve
  if (!g.fullWorld) throw Error('实验跳转仅适用于完整世界')
  // Establish the run before creating debt milestones or committing a prize.
  if (c.relic) {
    const data = JSON.parse(g.checkpoint())
    data.run = 2
    data.collection = Array.from(new Set([...data.collection, c.relic]))
    data.equipment = [c.relic]
    g = Game.restore(JSON.stringify(data), g.labCrew)
  }
  for (const b of g.buildings.filter(
    (t) =>
      siteGeometry[t.spec.id].required &&
      (siteGeometry[c.site].required ? t.spec.id < c.site : t.region < siteGeometry[c.site].regionId),
  )) {
    if (!g.select(b.spec.id)) throw Error('前置楼未开放')
    for (let i = 0; i < 3000 && !b.delivered; i++) {
      if (g.breakthrough === 'B' && b.maxHeight < b.spec.floors) g.buy(0)
      if (!g.begin()) throw Error('前置楼无法启动')
      g.drag(1)
      g.release()
      g.tick(4)
    }
    if (!b.delivered) throw Error('前置楼未能交付')
    if (b.pendingChoice) g.choose(b.spec.id, g.choices(b.spec.id)[0])
  }
  if (!g.select(c.site)) throw Error('目标不可选')
  if ((c.local || c.queue) && !g.route(0, c.queue, c.local ? g.current.region : null))
    throw Error('实验队列无效')
  for (const [i, lv] of c.levels.entries())
    if (!upgrades[i].prerequisite(g)) g.levels[i] = Math.max(g.levels[i], Math.min(g.cap(i), lv))
  if (c.support) g.toggleControl('support')
  if (c.invest && g.canInvest)
    g.invest(
      upgrades.findIndex((u) => u.id === c.invest),
      0,
    )
  if (c.coins !== null) g.coins = c.coins
  if (c.prize) g.surprise.earn(0, c.prize / 4, c.site)
  if (c.pending && g.surprise.pending) g.openPrize()
  if (c.policy && g.teamCount) g.teams[0].policy = c.policy
  const restored = Game.restore(g.checkpoint(), g.labCrew)
  restored.experimental = c.extraSkills
  restored.manualQte = c.manualQte
  return restored
}

export const presets = [
  ['基线开局', 'crew=locked'],
  ['商务区', 'stage=2'],
  ['珠峰', 'stage=3'],
  ['月球', 'stage=4'],
  ['深空', 'stage=5'],
  ['无判定', 'growth=B&coins=0&qte=0'],
  ['饱和前缀', 'final=1'],
  ['自动投资', 'stage=4&coins=20000&invest=yield&policy=1'],
  ['满效率', 'work=4'],
  ['金币过剩', 'stage=4&coins=10000000'],
  ['零币', 'coins=0'],
  ['深空支援', 'stage=5&policy=1&support=1'],
  ['纯基础对照', 'extraSkills=0'],
  ['收益满级', 'yield=4&luck=4&chain=4'],
  ['奖励待领', 'prize=1&pending=1'],
  ['次周目', 'relic=helmet'],
].map(([label, suffix]) => ({ label, query: '?lab=1&seed=41&campaign=1&' + suffix }))
