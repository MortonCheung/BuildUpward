import type { Game } from './core/game'
import { layout, type View } from './camera'

export function bindInput(
  game: Game,
  lift: HTMLElement,
  base: HTMLElement,
  view: () => View,
  sync: () => void,
) {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  let active: number | null = null,
    origin = 0
  const cancel = () => {
    if (active === null) return
    const id = active
    active = null
    game.cancel()
    if (lift.hasPointerCapture(id)) lift.releasePointerCapture(id)
  }
  lift.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0 || active !== null) return
      sync()
      if (game.phase !== 'idle') {
        game.tap()
        return
      }
      origin = e.clientY
      active = e.pointerId
      lift.setPointerCapture(active)
      game.begin()
    },
    options,
  )
  function move(e: PointerEvent) {
    if (active !== e.pointerId) return
    const dy = e.clientY - origin
    game.drag(dy < layout.deadZone ? 0 : dy / view().drag)
  }
  lift.addEventListener('pointermove', move, options)
  lift.addEventListener(
    'pointerup',
    (e) => {
      if (active !== e.pointerId) return
      sync()
      move(e)
      active = null
      game.release()
    },
    options,
  )
  base.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button === 0 && e.isPrimary && active === null) {
        sync()
        game.tap()
      }
    },
    options,
  )
  for (const event of ['lostpointercapture', 'pointercancel']) lift.addEventListener(event, cancel, options)
  for (const event of ['blur', 'resize', 'pagehide']) window.addEventListener(event, cancel, options)
  document.addEventListener('visibilitychange', cancel, options)
  return () => controller.abort()
}
