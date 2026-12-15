import { Hud } from './Hud'
import { Sound } from './audio'
import { createPrompt } from './prompt'
import { createRoot } from 'react-dom/client'
import { Feedback } from './feedback'
import { Game } from './core/game'
import { rules } from './core/config'
import { world } from './core/world'
import { surface } from './surface'
import { Camera } from './camera'
import { bindInput } from './input'
import { scene } from './scene'
import './style.css'
import { PROFILES } from './core/content'
import { LAB_PRESETS, createPreset } from './core/lab'
import {
  loadMeta, saveMeta, loadSettings, saveSettings, saveGame, loadGame, hasSave, clearRun,
  exportSave, importSave, SAVE_PREFIX, type Settings,
} from './core/save'
import { RELIC_SLOTS } from './core/relics'

const params = new URLSearchParams(location.search)
const stress = Number(params.get('stress'))
const initialProfile = params.get('profile') ?? 'preview'
const ui = surface()
const root = createRoot(ui.hud)
const camera = new Camera()
const feedback = new Feedback()
const sound = new Sound()
let settings = loadSettings()
sound.set(settings.volume, settings.muted)
let game: Game | null = null
let disposed = false
let cleanup: (() => void) | null = null
let lastSave = 0
let saveError = ''
let paused = false
let menuOpen = false
let feelMode: 'A' | 'B' = 'B'
let activeProfile = initialProfile in PROFILES ? initialProfile : 'preview'
let meta = loadMeta()

// 版本标记：供 E2E 确认连接的是本次实验代码，而不是旧服务。
const BUILD_ID = `explore-${Date.now().toString(36)}`
document.documentElement.dataset.build = BUILD_ID

function toast(msg: string) {
  const el = document.createElement('div')
  el.className = 'toast'
  el.textContent = msg
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 2600)
}

function persist() {
  if (!game) return
  game.paused = false
  const r = saveGame(game, settings)
  if (!r.ok && r.error !== saveError) {
    saveError = r.error ?? '保存失败'
    toast('存档写入失败：' + saveError)
  } else if (r.ok) saveError = ''
  lastSave = performance.now()
}

function newGame(profile: string, lab = false) {
  if (!lab) {
    clearRun(profile, false)
    meta = loadMeta()
  }
  const g = new Game({
    profile, seed: 1 + Math.floor(Math.random() * 1000), meta,
    activeRelics: meta.unlockedRelics.slice(0, RELIC_SLOTS), lab,
  })
  if (params.has('share')) g.landingShare = 0
  mountGame(g)
  persist()
}

function continueGame(profile: string, lab = false): boolean {
  const loaded = loadGame(profile, lab)
  if (!loaded.envelope) {
    if (loaded.error) toast(loaded.error)
    return false
  }
  meta = loaded.envelope.meta ?? meta
  saveMeta(meta)
  settings = { ...settings, ...(loaded.envelope.settings ?? {}) }
  sound.set(settings.volume, settings.muted)
  const g = new Game({ profile, meta, lab, seed: loaded.envelope.run.runSeed })
  g.restore(loaded.envelope.run)
  mountGame(g)
  if (loaded.recovered) toast('已从上一份备份恢复存档')
  return true
}

function openLabPreset(id: string) {
  const g = createPreset(id, activeProfile)
  if (!g) return
  mountGame(g)
  persist()
  toast(`Lab 预设：${LAB_PRESETS.find(p => p.id === id)?.name}（实验档，不影响正常进度）`)
}

function backToMenu() {
  persist()
  if (cleanup) { cleanup(); cleanup = null }
  game = null
  renderMenu()
}

