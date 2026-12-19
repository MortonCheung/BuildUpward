import { analyze } from './analysis'
import { panel } from './labPanel'
import { serialize, decode, writeSave, download } from './storage'
import { labConfig, prepareLab } from './lab'
import { candidates } from './core/effects'
import { Hud } from './Hud'
import { Sound } from './audio'
import { createPrompt } from './prompt'
import { createRoot } from 'react-dom/client'
import { Feedback } from './feedback'
import { Game } from './core/game'
import { GameClock } from './clock'
import { surface } from './surface'
import { DistrictCamera, visible, type View } from './camera'
import { bindInput } from './input'
import { scene, type Frame } from './scene'
import './style.css'

const params = new URLSearchParams(import.meta.env.DEV ? location.search : '')
const lab = import.meta.env.DEV && params.get('lab') === '1' ? labConfig(params) : null
const multi = import.meta.env.DEV && params.get('multi') === '1'
const stress = Number(params.get('stress'))
let game = new Game(
  undefined,
  [6, 9, 18, 32, 36, 48, 1000, 1000000].includes(stress) ? stress : undefined,
  lab?.seed ?? (params.has('seed') ? Number(params.get('seed')) : undefined),
  params.get('districts') === '2' ? true : 'world',
  import.meta.env.DEV && params.get('crew') !== 'locked',
)
game.enableFineWork()
if (import.meta.env.DEV && params.has('empty')) {
  const b = game.current,
    topK = b.topK.map(() => 0)
  b.restoreState({ ...b.snapshot(), topK, baseline: topK })
}
game.draft = params.get('draft') === '1'
game.rhythm.active = candidates.filter((t) => params.getAll('talent').includes(t))
if (params.get('share') === '0') game.landingShare = 0
if (import.meta.env.DEV && params.has('work'))
  game.levels[2] = Math.min(4, Math.max(1, Number(params.get('work')) | 0))
if (params.has('speed'))
  game.levels[1] = Math.max(1, Math.min(10, Math.floor(Number(params.get('speed'))) || 1))
if (params.has('final')) {
  for (const b of params.get('final') === 'pair' ? game.sites : [game.current]) {
    // The fixture advances only this building. Global skills must stay at their real levels.
    const topK = b.topK.map((_, i) => b.spec.floors - Number(i === 0))
    b.restoreState({
      ...b.snapshot(),
      topK,
      baseline: topK,
      autoGrowth: b.spec.floors - b.spec.initialPower,
      growth: b.spec.floors - b.spec.initialPower,
    })
  }
}
const saveKey = import.meta.env.DEV ? 'bu-lab:' + location.search : 'bu-main'
const persistent = !import.meta.env.DEV || params.has('campaign')
const dev = import.meta.env.DEV
let storage: Storage,
  saved: string | null = null
try {
  storage = persistent ? localStorage : sessionStorage
  saved = storage.getItem(saveKey)
  if (saved !== null) {
    game = decode(saved, dev).enableFineWork()
    if (!persistent) storage.removeItem(saveKey)
  }
} catch (error) {
  document.body.textContent = '存档读取失败，原始数据已保留。' + String(error)
  if (typeof saved !== 'undefined' && saved !== null) {
    const button = document.createElement('button')
    button.textContent = '导出原始数据'
    button.onclick = () => download(saved!)
    document.body.append(button)
  }
  throw error
}
if (dev && lab && saved === null) game = prepareLab(game, lab)
if (dev && lab) {
  game.experimental = lab.extraSkills
  game.manualQte = lab.manualQte
}
if (!dev || !location.search) game.draft = true
let resetting = false
const warning = document.createElement('output')
warning.style.cssText = 'position:fixed;bottom:0;left:20%;background:#fff;color:#922;z-index:80'
function problem(error: unknown) {
  warning.textContent = '存档操作失败，请先导出。' + String(error)
  document.body.append(warning)
}
function save() {
  if (!persistent || resetting) return
  try {
    writeSave(storage, saveKey, serialize(game, dev))
    warning.remove()
  } catch (error) {
    problem(error)
  }
}
function replace(text: string | null) {
  try {
    writeSave(storage, saveKey, text, true)
    resetting = true
    location.reload()
  } catch (error) {
    problem(error)
  }
}
function restart() {
  const next = Game.restore(game.checkpoint(), dev).nextRun()
  if (next) replace(serialize(next, dev))
}
function transfer(action: string, file?: File) {
  try {
    if (action === 'export') download(serialize(game, dev))
    if (action === 'reset' && confirm('确认重置当前存档？旧数据会留在本机备份。')) replace(null)
    if (action === 'import' && file)
      void file
        .text()
        .then((text) => {
          if (disposed || resetting) return
          const next = decode(text, dev, true)
          if (game.fineWork) next.enableFineWork()
          if (confirm('用导入的进度替换当前存档？')) replace(serialize(next, dev))
        })
        .catch((err) => {
          if (!disposed && !resetting) problem(err)
        })
  } catch (error) {
    problem(error)
  }
}
const camera = new DistrictCamera(params.get('zoom') !== 'direct'),
  ui = surface()
