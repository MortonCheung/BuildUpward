import { upgrades, quote } from './core/upgrades'
import type { Game, GameEvent } from './core/game'
// Fixed cardinality: site × owner × channel × leg. Never retain event objects.
export function analyze(g: Game) {
  const start = g.time,
    initial = g.coins
  const work = () => g.buildings.reduce((n, b) => n + b.topK.reduce((a, k) => a + k, 0), 0)
  const baseline = work(),
    bins = new Map<string, number>()
  const teams = g.teams.map((t) => ({ busy: 0, since: g.running(t.id) ? start : (null as number | null) }))
  let earned = 0,
    purchases = 0,
    purchaseCost = 0,
    construction = 0,
    passage = 0,
    hits = 0,
    miss = 0,
    records = 0,
    flights = 0
  function observe(e: GameEvent) {
    if (e.kind === 'coin') {
      const source =
        e.source === 'operation' || e.source === 'surprise'
          ? 'other'
          : e.launchSource === 'auto'
            ? 'auto'
            : 'manual'
      const key = [e.index, g.buildings[e.index]?.region ?? -1, source, e.leg, e.source].join('/')
      bins.set(key, (bins.get(key) ?? 0) + e.amount)
      if (e.source === 'floor' || e.source === 'landing' || e.source === 'descent') construction += e.amount
      if (e.source === 'passUp' || e.source === 'passDown') passage += e.amount
      earned += e.amount
    }
    if (e.kind === 'upgrade') {
      purchases++
      purchaseCost += e.price ?? 0
    }
    if (e.kind === 'launch') flights++
    if (e.kind === 'accepted') hits++
    if (e.kind === 'miss') miss++
    if (e.kind === 'apex' && e.amount > 0) records++
    if (e.launchSource === 'auto' && (e.kind === 'launch' || e.kind === 'land')) {
      const team = teams[g.buildings[e.index].operator]
      if (e.kind === 'launch') team.since = e.at ?? g.time
      else if (team.since !== null) {
        team.busy += (e.at ?? g.time) - team.since
        team.since = null
      }
    }
  }
  function snapshot() {
    const seconds = g.time - start,
      perMinute = seconds >= 10 ? (earned * 60) / seconds : null
    return {
      clock: '本次页面模拟秒',
      units: g.current.topK.length,
      regions: new Set(g.buildings.map((b) => b.region)).size,
      purchases,
      purchaseCost,
      seconds,
      initial,
      earned,
      balance: g.coins,
      spent: initial + earned - g.coins,
      perMinute,
      construction,
      passage,
      affordable: upgrades.filter((_, i) => !quote(g, i).reason).length,
      prices: upgrades.map((u, i) => ({
        id: u.id,
        name: u.name,
        price: g.cost(i),
        reason: quote(g, i).reason,
      })),
      workPerMinute: seconds >= 10 ? ((work() - baseline) * 60) / seconds : null,
      flights,
      records,
      hits,
      miss,
      qte: hits + miss ? hits / (hits + miss) : null,
      utilization: teams.map((t) =>
        seconds ? (t.busy + (t.since === null ? 0 : g.time - t.since)) / seconds : null,
      ),
      waitSeconds: g.levels.map((lv, i) =>
        upgrades[i].prerequisite(g) || lv >= g.cap(i)
          ? null
          : g.cost(i) <= g.coins
            ? 0
            : perMinute
              ? (60 * (g.cost(i) - g.coins)) / perMinute
              : null,
      ),
      channels: Object.fromEntries(bins),
    }
  }
  return { observe, snapshot }
}