function renderMenu() {
  paused = true
  const has = hasSave(activeProfile)
  const metaOwned = meta.unlockedRelics.length
  root.render(<MainMenu
    profile={activeProfile} setProfile={p => { activeProfile = p; renderMenu() }}
    hasSave={has} metaOwned={metaOwned}
    onContinue={() => { if (!continueGame(activeProfile)) newGame(activeProfile) }}
    onNew={() => {
      if (has && !confirm('开始新周目？当前正常档会先自动备份，再重新开始（永久遗物与收藏保留）。')) return
      newGame(activeProfile)
    }}
    onBack={() => { if (game) { paused = false; renderGameHud() } }}
    onLab={id => openLabPreset(id)}
    onOpenSettings={() => renderSettings()}
    onExport={() => {
      try {
        const text = exportSave(activeProfile)
        navigator.clipboard?.writeText(text)
        toast('存档 JSON 已复制到剪贴板')
      } catch (e) { toast((e as Error).message) }
    }}
    onImport={async () => {
      const text = window.prompt('粘贴存档 JSON（仅接受本实验版本）')
      if (!text) return
      try {
        const data = importSave(text)
        const { writeImported } = await import('./core/save')
        writeImported(data)
        meta = data.meta
        toast('存档已导入，点击继续游戏')
        renderMenu()
      } catch (e) { toast('导入失败：' + (e as Error).message) }
    }}  />)
}

function renderSettings() {
  root.render(<SettingsPanel settings={settings} onChange={s => {
    settings = s; saveSettings(s); sound.set(s.volume, s.muted)
  }} onBack={renderMenu} />)
}

// ---- Pixi / 游戏循环 ----
let raf = 0
let last = performance.now()
let hudKey = ''
let hud = 0
let render: Awaited<ReturnType<typeof scene>> | null = null
let prompt: ReturnType<typeof createPrompt> | null = null
let input: ReturnType<typeof bindInput> | null = null
let events = feedback.events

async function mountGame(g: Game) {
  if (cleanup) { cleanup(); cleanup = null }
  game = g
  paused = false
  menuOpen = false
  g.onEvent = e => feedback.push(e)
  g.autosave = () => {
    // 关键事务后立即持久化（节流 400ms，避免同一帧多次写 localStorage）。
    const now = performance.now()
    if (now - lastSave > 400) { persist(); lastSave = now }
  }
  if (!render) render = await scene(ui.world)
  if (disposed) return
  if (!prompt) prompt = createPrompt(ui.prompt, ui.base)
  const initialView = camera.frame(game.current, window.innerWidth, window.innerHeight, game.current.def.x)
  prompt(game.current as any, initialView, true, 'B')
  last = performance.now()
  if (!input) {
    input = bindInput(ui.host, {
      begin: () => game!.begin(), drag: r => game!.drag(r), cancel: () => game!.cancel(),
      release: () => game!.release(), tap: () => game!.tap(),
    }, () => view, {
      camera, sites, selected: () => game!.selected,
      select: i => { const ok = game!.select(i); if (ok) camera.focus(i, sites()); return ok },
      sync: () => { const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!paused && !anyModalOpen()) game!.tick(dt); return dt },
      chargeSeconds: () => rules.keyChargeSeconds,
    })
  }
  ui.host.addEventListener('pointerdown', sound.unlock, true)
  ui.host.addEventListener('keydown', sound.unlock, true)
  window.addEventListener('keydown', globalKeys)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', persist)
  hudKey = ''
  loop()
}

function anyModalOpen() {
  return menuOpen || !!document.querySelector('.modal-backdrop,[data-testid=main-menu]')
}

function globalKeys(e: KeyboardEvent) {
  if (e.code === 'KeyF' && e.shiftKey && !e.repeat) {
    feelMode = feelMode === 'A' ? 'B' : 'A'
    toast(`手感对照方案 ${feelMode}（仅表现层）`)
    hudKey = ''
  }
  if (e.code === 'Escape' && game) {
    // HUD 自己处理面板 Esc；这里只负责菜单。
    if (menuOpen) { menuOpen = false; paused = false; renderGameHud() }
  }
}

function onVisibility() {
  if (document.hidden) persist()
  last = performance.now()
}

const sites = () => game ? game.buildings.filter(b => b.started).map(b => ({
  x: b.def.x, height: b.height,
})) : []

