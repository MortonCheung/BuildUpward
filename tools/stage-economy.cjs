const { Game } = require(process.argv[2] + '/game.js')
const { regions } = require(process.argv[2] + '/config.js')
function measure(i, route, level = 1) {
  const g = new Game(undefined, undefined, 41, 'world')
  for (let j = 0; j < i; j++) {
    g.assign(j)
    g.tick(300)
  }
  g.select(i)
  g.levels[0] = level
  const b = g.current,
    old = route === 'old'
  if (old) {
    g.assign(i)
    g.tick(300)
    b.requestBase()
    g.tick(7)
    g.levels = [10, 10, 4]
  }
  const history = []
  let earned = 0
  g.onEvent = (e) => {
    if (e.index === i && e.kind === 'coin' && e.source !== 'operation') earned += e.amount
  }
  if (route === 'auto') g.assign(i)
  for (let n = 0; n < 60 * 120; n++) {
    if (route !== 'auto') {
      if (b.phase === 'idle' && b.begin()) {
        b.drag(1)
        b.release()
      }
      if (route !== 'manual' && route !== 'history' && b.qteOpen) g.tap()
    }
    g.tick(1 / 120)
    if (n % 120 === 119) history.push(earned)
  }
  return route === 'history' ? history : earned
}
console.log(
  '种子 41，120 Hz，首分钟主动金币。旧楼满级连续回弹，排除全部停站。价格为力度升级曲线第 1、3、5、7、9 档，秒数为当前普通收入攒够该价的时间。',
)
console.log(
  '|区|普通|连续回弹|自动|本区满级完工刷楼|升级价|攒够秒数|升级增量首次回本秒|\n|---|---:|---:|---:|---:|---:|---:|---:|',
)
let previous = 0
for (const [j, r] of regions.entries()) {
  const [manual, qte, auto] = ['manual', 'qte', 'auto'].map((k) => measure(r.sites[0], k))
  const old = Math.max(...r.sites.map((id) => measure(id, 'old')))
  const g = new Game()
  g.levels[0] = 1 + 2 * j
  const cost = g.cost(0)
  const ref = measure(r.sites[0], 'history', g.levels[0]),
    boost = measure(r.sites[0], 'history', g.levels[0] + 1)
  const payback = boost.findIndex((x, k) => x - ref[k] >= cost) + 1
  console.log(
    '|' +
      [
        r.name,
        manual,
        qte,
        auto,
        old,
        cost,
        ((60 * cost) / manual).toFixed(1),
        payback || '60秒内未回本',
      ].join('|') +
      '|',
  )
  if (manual <= previous) process.exitCode = 1
  previous = old
}
const timeline=new Game(undefined,undefined,41,'world',false)
console.log('\n种子41，首栋普通满蓄，此后单队主线接班，模拟秒')
timeline.onEvent=e=>{if(e.kind==='delivery')console.log('- '+e.at.toFixed(2)+'s '+timeline.buildings[e.index].spec.name+' '+(['施工队','并行接班','商务推进','自动突破','投资','停工计划','周目准备'][e.index]))}
while(!timeline.current.delivered){timeline.begin();timeline.drag(1);timeline.release();timeline.tick(3)}
timeline.assign(1);timeline.tick(200);timeline.teams[0].policy=1;timeline.tick(900)