const feedback = new Feedback(),
  events = feedback.events
const metrics = import.meta.env.DEV && lab ? analyze(game) : undefined
game.onEvent = (e) => {
  feedback.push(e)
  metrics?.observe(e)
}
let disposed = false,
  cleanup = () => {}
async function run() {
  const sound = new Sound()
  const render = await scene(ui.world)
  if (disposed) {
    render.destroy()
    sound.destroy()
    return
  }
  const root = createRoot(ui.hud)
  let labPaused = false
  const clock = new GameClock((dt) => game.tick(dt))
  clock.hide(document.hidden || labPaused)
  const sync = clock.sync
  let last = performance.now(),
    hudKey = '',
    hud = 0,
    raf = 0
  let mode: 'A' | 'B' = params.get('feel') === 'A' ? 'A' : 'B'
  const quality = params.get('quality')
  document.documentElement.dataset.low = quality === 'low' ? '1' : '0'
  let v: View,
    frames: Frame[] = []
  const prompt = createPrompt(ui.prompt, ui.outline)
  ui.host.addEventListener('pointerdown', sound.unlock, true)
  window.addEventListener('keydown', sound.unlock, true)
  function toggle(e: KeyboardEvent) {
    if (labPaused) return
    if (e.code === 'KeyF' && e.shiftKey && !e.repeat && !(e.target instanceof HTMLInputElement)) {
      mode = mode === 'A' ? 'B' : 'A'
    }
  }
  if (import.meta.env.DEV) window.addEventListener('keydown', toggle)
  function navigate(i: number | null) {
    sync()
    input.cancel()
    if (i === -1) game.view = 'L3'
    else if (i === null) game.overview()
    else if (game.select(i)) input.select(i)
    camera.reset()
  }
  function focus(x: number, y: number) {
    const found = frames.find(
      ({ view: t, game: b }) =>
        (!t.selected || t.overview || camera.manual) &&
        Math.abs(t.x - x) <= Math.max(22, t.width * 0.56) &&
        y >= t.ground - (b.height + 1) * t.floor &&
        y <= t.ground + t.pit,
    )
    if (found) navigate(found.id)
  }
  const input = bindInput(
    ui.host,
    game,
    () => v,
    sync,
    (x, y, d) => camera.wheel(x, y, d, v.w, v.h, game.selected),
    focus,
    () => camera.reset(),
    (dx, dy) => {
      if (dx || dy || camera.moving) camera.pan(dx, dy)
    },
    multi,
    camera,
  )
  let savedOpportunities = game.surprise.pending,
    deliveries = game.completions
  function frame() {
    raf = requestAnimationFrame(frame)
    if (document.hidden || labPaused) return
    const now = performance.now(),
      dt = (now - last) / 1000
    last = now
    sync()
    input.update(dt)
    const completed = game.completions
    if (completed !== deliveries || game.surprise.pending > savedOpportunities) save()
    deliveries = completed
    savedOpportunities = game.surprise.pending
    const { w, h } = ui.fit(),
      b = game.current,
      overview = game.view !== 'L1'
    camera.tick(dt, w, h, game)
    const area = game.view === 'L2' ? game.sites : null
    frames.length = 0
    for (const t of game.buildings) {
      if (!t.unlocked && game.view !== 'L3') continue
      const view = camera.frame(t, w, h, game.selected, overview)
      if (
        game.view === 'L3' &&
        (camera.moving ||
          ui.hud.style.getPropertyValue('--mx' + t.spec.id) !== view.x + 'px' ||
          ui.hud.style.getPropertyValue('--my' + t.spec.id) !== view.ground + 'px')
      ) {
        ui.hud.style.setProperty('--mx' + t.spec.id, view.x + 'px')
        ui.hud.style.setProperty('--my' + t.spec.id, view.ground + 'px')
      }
      if (!t.unlocked) continue
      if (view.selected) v = view
      if (visible(view) && view.ground + view.pit >= 0 && view.ground - (t.height + 2) * view.floor <= h)
        frames.push({ id: t.spec.id, game: t, view })
      if (!area || t.region !== game.current.region) continue
      const name = '--cx' + area.indexOf(t),
        cx = view.x + 'px'
      if (overview && ui.hud.style.getPropertyValue(name) !== cx) ui.hud.style.setProperty(name, cx)
    }
    sound.mode = mode
    sound.charge(b.phase === 'drag' ? b.charge : 0)
    for (const e of events)
      if (
        (overview && frames.some((f) => f.id === e.index)) ||
        e.index === game.selected ||
        e.kind === 'upgrade' ||
        e.kind === 'delivery'
      )
        sound.cue(e, overview ? 0.72 : e.index === game.selected ? 1 : 0.62)
    const tier = document.documentElement.dataset.low === '1' ? 'low' : quality === 'high' ? 'high' : 'auto'
    render.draw(frames, dt, mode, events, v, tier)
    feedback.clear()
    const { phase, charge, qteOpen, height, combo, y } = b
    const { coins } = game
    input.track(frames, camera.manual)
    const onScreen = v.x >= 0 && v.x <= w && v.ground >= 0 && v.ground <= h
    ui.position(
      v,
      onScreen &&
        !b.pendingChoice &&
        !b.serviceY &&
        !multi &&
        !overview &&
        !b.auto &&
        !b.autoFlight &&
        (phase === 'idle' || phase === 'drag'),
      onScreen && !multi && !overview && (phase === 'up' || phase === 'down' || phase === 'land'),
    )
    if (multi) ui.outline.dataset.stage = ''
    prompt(b, v, onScreen && !b.pendingChoice && !b.serviceY && !multi && !overview, mode)
    const data = {
      spring: b.spring.pull,
      service: b.serviceY > 0,
      phase,
      charge,
      qte: qteOpen,
      height,
      coins,
      combo,
      y,
      view: game.view,
      selected: game.selected,
      camera: camera.mode,
      moving: camera.moving,
      scale: v.floor,
      origin: v.originX,
      auto: b.auto,
      delivered: b.delivered,
      mode,
      flight: b.flightId,
      lit: b.litCount,
    }
    for (const [k, value] of Object.entries(data))
      if (ui.main.dataset[k] !== String(value)) ui.main.dataset[k] = String(value)
    const next = [
      game.noticeEnd > game.time ? game.notice : null,
      game.plannedStop,
      ...Object.values(game.controls),
      game.supply,
      game.assisted,
      ...game.coverage,
      b.autoHit,
      game.investment.skill,
      game.investment.keep,
      game.investment.backup,
      game.surprise.pending,
      game.surprise.award?.state,
      game.preparing?.join() ?? '-',
      game.view,
      game.selected,
      camera.moving,
      coins,
      ...game.teams.flatMap((t) => [t.target, t.policy, game.intent(t.id)]),
      game.pendingCrewSite,
      ...game.levels,
      ...game.buildings.flatMap((t) => [
        t.progress,
        t.height,
        t.autoFlight,
        t.delivering,
        t.delivered,
        t.pendingChoice,
        t.service.manual,
        t.service.trip,
        t.unlocked,
      ]),
    ].join()
    if (hudKey !== next) {
      hudKey = next
      hud++
      root.render(
        <Hud
          inspect={(id) => {
            const record = game.relicClaims.find((c) => c.id === id)
            if (record && !record.seen) {
              record.seen = true
              save()
              sound.ui()
            }
          }}
          prize={(id, action) => {
            sync()
            if (game.respond(id, action)) {
              save()
              sound.ui()
            }
          }}
          transfer={transfer}
          restart={restart}
          g={game}
          sound={sound}
          moving={camera.moving}
          navigate={navigate}
          onBuy={(i) => {
            sync()
            return game.buy(i)
          }}
          onChoose={(index, t) => {
            sync()
            if (t === null ? game.decline(index) : game.choose(index, t)) {
              save()
              sound.ui()
            }
          }}
          onAssign={(i, id) => {
            sync()
            return game.assign(i, id)
          }}
          onReset={() => camera.reset()}
        />,
      )
    }
  }
  function resume() {
    clock.hide(document.hidden || labPaused)
    last = performance.now()
    sound.hidden(document.hidden || labPaused)
    feedback.clear()
  }
  window.addEventListener('pagehide', save)
  const timer = persistent ? window.setInterval(save, 5000) : 0
  document.addEventListener('visibilitychange', resume)
  frame()
  if (import.meta.env.DEV)
    Object.assign(window, {
      __bu: {
        ...(lab
          ? {
              config: {
                ...lab,
                levels: game.levels,
                units: game.current.topK.length,
                speed: game.levels[1],
                saveKey,
              },
              reset: () => {
                resetting = true
                storage.removeItem(saveKey)
                storage.removeItem(saveKey + '.backup')
                location.reload()
              },
            }
          : {}),
        stats: () => ({ ...render.stats(), hud, visible: frames.length, pose: camera.pose }),
      },
    })
  const removePanel =
    import.meta.env.DEV && lab && metrics
      ? panel(
          params,
          (open) => {
            input.cancel()
            labPaused = open
            resume()
          },
          metrics.snapshot,
        )
      : undefined
  cleanup = () => {
    removePanel?.()
    warning.remove()
    if (import.meta.env.DEV) Reflect.deleteProperty(window, '__bu')
    clearInterval(timer)
    window.removeEventListener('pagehide', save)
    document.removeEventListener('visibilitychange', resume)
    ui.host.removeEventListener('pointerdown', sound.unlock, true)
    window.removeEventListener('keydown', sound.unlock, true)
    window.removeEventListener('keydown', toggle)
    sound.destroy()
    cancelAnimationFrame(raf)
    input.destroy()
    render.destroy()
    root.unmount()
  }
}
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    disposed = true
    cleanup()
  })
run()
