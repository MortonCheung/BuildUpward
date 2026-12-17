const assert = require('node:assert/strict')
const root = process.argv[2]
const { Game } = require(root + '/core/game.js')
const { regions } = require(root + '/core/config.js')
const { quote, upgrades } = require(root + '/core/upgrades.js')
const { analyze } = require(root + '/analysis.js')
const { simulate } = require(root + '/simulate.js')
const hz = 60,
  seed = 41
function measure(id, mode, upgrade = -1, seconds = 60) {
  const old = mode.startsWith('old')
  const lifetime = mode === 'lifetime'
  const g = new Game(mode.includes('lucky') ? () => 0 : () => 1, undefined, seed, 'world').enableFineWork()
  for (let i = 0; i < id + Number(old); i++) {
    assert(g.assign(i))
    g.tick(900)
    assert(g.buildings[i].delivered)
  }
  assert(g.select(id))
  const b = g.current
  if (old) {
    b.requestBase()
    g.tick(8)
  }
  let cost = 0
  g.coins = 1e8
  for (let i = 0; i < upgrades.length; i++) {
    if (old)
      while (!quote(g, i).reason) {
        cost += g.cost(i)
        assert(g.buy(i))
      }
    else if (i === upgrade) {
      cost = g.cost(i)
      assert(g.buy(i))
    }
  }
  g.coins = 0
  const meter = analyze(g),
    channels = {}
  let flights = 0,
    cycle = 0
  g.onEvent = (e) => {
    if (e.index !== id) return
    meter.observe(e)
    if (e.kind === 'launch') {
      flights++
      cycle += b.flightSeconds
    }
    if (e.kind === 'coin') channels[e.source] = (channels[e.source] ?? 0) + e.amount
  }
  if (mode === 'crew') assert(g.assign(id))
  for (let i = 0; i < hz * seconds && (!lifetime || !b.delivered); i++) {
    if (mode !== 'old-service' && mode !== 'crew') {
      if (((mode !== 'paced' && !lifetime) || i % (3 * hz) === 0) && b.phase === 'idle' && b.begin()) {
        b.drag(1)
        b.release()
      }
      if (mode.includes('chain') && b.qteOpen) g.tap()
    }
    g.tick(1 / hz)
  }
  const s = meter.snapshot()
  if (lifetime) assert(b.delivered)
  const work = (channels.floor ?? 0) + (channels.landing ?? 0) + (channels.descent ?? 0)
  const pass = (channels.passUp ?? 0) + (channels.passDown ?? 0)
  if (old) assert.equal(work, 0)
  const affordable = upgrades.filter(
    (u, i) => !u.prerequisite(g) && g.levels[i] < g.cap(i) && g.cost(i) <= s.earned,
  ).length
  return {
    seconds: +s.seconds.toFixed(3),
    ordinary: +(((work + pass) * 60) / s.seconds).toFixed(2),
    perMinute: +s.perMinute.toFixed(2),
    flights,
    cycle: flights ? +(cycle / flights).toFixed(3) : null,
    cost,
    channels,
    pass,
    work,
    affordable,
  }
}
const rows = []
let best = 0
for (const [zone, r] of regions.entries()) {
  const id = r.sites[0]
  const normal = measure(id, 'normal')
  const old = r.sites.map((i) => ({
    id: i,
    chain: measure(i, 'old-chain-lucky'),
    manual: measure(i, 'old'),
    service: measure(i, 'old-service'),
  }))
  const routes = [0, 1, 2, 3].map((i) => {
    const t = measure(id, 'normal', i)
    const gain = t.perMinute - normal.perMinute
    return {
      skill: upgrades[i].id,
      cost: t.cost,
      gain,
      wait: +((60 * t.cost) / normal.perMinute).toFixed(2),
      payback: gain > 0 ? +((60 * t.cost) / gain).toFixed(2) : null,
    }
  })
  rows.push({
    zone: r.name,
    normal,
    full: r.sites.map((i) => measure(i, 'lifetime', -1, 3000)),
    paced: measure(id, 'paced'),
    crew: measure(id, 'crew'),
    lucky: measure(id, 'lucky'),
    chain: measure(id, 'chain'),
    routes,
    previousMax: best,
    old,
  })
  best = Math.max(best, ...old.flatMap((o) => [o.chain.perMinute, o.manual.perMinute, o.service.perMinute]))
}
for (const row of rows) {
  for (const t of [row.normal, row.paced, ...row.full]) assert(t.ordinary > row.previousMax, row.zone)
}
const plain = simulate({ units: 20, strategy: 'plain', seed, hz })
assert(!plain.reason)
const zero = new Game(() => 1, undefined, seed, 'world', false).enableFineWork()
assert.equal(zero.coins, 0)
for (const b of zero.buildings) {
  assert(zero.select(b.spec.id))
  for (let n = 0; n < 500 && !b.delivered; n++) {
    assert(zero.begin())
    zero.drag(1)
    zero.release()
    zero.tick(3)
  }
  assert(b.delivered)
}
assert(zero.finished)
assert(zero.repay())
assert.equal(zero.debt.outstanding, 0)
console.log(
  JSON.stringify(
    {
      seed,
      hz,
      rows,
      zero: { seconds: zero.time, coins: zero.coins, channels: zero.totals() },
      plain: plain.timeline,
    },
    null,
    2,
  ),
)
