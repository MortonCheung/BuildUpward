import { layout, type View } from './camera'
import type { Game } from './core/game'
export const chargeSeconds = 0.52
type Owner = { site: number; start: number; origin: number; travel: number; id: number | 'key' }
export function bindInput(
  host: HTMLElement,
  game: Game,
  view: () => View,
  sync: (time?: number) => number,
  zoom: (x: number, y: number, delta: number) => void,
  focus: (x: number, y: number) => void,
  reset: () => void,
) {
  const handlers = new AbortController()
  const opt = { signal: handlers.signal, passive: false }
  const lift = host.querySelector<HTMLElement>('[data-testid=lift]')!
  const base = host.querySelector<HTMLElement>('[data-testid=base]')!
  const edge = host.querySelector<HTMLElement>('#prompt')!
  const ui = (e: Event) =>
    e.target instanceof Element &&
    e.target.closest('button,input,textarea,select,a,[contenteditable=true],[role=dialog]')
  let owner: Owner | null = null,
    space = false
  function cancel() {
    const old = owner
    owner = null
    space = false
    if (!old) return
    game.buildings[old.site].cancel()
    if (typeof old.id === 'number' && lift.hasPointerCapture(old.id)) lift.releasePointerCapture(old.id)
  }
  function press(id: Owner['id'], origin: number, canGrab: boolean, time: number) {
    if (owner || document.hidden) return
    const judging=game.current.phase==="land"||game.current.phase==="down"
    sync(time)
    if (game.tap() || judging || !canGrab || !game.begin()) return
    owner = { id, site: game.selected, start: game.time, origin, travel: view().drag }
    if (id !== 'key')
      try {
        lift.setPointerCapture(id)
      } catch {
        cancel()
      }
  }
  function start(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || owner) return
    e.preventDefault()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    press(e.pointerId, e.clientY, e.currentTarget === lift, e.timeStamp)
  }
  for (const el of [lift, base, edge]) el.addEventListener('pointerdown', start, opt)
  function move(e: PointerEvent) {
    if (owner?.id !== e.pointerId) return
    if (e.cancelable) e.preventDefault()
    const dy = e.clientY - owner.origin
    game.drag(dy < layout.deadZone ? 0 : Math.min(1, dy / owner.travel))
  }
  window.addEventListener('pointermove', move, opt)
  window.addEventListener(
    'pointerup',
    (e) => {
      if (owner?.id !== e.pointerId) return
      sync(e.timeStamp)
      move(e)
      owner = null
      game.release()
    },
    opt,
  )
  function update() {
    if (owner?.id === 'key') game.drag((game.time - owner.start) / chargeSeconds)
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (ui(e) || document.hidden) return
      if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '0'].includes(e.key)) {
        e.preventDefault()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (space || e.repeat) return
        space = true
        press('key', 0, true, e.timeStamp)
      }
      if (e.code === 'KeyR' && !e.repeat) reset()
      if (e.code === 'Equal' || e.code === 'Minus')
        zoom(view().x, view().ground, e.code === 'Equal' ? -180 : 180)
    },
    opt,
  )
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.code !== 'Space') return
      space = false
      if (owner?.id !== 'key') return
      e.preventDefault()
      sync(e.timeStamp)
      update()
      owner = null
      game.release()
    },
    opt,
  )
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (owner || e.button !== 0 || !e.isPrimary || ui(e) || e.defaultPrevented) return
      const bounds = host.getBoundingClientRect()
      focus(e.clientX - bounds.left, e.clientY - bounds.top)
    },
    opt,
  )
  host.addEventListener(
    'wheel',
    (e) => {
      if (ui(e) && !e.ctrlKey && !e.metaKey) return
      if (e.cancelable) e.preventDefault()
      const bounds = host.getBoundingClientRect()
      const factor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? bounds.height : 1
      zoom(e.clientX - bounds.left, e.clientY - bounds.top, e.deltaY * factor)
    },
    opt,
  )
  lift.addEventListener(
    'lostpointercapture',
    (e) => {
      if (owner?.id === e.pointerId) cancel()
    },
    opt,
  )
  window.addEventListener(
    'pointercancel',
    (e) => {
      if (owner?.id === e.pointerId) cancel()
    },
    opt,
  )
  for (const name of ['blur', 'resize', 'pagehide']) window.addEventListener(name, cancel, opt)
  document.addEventListener('visibilitychange', cancel, opt)
  window.visualViewport?.addEventListener('resize', cancel, opt)
  for (const name of ['dragstart', 'selectstart', 'gesturestart', 'gesturechange', 'contextmenu'])
    host.addEventListener(
      name,
      (e) => {
        if (!ui(e)) e.preventDefault()
      },
      opt,
    )
  return {
    cancel,
    update,
    destroy() {
      cancel()
      handlers.abort()
    },
  }
}