let view = { w: 1440, h: 900, x: 760, ground: 680, width: 300, floor: 40, drag: 50, cab: 30, ch: 30, bottom: 0, pit: 40, top: 0, worldX: 0 } as any

function loop() {
  if (disposed || !game) return
  cancelAnimationFrame(raf)
  const now = performance.now()
  let dt = (now - last) / 1000
  last = now
  dt = Math.min(dt, 0.25)
  if (!paused && !anyModalOpen() && !document.hidden) game.tick(dt)
  const { w, h } = ui.fit()
  const g = game
  const all = sites()
  camera.tick(dt, w, h, all, g.selected)
  // L3 大地图：直接显示 DOM 地图，世界镜头拉到最远，不参与收益。
  const level = camera.view
  if (g.view !== 'L3' && g.current.phase !== 'drag') {
    if (level === 'L2' && g.view === 'L1') g.overview()
    else if (level === 'L1' && g.view === 'L2') g.select(g.selected)
  }
  const overview = g.view === 'L2' || g.view === 'L3'
  const interactive = !overview && !camera.moving
  const visible = g.view === 'L3' ? [] : interactive
    ? [g.current]
    : g.buildings.filter(b => b.started && g.stageUnlocked[b.def.stage])
  const frames = visible.map(b => ({
    id: b.id, game: b, stage: b.def.stage,
    view: camera.frame(b, w, h, b.def.x),
  }))
  view = frames.find(f => f.game === g.current)?.view ?? camera.frame(g.current, w, h, g.current.def.x)
  input?.update(dt)
  sound.charge(g.current.phase === 'drag' ? g.current.charge : 0)
  sound.mode = feelMode
  for (const e of events) if (overview || e.index === g.selected || ['upgrade', 'delivery', 'ending', 'stage', 'debt', 'relic'].includes(e.kind)) sound.cue(e as any)
  render?.draw(frames, dt, feelMode, events as any)
  feedback.clear()
  const b = g.current
  ui.position(view, !b.auto && !b.delivered && (b.phase === 'idle' || b.phase === 'drag'), b.qteOpen)
  prompt?.(b as any, view, interactive, feelMode)
  const data = {
    phase: b.phase, charge: b.charge, qte: b.qteOpen, height: b.height,
    coins: g.coins, combo: b.combo, y: b.y, view: g.view, selected: g.selected,
    moving: camera.moving, auto: b.auto, delivered: b.delivered, mode: feelMode,
    profile: g.profile.id, lab: g.lab, stage: g.currentStage,
  }
  for (const [k, value] of Object.entries(data)) if (ui.main.dataset[k] !== String(value)) ui.main.dataset[k] = String(value)
  const next = [
    g.view, g.selected, camera.moving, g.coins, g.pendingTalents, g.ending, g.currentStage,
    g.debt, g.escrow, g.crewRoster.length, g.newStageNotice, g.labTag,
    ...g.levels, ...g.buildings.flatMap(x => [x.progress, x.height, x.autoFlight, x.delivering, x.delivered, x.started, x.manualHold, x.autoEnabled]),
    ...g.offers.map(o => o.options.join()),
  ].join()
  if (hudKey !== next) {
    hudKey = next; hud++
    renderGameHud()
  }
  if (now - lastSave > 15000) persist()
  raf = requestAnimationFrame(loop)
}

function renderGameHud() {
  if (!game) return
  root.render(<Hud g={game} moving={camera.moving} actions={{
    settings,
    setSettings: s => { settings = s; saveSettings(s); sound.set(s.volume, s.muted) },
    navigate: i => {
      if (camera.moving) return
      last = performance.now()
      input?.cancel()
      if (i === null) { game!.overview(); camera.overview() }
      else if (i === -1) { game!.map() }
      else if (game!.select(i)) camera.focus(i, sites())
      hudKey = ''
    },
    start: i => { game!.startBuilding(i); hudKey = '' },
    openMap: () => { game!.map(); hudKey = '' },
    openMenu: () => { menuOpen = true; renderPauseMenu() },
    save: () => { persist(); toast('已保存') },
    notify: () => {},
    equipRelics: ids => { if (game && !game.fakeEndingSeen) game.activeRelics = ids },
    prestige: doPrestige,
  }} />)
}

