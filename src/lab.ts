import { Game } from './core/game'
import { regions } from './core/config'
export function labConfig(q: URLSearchParams) {
  const bounded = (name: string, fallback: number, max: number) => {
    const n = Number(q.get(name) ?? fallback)
    return Number.isSafeInteger(n) && n >= 0 && n <= max ? n : fallback
  }
  const stage = Math.max(1, bounded('stage', 1, regions.length))
  const site = bounded('site', regions[stage - 1].sites[0], 6)
  return {
    seed: bounded('seed', 41, 0xffffffff),
    breakthrough:
      q.get('growth') === 'B' ? ('B' as const) : q.get('growth') === 'C' ? ('C' as const) : ('A' as const),
    curve: q.get('curve') === 'steep' ? ('steep' as const) : ('base' as const),
    cooperation: q.get('coop') === '1',
    local: q.get('cross') === '0',
    queue: q.has('queue') ? (q.get('queue') ? q.get('queue')!.split(',').map(Number) : []) : null,
    prize: bounded('prize', 0, 28),
    policy: bounded('policy', 0, 3),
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
  if (g.buildings.length !== 7) throw Error('实验跳转仅适用于完整世界')
  for (const b of g.buildings.slice(0, c.site)) {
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
  if (c.coins !== null) g.coins = c.coins
  if (c.prize) g.surprise.earn(0, c.prize / 4, c.site)
  if (c.policy && g.teamCount) g.teams[0].policy = c.policy
  const data = JSON.parse(g.checkpoint())
  if (c.relic) {
    data.run = 2
    data.collection = Array.from(new Set([...data.collection, c.relic]))
    data.equipment = [c.relic]
  }
  return Game.restore(JSON.stringify(data), g.labCrew)
}
