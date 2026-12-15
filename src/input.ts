import { layout, type View, type Camera, type Site } from './camera'
type Controls = {
  begin: () => boolean; drag: (ratio: number) => void; cancel: () => void
  release: () => boolean; tap: () => boolean
}
type Hooks = {
  camera: Camera
  sites: () => Site[]
  selected: () => number
  select: (i: number) => boolean
  // 每次输入引起的状态同步（把游戏时间推进到当前时刻再读状态）。
  sync: () => void
  // 键盘按住蓄满所需秒数（可配置）。
  chargeSeconds: () => number
}
// 鼠标、键盘共享同一套核心状态机（begin/drag/release/tap），
// 输入层只负责把物理手势翻译成状态调用，禁止各自维护弹射逻辑。
export function bindInput(host: HTMLElement, game: Controls, view: () => View, hooks: Hooks) {
  const handlers = new AbortController()
  const opt = { signal: handlers.signal, passive: false }
  const lift = host.querySelector<HTMLElement>('[data-testid=lift]')!
  const base = host.querySelector<HTMLElement>('[data-testid=base]')!
  const editable = (e: Event) =>
    e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable=true]')
  const inHud = (e: Event) => e.target instanceof Element && e.target.closest('#hud')

  let active: number | null = null, origin = 0, downX = 0, downY = 0
  // 键盘蓄力：同一时刻只有一个输入源持有蓄力（spaceRole 不为空时鼠标不接管）。
  let spaceRole: 'none' | 'charge' | 'qte' = 'none'
  let spaceHeld = 0

  function cancel() {
    if (active !== null) {
      const id = active
      active = null
      if (lift.hasPointerCapture(id)) lift.releasePointerCapture(id)
    }
    if (spaceRole === 'charge') {
      spaceRole = 'none'
      spaceHeld = 0
    }
    game.cancel()
  }
  function start(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || active !== null) return
    e.preventDefault()
    hooks.sync()
    // QTE 优先命中；否则若键盘正在蓄力则不抢占（单一控制权）。
    if (game.tap() || e.currentTarget === base || spaceRole === 'charge' || !game.begin()) return
    active = e.pointerId
    origin = e.clientY
    downX = e.clientX
    downY = e.clientY
    try { lift.setPointerCapture(active) } catch { cancel() }
  }
  lift.addEventListener('pointerdown', start, opt)
  base.addEventListener('pointerdown', start, opt)
  function move(e: PointerEvent) {
    if (active !== e.pointerId) return
    if (e.cancelable) e.preventDefault()
    const dy = e.clientY - origin
    game.drag(dy < layout.deadZone ? 0 : Math.min(1, dy / view().drag))
  }
  window.addEventListener('pointermove', move, opt)
  window.addEventListener('pointerup', e => {
    if (active !== e.pointerId) return
    hooks.sync(); move(e); active = null
    game.release()
  }, opt)
  lift.addEventListener('lostpointercapture', e => { if (active === e.pointerId) cancel() }, opt)
  window.addEventListener('pointercancel', e => { if (active === e.pointerId) cancel() }, opt)
  for (const name of ['blur', 'resize', 'pagehide']) window.addEventListener(name, cancel, opt)
  document.addEventListener('visibilitychange', cancel, opt)
  window.visualViewport?.addEventListener('resize', cancel, opt)

  // ---- 键盘：空格蓄力 / 松手弹射 / QTE 判定 ----
  window.addEventListener('keydown', e => {
    if (e.code !== 'Space' || editable(e)) return
    e.preventDefault() // 阻止页面滚动
    if (e.repeat) return // 自动重复不重复判定
    hooks.sync()
    if (game.tap()) {
      // 本次按键被 QTE 消费；同一次按键不再触发普通蓄力。
      spaceRole = 'qte'
      return
    }
    if (spaceRole !== 'none' || active !== null) return
    if (game.begin()) {
      spaceRole = 'charge'
      spaceHeld = 0
    }
  }, opt)
  window.addEventListener('keyup', e => {
    if (e.code !== 'Space' || editable(e)) return
    e.preventDefault()
    const role = spaceRole
    spaceRole = 'none'
    spaceHeld = 0
    // QTE 按键的释放绝不能转化为发射；蓄力按键松开才发射。
    if (role === 'charge') {
      hooks.sync()
      game.release()
    }
  }, opt)

  // ---- 连续缩放：滚轮 / 触控板捏合（ctrl+wheel）/ Safari 双指手势 ----
  let pinch = 1
  host.addEventListener('wheel', e => {
    if (editable(e) || (e.target instanceof Element && e.target.closest('input[type=range]'))) return
    e.preventDefault()
    const k = e.ctrlKey ? 0.006 : 0.0011 // 捏合手势更灵敏
    hooks.camera.zoomBy(-e.deltaY * k)
  }, opt)
  host.addEventListener('gesturestart', e => {
    if (editable(e)) return
    e.preventDefault()
    pinch = 1
  }, opt)
  host.addEventListener('gesturechange', e => {
    if (editable(e)) return
    e.preventDefault()
    const g = e as unknown as { scale: number }
    hooks.camera.zoomBy((g.scale - pinch) * 0.6)
    pinch = g.scale
  }, opt)

  // ---- 点击建筑平滑聚焦；双击空白处复位 ----
  host.addEventListener('click', e => {
    if (editable(e) || inHud(e)) return
    if (e.target === lift || e.target === base) return
    if (Math.abs(e.clientX - downX) > 6 || Math.abs(e.clientY - downY) > 6) return
    hooks.sync()
    const picked = hooks.camera.pick(e.clientX, view().w, hooks.sites())
    if (picked === null) return
    if (picked === hooks.selected()) hooks.camera.restore()
    else if (hooks.select(picked)) hooks.camera.focus(picked, hooks.sites())
  }, opt)
  host.addEventListener('dblclick', e => {
    if (editable(e) || inHud(e)) return
    if (e.target === lift || e.target === base) return
    hooks.camera.restore()
  }, opt)

  // ---- 键盘辅助：+/- 缩放、0 复位 ----
  window.addEventListener('keydown', e => {
    if (editable(e) || e.ctrlKey || e.metaKey) return
    if (e.key === '+' || e.key === '=') { e.preventDefault(); hooks.camera.zoomBy(0.12) }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); hooks.camera.zoomBy(-0.12) }
    else if (e.key === '0' || e.key === 'Home') { e.preventDefault(); hooks.camera.restore() }
  }, opt)

  for (const name of ['dragstart', 'selectstart', 'gesturestart', 'gesturechange', 'contextmenu'])
    host.addEventListener(name, e => { if (!editable(e)) e.preventDefault() }, opt)
  host.addEventListener('wheel', e => { if (!editable(e) && (e.ctrlKey || e.metaKey)) e.preventDefault() }, opt)
  window.addEventListener('keydown', e => {
    if (!editable(e) && (e.ctrlKey || e.metaKey) && ['+', '=', '-', '0'].includes(e.key)) e.preventDefault()
  }, opt)

  return {
    cancel,
    // 键盘蓄力推进：按住时长决定蓄力程度，满蓄保持不自动发射。
    update(dt: number) {
      if (spaceRole !== 'charge') return
      spaceHeld += dt
      game.drag(Math.min(1, spaceHeld / hooks.chargeSeconds()))
    },
    destroy() { cancel(); handlers.abort() },
  }
}