function renderPauseMenu() {
  if (!game) return
  root.render(<MainMenu
    profile={activeProfile} setProfile={() => {}} inGame
    hasSave onContinue={() => { menuOpen = false; paused = false; last = performance.now(); renderGameHud() }}
    onNew={() => { if (confirm('放弃本周目并重新开始？当前进度会先备份。')) { persist(); newGame(activeProfile) } }}
    onBack={() => { menuOpen = false; renderGameHud() }}
    onLab={id => { if (confirm('切换到 Lab 预设？当前正常档已自动保存。')) openLabPreset(id) }}
    onOpenSettings={renderSettings}
    onExport={() => { try { navigator.clipboard?.writeText(JSON.stringify(game!.serialize())); toast('当前周目快照已复制（含 envelope 请用主菜单导出）') } catch { /* ignore */ } }}
    onImport={() => toast('请回到主菜单导入完整存档')}
    onMainMenu={backToMenu}
  />)
}

function doPrestige() {
  const g = game
  if (!g) return
  if (!g.fakeEndingSeen) { toast('首次抵达深空信标并看到结局后才能开启下一周目'); return }
  if (!confirm('开启下一周目？金币/建筑/技能/天赋重置，遗物、永久收藏与债务保留。旧档已备份。')) return
  persist()
  const metaNext = g.meta
  const debt = g.debt, escrow = g.escrow
  const next = g.prestige()
  next.meta = metaNext
  next.debt = debt
  next.escrow = escrow
  meta = metaNext
  mountGame(next)
  persist()
  toast(`第 ${next.meta.totalRuns + 1} 周目开始；已装备：${next.activeRelics.length} 件遗物`)
}

// ---- 菜单 / 设置 UI ----
function MainMenu(props: {
  profile: string; setProfile: (p: string) => void; hasSave?: boolean; metaOwned?: number; inGame?: boolean
  onContinue: () => void; onNew: () => void; onBack?: () => void; onMainMenu?: () => void
  onLab: (id: string) => void; onOpenSettings: () => void; onExport: () => void; onImport: () => void
}) {
  const [labOpen, setLabOpen] = useStateSafe(false)
  const p = PROFILES[props.profile] ?? PROFILES.preview
  return <div className="menu-screen" data-testid="main-menu">
    <div className="menu-bg-grid" />
    <header className="menu-title">
      <p className="eyebrow">BUILD UPWARD · EXPLORATION LAB</p>
      <h1>向上施工</h1>
      <p className="subtitle">五阶段完整循环实验 · 居民楼 → CBD → 珠峰 → 月球 → 太阳系外</p>
      <p className="build">实验分支 / 存档前缀 {SAVE_PREFIX} / 非策划定稿</p>
    </header>
    <div className="menu-layout">
      <section className="menu-main">
        {props.inGame ? <>
          <button className="menu-primary" onClick={props.onContinue}>返回施工</button>
          <button onClick={props.onMainMenu}>保存并回到主菜单</button>
          <button onClick={props.onNew}>重新开始本周目</button>
        </> : <>
          <button className="menu-primary" onClick={props.onContinue} data-testid="menu-continue">{props.hasSave ? '继续游戏' : '开始新施工'}</button>
          {props.hasSave && <button onClick={props.onNew}>开启新周目（覆盖当前周目）</button>}
        </>}
        <div className="profile-select">
          <h3>数值配置</h3>
          {Object.values(PROFILES).filter(x => x.id !== 'legacy').map(x => <button key={x.id}
            className={props.profile === x.id ? 'selected' : ''}
            onClick={() => props.setProfile(x.id)} disabled={props.inGame}>
            <b>{x.label}</b><span>{x.description}</span>
          </button>)}
        </div>
        <div className="menu-row">
          <button onClick={props.onOpenSettings}>设置</button>
          <button onClick={props.onExport}>导出存档</button>
          {!props.inGame && <button onClick={props.onImport}>导入存档</button>}
        </div>
        <p className="muted">永久遗物收藏 {props.metaOwned ?? 0}/12 · 自动存档每 15 秒及关键操作后写入本地</p>
      </section>
      <section className="menu-lab">
        <div className="lab-head"><h2>独立 Lab 实验台</h2><p>所有预设写入独立实验存档，不影响正常进度。模拟预设使用真实核心。</p></div>
        <div className="lab-list">
          {LAB_PRESETS.map(x => <button key={x.id} onClick={() => props.onLab(x.id)} data-testid={'lab-' + x.id}>
            <b>{x.name}</b><span>{x.description}</span>
          </button>)}
        </div>
      </section>
    </div>
  </div>
}

