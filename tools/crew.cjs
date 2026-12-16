const { Game } = require(process.argv[2] + '/game.js')
const rows = []
for (const policy of [1, 2, 3])
  for (const assist of [false, true]) {
    const g = new Game(undefined, undefined, 41, 'world', false)
    while (!g.current.delivered) {
      g.begin()
      g.drag(1)
      g.release()
      g.tick(3)
    }
    g.assign(1)
    while (!g.businessOpen) g.tick(1)
    g.select(3)
    const start = g.coins
    for (const t of g.teams) t.policy = policy
    let manual = 0,
      active = [0, 0],
      auto = 0
    g.onEvent = (e) => {
      if (e.kind === 'coin' && e.source !== 'operation') {
        if (e.launchSource === 'auto') auto += e.amount
        else manual += e.amount
      }
    }
    for (let n = 0; n < 900 * 60; n++) {
      if (assist && g.current.qteOpen) g.tap()
      if (assist && !g.current.delivered && g.current.phase === 'idle' && g.begin()) {
        g.drag(1)
        g.release()
      }
      g.tick(1 / 60)
      for (const t of g.teams) if (g.running(t.id)) active[t.id]++
      if (n === 60 * 60 - 1 || n === 900 * 60 - 1)
        rows.push({
          policy,
          assist,
          time: g.time,
          seconds: (n + 1) / 60,
          manual,
          auto,
          net: g.coins - start,
          progress: g.buildings.map((b) => b.progress),
          utilization: active.map((x) => x / (n + 1)),
          idleSeconds: active.map((x) => (n + 1 - x) / 60),
        })
    }
    if (!g.finished) throw Error('未完工 ' + policy)
  }
console.log(JSON.stringify(rows, null, 2))
