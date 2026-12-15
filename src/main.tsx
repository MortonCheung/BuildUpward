import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Camera, layout, type View } from './camera'
import { Game } from './core/game'
import { rules } from './core/config'
import { bindInput } from './input'
import { scene } from './scene'
import './style.css'

const game = new Game()
const camera = new Camera()
const icons = {
  power: 'M5 20h14M6 16l12-3L6 10l12-3M12 7V1m-4 4 4-4 4 4',
  speed: 'M2 7h6m-7 5h5m-3 5h5M10 4a9 9 0 1 1 0 16m2-8 5-5m-5 5h.1',
  work: 'M2 20h20v-5H2zM4 15V9h16v6M7 9V4h10v5M12 15v5M9 9v6m6-6v6',
  mouse: 'M12 2a7 7 0 0 0-7 7v6a7 7 0 1 0 14 0V9a7 7 0 0 0-7-7Zm0 4v4',
  xp: 'M12 1 22 9 12 23 2 9ZM2 9h20M12 1 8 9l4 14 4-14Z',
  up: 'm6 15 6-6 6 6',
  down: 'M12 2v19m-7-7 7 7 7-7',
}
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  )
}
const coin = <i className="coin" />
function HUD() {
  const [open, setOpen] = useState(true)
  const pct = game.progress * 100
  const tips = [
    `满蓄力可达高度 +${rules.powerPerLevel} 层`,
    `运行速度 +${rules.speedPerLevel * 100}%`,
    `每次弹射的高度成长 +${rules.growthPerLevel} 层`,
  ]
  return (
    <aside>
      <div className="resources">
        <div>
          {coin}
          <span>金币</span>
          <b>{game.coins}</b>
        </div>
        <div>
          <Icon name="xp" />
          <span>经验</span>
          <b>{game.xp}</b>
        </div>
      </div>
      <section>
        <h1>1 号居民楼</h1>
        <div className="height">
          <b>{game.height}</b>
          <span>/ {rules.floors} 层</span>
        </div>
        <div className="progress">
          施工进度 <strong>{pct.toFixed(1)}%</strong>
        </div>
        <div className="track">
          <div style={{ width: pct + '%' }} />
        </div>
      </section>
      <button className="toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        基础升级
        <Icon name="up" />
      </button>
      <div className={'options ' + (open ? 'open' : '')}>
        <div>
          {(['power', 'speed', 'work'] as const).map((name, i) => (
            <div className="row" key={name} title={tips[i]}>
              <Icon name={name} />
              {['弹射力度', '运行速度', '施工效率'][i]}
              <small>Lv.{game.levels[i]}</small>
              <button
                data-testid={'upgrade-' + i}
                disabled={!open || game.coins < game.cost(i)}
                onClick={() => game.buy(i)}
              >
                {coin}
                {game.cost(i)}
              </button>
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}
function Overlay({ v }: { v: View }) {
  const { x, w, h, width, ground, floor, cab, ch, bottom, drag } = v
  const idle = game.phase === 'idle',
    pulling = game.phase === 'drag',
    down = game.phase === 'down'
  const ready = game.qteOpen,
    hit = game.success && game.landingAge < layout.comboSeconds
  const baseY = h * layout.ground
  const gain =
    game.phase === 'up' && game.earnedCoins
      ? '+ ' + game.earnedCoins + ' 金币'
      : down && game.earnedXP
        ? '+ ' + game.earnedXP + ' 经验'
        : ''
  const mark = x + width / 2 + Math.min(29, w * 0.019)
  return (
    <main
      data-testid="game"
      data-phase={game.phase}
      data-y={game.y}
      data-height={game.height}
      data-coins={game.coins}
      data-xp={game.xp}
      data-combo={game.combo}
      data-qte={ready}
      data-charge={game.charge}
    >
      <HUD />
      {gain && (
        <div className="gain" style={{ left: x + cab * 0.74, top: bottom - ch * 0.74 }}>
          {gain}
        </div>
      )}
      {Array.from({ length: game.height }, (_, i) => i + 1).map((i) => {
        const top = ground - floor * i
        if (top < 0 || top > h) return null
        return (
          <span
            key={i}
            className={'mark ' + (i === game.height ? 'highest' : '')}
            style={{ left: mark, top }}
          >
            {i}F
          </span>
        )
      })}
      <div
        data-testid="base"
        className={ready ? 'base active' : 'base'}
        style={{
          left: x - cab * 0.8,
          width: cab * 1.6,
          top: baseY - ch,
          height: h - baseY + ch,
          pointerEvents: down || ready ? 'auto' : 'none',
        }}
      />
      <div
        data-testid="lift"
        style={{
          left: x,
          top: bottom - ch / 2,
          width: cab + 8,
          height: Math.max(ch + 6, 48),
          pointerEvents: idle || pulling ? 'auto' : 'none',
        }}
      />
      {pulling && (
        <div className="charge" style={{ left: x + cab * 0.84, top: baseY + drag * 0.53 }}>
          <b>{Math.floor(game.charge * 100)}%</b>
          <div className="track">
            <div style={{ width: game.charge * 100 + '%' }} />
          </div>
          {game.charge < rules.minCharge ? '继续下拉' : '松手弹射'}
        </div>
      )}
      {!pulling && (idle || down) && (
        <div
          className={'hint ' + (ready ? 'ready' : down ? 'falling' : '')}
          style={{ left: x + cab * 0.88, top: baseY + drag * 0.54 }}
        >
          {hit ? (
            <b>
              连击 × {game.combo}　+{game.combo * rules.bonusCoins} 金币
            </b>
          ) : (
            <>
              <Icon name="mouse" />
              {ready ? '点击底座！' : down ? '触底时点击底座' : '按住电梯下拉'}
              {idle && !ready && <Icon name="down" />}
            </>
          )}
        </div>
      )}
    </main>
  )
}
async function run() {
  const host = document.createElement('div')
  document.body.prepend(host)
  const draw = await scene(host)
  const root = createRoot(document.getElementById('root')!)
  let time = performance.now(),
    previous = '',
    v = camera.frame(game, 0, innerWidth, innerHeight)
  function sync() {
    const now = performance.now(),
      dt = (now - time) / 1000
    time = now
    game.tick(dt)
    return dt
  }

  function frame() {
    const dt = sync()
    v = camera.frame(game, dt, innerWidth, innerHeight)
    draw(game, v)
    const { phase, y, charge, coins, xp, combo, qteOpen, landingAge } = game
    const key = [
      phase,
      y,
      charge,
      coins,
      xp,
      combo,
      qteOpen,
      landingAge < layout.comboSeconds,
      v.bottom,
      v.width,
      v.h,
      v.w,
    ].join('/')
    if (previous !== key) {
      previous = key
      flushSync(() => root.render(<Overlay v={v} />))
    }
    requestAnimationFrame(frame)
  }
  frame()
  const el = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  bindInput(game, el('lift'), el('base'), () => v, sync)
}
run()
