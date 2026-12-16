import { contact, viewport, type View } from './camera'
export function surface() {
  const host = document.getElementById('root')!
  host.innerHTML = `<div id="world"></div>
 <main data-testid="game">
 <div data-testid="lift"></div><div data-testid="base"></div>
 <div id="contact"></div><div id="prompt"></div><div id="hud"></div></main>`
  const get = (q: string) => host.querySelector<HTMLElement>(q)!
  const world = get('#world'),
    hud = get('#hud'),
    main = get('main'),
    lift = get('[data-testid=lift]'),
    base = get('[data-testid=base]'),
    prompt = get('#prompt'),
    outline = get('#contact')
  let key = '',
    geometry = ''
  function fit() {
    const size = viewport(),
      { w, h, left, top, scale } = size
    const next = [w, h, left, top].join()
    if (key !== next) {
      key = next
      host.style.cssText = `width:${w}px;height:${h}px;left:${left}px;top:${top}px;--unit:${scale}px`
    }
    return size
  }
  function position(v: View, enabled: boolean, armed: boolean) {
    const { x, cab, ch, bottom, ground } = v
    const signature = [x, cab, ch, enabled ? bottom : 0, ground, enabled, armed].join()
    if (signature === geometry) return
    geometry = signature
    const zone = contact(v)
    lift.style.cssText = `left:${x}px;top:${(enabled ? bottom : ground) - ch / 2}px;width:${Math.max(44, cab + 8)}px;height:${Math.max(ch + 6, 44)}px;pointer-events:${enabled ? 'auto' : 'none'}`
    base.style.cssText = `left:${x}px;top:${zone.y}px;width:${Math.max(52, zone.width + 10)}px;height:${Math.max(52, zone.height + 10)}px;pointer-events:${armed ? 'auto' : 'none'}`
    outline.style.cssText = `left:${x}px;top:${zone.y}px;width:${zone.width}px;height:${zone.height}px`
  }
  return { host, world, hud, main, lift, base, prompt, outline, fit, position }
}
