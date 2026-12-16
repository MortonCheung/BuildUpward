const { Game } = require(process.argv[2] + '/game.js')
const { regions } = require(process.argv[2] + '/config.js')
function measure(i, route, curve) {
  const g = new Game(undefined, undefined, 41, 'world')
  g.curve = curve
  for (let j = 0; j < i; j++) {
    g.assign(j)
    g.tick(300)
  }
  g.select(i)

  const b = g.current,
    old = route === 'old'
  if (old) {
    g.assign(i)
    g.tick(300)
    b.requestBase()
    g.tick(7)
    g.levels = [10, 10, 4]
  }
  let flights = 0,
    lucky = 0
  let earned = 0
  g.onEvent = (e) => {
    if (e.index === i && e.kind === 'launch') flights++
    if (e.source === 'surprise') lucky += e.amount
    if (e.index === i && e.kind === 'coin' && e.source !== 'operation' && e.source !== 'surprise')
      earned += e.amount
  }
  if (route === 'auto') g.assign(i)
  for (let n = 0; n < 60 * 120; n++) {
    if (route !== 'auto') {
      if (b.phase === 'idle' && b.begin()) {
        b.drag(1)
        b.release()
      }
      if (route !== 'manual' && route !== 'lucky' && b.qteOpen) g.tap()
    }
    g.tick(1 / 120)
    if (route === 'lucky' && g.surprise.pending) {
      g.openPrize()
      g.openPrize()
      g.openPrize()
    }
  }
  return { earned, lucky, flights, perLaunch: +(earned / flights).toFixed(2) }
}

const results = []
for (const curve of ['base', 'steep']) {
  let previous = 0
  for (const [i, r] of regions.entries()) {
    const routes = Object.fromEntries(
      ['manual', 'auto', 'chain', 'lucky'].map((k) => [k, measure(r.sites[0], k, curve)]),
    )
    const old = Math.max(...r.sites.map((id) => measure(id, 'old', curve).earned))
    const g = new Game()
    g.curve = curve
    g.levels[0] = 1 + 2 * i
    const price = g.cost(0),
      delta = routes.manual.earned - previous
    if (delta <= 0 || !Number.isSafeInteger(price)) throw Error('curve')
    results.push({
      curve,
      zone: r.name,
      ...routes,
      price,
      seconds: (60 * price) / routes.manual.earned,
      old,
      delta,
    })
    previous = Math.max(previous, old)
  }
}
console.log(JSON.stringify({ seed: 41, hz: 120, seconds: 60, results }, null, 2))
