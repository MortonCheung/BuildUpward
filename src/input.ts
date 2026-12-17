import { paintWindow } from './prompt'
import { layout, type View } from './camera'
import type { Game } from './core/game'
export const chargeSeconds = 0.52
const movementKeys = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])
export function keyboardPan(keys: ReadonlySet<string>, dt: number) {
  const axis = (letter: string, arrow: string) => Number(keys.has(letter) || keys.has(arrow))
  const x = axis('KeyA', 'ArrowLeft') - axis('KeyD', 'ArrowRight')
  const y = axis('KeyW', 'ArrowUp') - axis('KeyS', 'ArrowDown')
  const step = (layout.keyboardPixelsPerSecond * dt) / Math.max(1, Math.hypot(x, y))
  return { dx: x * step, dy: y * step }
}
type Owner = {
  empty: boolean
  site: number
  start: number
  origin: number
  travel: number
  id: number | 'key'
}
export function bindInput(
  host: HTMLElement,
  game: Game,
  view: () => View,
  sync: (time?: number) => number,
  zoom: (x: number, y: number, delta: number) => void,
  focus: (x: number, y: number) => void,
  reset: () => void,
  pan: (dx: number, dy: number) => void,
  multi = false,
  motion?: Pick<import('./camera').DistrictCamera, 'keyboard' | 'stopKeys' | 'pinch'>,
) {
  const handlers = new AbortController()
  const opt = { signal: handlers.signal, passive: false }
  const lift = host.querySelector<HTMLElement>('[data-testid=lift]')!
  const base = host.querySelector<HTMLElement>('[data-testid=base]')!
  const edge = host.querySelector<HTMLElement>('#prompt')!
  const ui = (e: Event) =>
    e.target instanceof Element &&
    e.target.closest('button,summary,input,textarea,select,a,.ledger,[contenteditable=true],[role=dialog]')
  let owner: Owner | null = null,
    space = false
  let cameraDrag: { id: number; x: number; y: number; drag: boolean; middle: boolean } | null = null
  let pinch: { id: number; x: number; y: number } | null = null
  const held = new Set<string>()
  const blocked = () =>
    game.preparing !== null ||
    !!document.activeElement?.closest(
      'button,summary,input,textarea,select,[contenteditable=true],[role=dialog]',
    )
  window.addEventListener(
    'focusin',
    () => {
      if (blocked()) held.clear()
    },
    opt,
  )
  function cancel() {
    motion?.stopKeys()
    const other = pinch
    pinch = null
    if (other && host.hasPointerCapture(other.id)) host.releasePointerCapture(other.id)
    held.clear()
    const drag = cameraDrag
    cameraDrag = null
    if (drag && host.hasPointerCapture(drag.id)) host.releasePointerCapture(drag.id)
    const old = owner
    owner = null
    space = false
    if (!old) return
    if (old.empty) game.buildings[old.site].spring.held = false
    else game.buildings[old.site].cancel()
    if (typeof old.id === 'number' && lift.hasPointerCapture(old.id)) lift.releasePointerCapture(old.id)
  }
  let target = game.selected,
    locked = false,
    lastTarget = target
  const zones = new Map<number, HTMLElement>()
  function track(frames: { id: number; view: View }[], free = false) {
    const seen = new Set<number>()
    for (const { id, view: v } of frames) {
      const b = game.buildings[id]
      if (
        b.serviceY > 0 ||
        b.pendingChoice ||
        !b.unlocked ||
        b.auto ||
        b.autoFlight ||
        b.delivering ||
        v.x < 0 ||
        v.x > v.w ||
        v.ground < 0 ||
        v.ground > v.h
      )
        continue
      if (!multi && (id !== game.selected || game.view !== 'L1')) continue
      let z = zones.get(id)
      if (!z) {
        z = document.createElement('div')
        zones.set(id, z)
        host.append(z)
        z.className = 'control-site'
        z.dataset.site = String(id)
        z.addEventListener(
          'pointerdown',
          (e) => {
            if (!multi || owner || !e.isPrimary || e.button !== 0) return
            e.preventDefault()
            press(e.pointerId, e.clientY, true, e.timeStamp, id)
          },
          opt,
        )
      }
      if (multi) paintWindow(z, b)
      seen.add(id)
      if (z.hidden) z.hidden = false
      const active = multi ? target === id : true
      const clickable = multi && ['idle', 'up', 'down', 'land', 'drag'].includes(b.phase)
      const y = (b.phase === 'drag' ? v.bottom : v.ground) - v.ch / 2
      const name = active
        ? multi
          ? locked
            ? '锁定 · K'
            : '空格 · K 锁定'
          : frames.some((t) => t.id !== id && t.view.x > 0 && t.view.x < v.w)
            ? '空格'
            : ''
        : ''
      const label = b.qteOpen
        ? ''
        : b.qteSoon
          ? ''
          : b.phase === 'drag'
            ? Math.round(b.charge * 100) + '%'
            : b.attempt === 'early' && b.phase === 'down'
              ? '过早'
              : ''
      if (z.dataset.phase !== b.phase) z.dataset.phase = b.phase
      const text = multi ? [name, label].filter(Boolean).join(' · ') : name
      if (z.dataset.label !== text) z.dataset.label = text
      const css =
        'left:' +
        v.x +
        'px;top:' +
        y +
        'px;width:' +
        Math.max(48, v.cab + 8) +
        'px;height:' +
        Math.max(48, v.ch + 8) +
        'px;pointer-events:' +
        (clickable ? 'auto' : 'none')
      if (z.dataset.geometry !== css) {
        z.dataset.geometry = css
        z.style.cssText = css
      }
    }
    for (const [id, z] of zones) if (!seen.has(id) && !z.hidden) z.hidden = true
    if (multi && !free && (!zones.has(target) || zones.get(target)?.hidden)) {
      locked = false
      target = -1
    }
    const key = String(multi ? target : game.selected)
    if (host.dataset.keyboard !== key) host.dataset.keyboard = key
  }
  function press(
    id: Owner['id'],
    origin: number,
    canGrab: boolean,
    time: number,
    site = multi ? target : game.selected,
  ) {
    if (cameraDrag || owner || document.hidden || site < 0 || (!multi && game.view !== 'L1')) return
    const b = game.buildings[site]
    sync(time)
    const result = b.tryTap(),
      hit = result === 'accepted'
    const grabbed = result === 'outside' && canGrab && b.begin()
    if (id !== 'key' && (hit || grabbed)) {
      lastTarget = site
      if (!locked) target = site
    }
    const empty = !grabbed && result === 'outside' && b.grabSpring()
    if (!grabbed && !empty) return
    owner = { empty, id, site, start: game.time, origin, travel: view().drag }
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
  function pull(o: Owner, ratio: number) {
    const b = game.buildings[o.site]
    if (!o.empty) b.drag(ratio)
    else if (b.spring.held) b.spring.pull = Math.min(1, Math.max(0, ratio))
  }
  function move(e: PointerEvent) {
    const d = cameraDrag
    if (d && pinch && (e.pointerId === d.id || e.pointerId === pinch.id)) {
      const x = (d.x + pinch.x) / 2,
        y = (d.y + pinch.y) / 2,
        span = Math.hypot(d.x - pinch.x, d.y - pinch.y)
      const point = e.pointerId === d.id ? d : pinch
      point.x = e.clientX
      point.y = e.clientY
      const bounds = host.getBoundingClientRect()
      const next = Math.hypot(d.x - pinch.x, d.y - pinch.y)
      if (span > 4 && next > 4)
        motion?.pinch(
          x - bounds.left,
          y - bounds.top,
          next / span,
          (d.x + pinch.x) / 2 - x,
          (d.y + pinch.y) / 2 - y,
        )
      return
    }
    if (d?.id === e.pointerId) {
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y
      if (!d.drag && Math.hypot(dx, dy) < layout.deadZone) return
      d.drag = true
      d.x = e.clientX
      d.y = e.clientY
      pan(dx, dy)
      return
    }
    if (owner?.id !== e.pointerId) return
    if (e.cancelable) e.preventDefault()
    const dy = e.clientY - owner.origin
    pull(owner, dy < layout.deadZone ? 0 : Math.min(1, dy / owner.travel))
  }
  window.addEventListener('pointermove', move, opt)
  window.addEventListener(
    'pointerup',
    (e) => {
      if (pinch && (cameraDrag?.id === e.pointerId || pinch.id === e.pointerId)) {
        cancel()
        return
      }
      if (cameraDrag?.id === e.pointerId) {
        move(e)
        const d = cameraDrag
        cameraDrag = null
        const bounds = host.getBoundingClientRect()
        if (!d.drag && !d.middle) focus(d.x - bounds.left, d.y - bounds.top)
        return
      }
      if (owner?.id !== e.pointerId) return
      sync(e.timeStamp)
      move(e)
      if (owner.empty) game.buildings[owner.site].spring.held = false
      else game.buildings[owner.site].release()
      owner = null
    },
    opt,
  )
  function update(dt = 0) {
    if (dt > 0 && !cameraDrag) {
      if (blocked()) {
        held.clear()
        motion?.stopKeys()
      } else {
        const { dx, dy } = keyboardPan(held, 1)
        if (motion) motion.keyboard(dx, dy, dt)
        else if (dx || dy) pan(dx * dt, dy * dt)
      }
    }
    if (owner?.id === 'key') pull(owner, (game.time - owner.start) / chargeSeconds)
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
      if (movementKeys.has(e.code)) {
        if (blocked() || e.isComposing) return
        e.preventDefault()
        if (!e.repeat) held.add(e.code)
        return
      }
      if (e.code === 'Space' && (game.preparing || game.surprise.award)) {
        e.preventDefault()
        return
      }
      if (e.code === 'Space') {
        e.preventDefault()
        if (space || e.repeat) return
        space = true
        press('key', 0, true, e.timeStamp)
      }
      if (multi && e.code === 'KeyK' && !e.repeat && target >= 0) {
        locked = !locked
        if (!locked) target = lastTarget
      }
      if ((e.code === 'KeyR' || e.code === 'Digit0' || e.code === 'Numpad0') && !e.repeat) {
        held.clear()
        reset()
      }
      if (e.code === 'Equal' || e.code === 'Minus')
        zoom(view().x, view().ground, e.code === 'Equal' ? -180 : 180)
    },
    opt,
  )
  window.addEventListener(
    'keyup',
    (e) => {
      held.delete(e.code)
      if (e.code !== 'Space') return
      space = false
      if (owner?.id !== 'key') return
      e.preventDefault()
      sync(e.timeStamp)
      update()
      if (owner.empty) game.buildings[owner.site].spring.held = false
      else game.buildings[owner.site].release()
      owner = null
    },
    opt,
  )
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (motion && cameraDrag && !owner && !pinch && e.pointerType === 'touch' && !e.isPrimary && !ui(e)) {
        e.preventDefault()
        try {
          host.setPointerCapture(e.pointerId)
        } catch {
          return
        }
        cameraDrag.drag = true
        pinch = { id: e.pointerId, x: e.clientX, y: e.clientY }
        return
      }
      if (owner || cameraDrag || ![0, 1].includes(e.button) || !e.isPrimary || ui(e) || e.defaultPrevented)
        return
      e.preventDefault()
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      cameraDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false, middle: e.button === 1 }
      try {
        host.setPointerCapture(e.pointerId)
      } catch {
        cameraDrag = null
        return
      }
      motion?.stopKeys()
      pan(0, 0)
    },
    opt,
  )
  host.addEventListener(
    'wheel',
    (e) => {
      if (ui(e) || cameraDrag || owner) {
        if ((e.ctrlKey || e.metaKey) && e.cancelable) e.preventDefault()
        return
      }
      if (e.cancelable) e.preventDefault()
      const bounds = host.getBoundingClientRect()
      const factor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? bounds.height : 1
      zoom(e.clientX - bounds.left, e.clientY - bounds.top, e.deltaY * factor)
    },
    opt,
  )
  host.addEventListener(
    'lostpointercapture',
    (e) => {
      if (owner?.id === e.pointerId || cameraDrag?.id === e.pointerId || pinch?.id === e.pointerId) cancel()
    },
    opt,
  )
  window.addEventListener(
    'pointercancel',
    (e) => {
      if (owner?.id === e.pointerId || cameraDrag?.id === e.pointerId || pinch?.id === e.pointerId) cancel()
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
    track,
    select: (id: number) => {
      if (!locked) target = lastTarget = id
    },
    cancel,
    update,
    destroy() {
      cancel()
      handlers.abort()
    },
  }
}