function SettingsPanel({ settings, onChange, onBack }: { settings: Settings; onChange: (s: Settings) => void; onBack: () => void }) {
  return <div className="menu-screen settings-screen">
    <header className="menu-title"><h1>设置</h1></header>
    <section className="settings-card">
      <label>音效音量 <input type="range" min="0" max="1" step="0.01" value={settings.muted ? 0 : settings.volume}
        onChange={e => onChange({ ...settings, volume: Number(e.target.value), muted: false })} /></label>
      <label><input type="checkbox" checked={settings.muted} onChange={e => onChange({ ...settings, muted: e.target.checked })} /> 静音</label>
      <label><input type="checkbox" checked={settings.reducedMotion} onChange={e => onChange({ ...settings, reducedMotion: e.target.checked })} /> 减少震动与闪光</label>
      <label><input type="checkbox" checked={settings.numberFormat === 'full'} onChange={e => onChange({ ...settings, numberFormat: e.target.checked ? 'full' : 'compact' })} /> 显示完整数字</label>
      <label><input type="checkbox" checked={settings.tutorial} onChange={e => onChange({ ...settings, tutorial: e.target.checked })} /> 显示情境教学提示</label>
      <button className="menu-primary" onClick={onBack}>返回</button>
      <p className="muted">实验版默认关闭离线收益；切到后台立即保存，恢复后不补算离开期间的运营与债务。</p>
    </section>
  </div>
}

// 避免为菜单额外引入状态库的轻量 hook。
import { useState } from 'react'
function useStateSafe<T>(v: T) { return useState<T>(v) }

// ---- 启动：有存档则停在主菜单，让玩家选择继续/新游戏/Lab；?autostart=1 直接继续或新开 ----
async function boot() {
  const auto = params.get('autostart') === '1'
  if (auto) {
    if (!continueGame(activeProfile)) newGame(activeProfile)
  } else {
    paused = true
    renderMenu()
  }
  // 仅供自动化与诊断：只读快照和受限命令入口（不改变存档隔离）。
  Object.assign(window, {
    __bu: {
      build: BUILD_ID,
      savePrefix: SAVE_PREFIX,
      stats: () => ({ hud, visible: 0, build: BUILD_ID, ...(render?.stats() ?? {}) }),
      game: () => game,
      snapshot: () => game?.snapshot(),
      profiles: Object.keys(PROFILES),
      preset: (id: string) => openLabPreset(id),
      save: persist,
    },
  })
  if (Number.isSafeInteger(stress) && stress > 0 && game) {
    // stress 仅影响新开的一局：重新以压力高度构造并保留正常档位标识。
    const g = new Game({ profile: 'legacy', stressFloors: stress, meta, lab: true })
    mountGame(g)
  }
}

if (import.meta.hot) import.meta.hot.dispose(() => {
  disposed = true
  cancelAnimationFrame(raf)
  persist()
  input?.destroy()
  sound.destroy()
  render?.destroy()
  root.unmount()
  window.removeEventListener('keydown', globalKeys)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('pagehide', persist)
})
boot()
