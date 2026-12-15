import { Application, Graphics } from 'pixi.js'
import type { View } from './camera'
import type { Game } from './core/game'

const steel = 0x30343a,
  black = 0x202328,
  gray = 0x858b92,
  yellow = 0xffc529
export async function scene(host: HTMLElement) {
  const app = new Application()
  await app.init({
    width: innerWidth,
    height: innerHeight,
    autoStart: false,
    backgroundAlpha: 0,
    resolution: Math.min(devicePixelRatio, 2),
    autoDensity: true,
    antialias: true,
  })
  host.appendChild(app.canvas)
  const g = new Graphics()
  app.stage.addChild(g)
  const rect = (x: number, y: number, w: number, h: number, c: number) => g.rect(x, y, w, h).fill(c)
  const line = (x: number, y: number, a: number, b: number, width: number, color: number) =>
    g.moveTo(x, y).lineTo(a, b).stroke({ width, color })
  const rivet = (x: number, y: number, r: number, color: number) => g.circle(x, y, r).fill(color)
  function hazard(x: number, y: number, w: number, h: number) {
    rect(x, y, w, h, black)
    const step = w / Math.max(2, Math.round(w / (h * 2)))
    for (let i = x; i < x + w - 0.5; i += step)
      g.poly([i, y + h, i + step * 0.48, y, i + step * 0.94, y, i + step * 0.46, y + h]).fill(yellow)
  }
  let previous = ''
  function draw(game: Game, v: View) {
    const { w, h, x, ground: b, width: W, floor: F, cab: C, ch: H, bottom: B, pit } = v
    if (w !== app.screen.width || h !== app.screen.height) app.renderer.resize(w, h)
    // The leading wall follows the car. Only a crossed slab enters Top-K.
    const rising = Math.max(game.height, game.y)
    const roof = Math.ceil(rising),
      grow = 1 + rising - roof
    const key = [w, h, b, W, F, B, game.topK.join(), roof, grow, game.phase, game.qteOpen].join('/')
    if (previous === key) return
    previous = key
    g.clear()
    const u = W / 440,
      L = x - W / 2,
      S = C * 0.66,
      t = b - (roof - 1 + grow) * F
    // Ground section and lined spring well
    rect(0, b, w, h, 0xe1e4e7)
    rect(0, b, w, 3 * u, steel)
    for (let a = 0; a < w; a += 11 * u) line(a, b + 4 * u, a - 8 * u, b + 12 * u, 1, 0xb6bbc0)
    rect(x - S - 9 * u, b, S * 2 + 18 * u, pit + 8 * u, gray)
    rect(x - S, b, S * 2, pit, black)
    for (const sign of [-1, 1]) {
      const a = x + sign * (S - 9 * u)
      line(a, b, a, b + pit, 3 * u, 0x565b60)
      for (let i = 1; i < 10; i++)
        line(a, b + (pit * i) / 10, a - sign * (i % 5 ? 5 : 10) * u, b + (pit * i) / 10, 1.4 * u, gray)
    }
    // Beams, diagonal bracing, panels and glazing derived from Top-K
    for (let i = 1; i <= roof; i++) {
      const y = b - (i - 1) * F
      if (y < 0 || y > h + F) continue
      const f = i === roof ? F * grow : F
      const count = Math.max(1, game.count(i))
      for (const a of [L, x + S]) {
        const d = W / 2 - S
        rect(a, y - f, d, f, count === 1 ? 0xe6e9eb : count === 2 ? 0xcbd0d5 : 0x9da4ac)
        if (count < 3) {
          line(a + 6 * u, y - f, a + d - 6 * u, y, 5 * u, 0xaab0b7)
          line(a + 6 * u, y, a + d - 6 * u, y - f, 5 * u, 0xaab0b7)
          if (count === 2) rect(a, y - f * 0.42, d, f * 0.42, 0xb6bcc2)
        } else {
          rect(a + 14 * u, y - f * 0.84, d - 28 * u, f * 0.62, steel)
          for (let j = 0; j < 3; j++) {
            const pane = (d - 34 * u) / 3
            rect(
              a + 17 * u + pane * j,
              y - f * 0.84 + 3 * u,
              pane - 3 * u,
              Math.max(0, f * 0.62 - 6 * u),
              count === 4 ? 0xf0f2f3 : 0x737b83,
            )
          }
        }
        rect(a, y - f, 12 * u, f, steel)
        rect(a + d - 12 * u, y - f, 12 * u, f, steel)
        rect(a - 5 * u, y - f - 5 * u, d + 10 * u, 10 * u, steel)
        rect(a - 5 * u, y - f - 5 * u, d + 10 * u, 2 * u, 0x666d74)
        for (const k of [a + 6 * u, a + d - 6 * u]) rivet(k, y - f, 2 * u, 0xbcc2c8)
      }
    }
    // Open shaft and guide rails
    const head = Math.min(t, B - H - 5 * u)
    rect(x - S, head, S * 2, b - head, black)
    for (const sign of [-1, 1]) {
      const a = x + sign * (S - 9 * u)
      line(a, head, a, b, 4 * u, gray)
      line(x + sign * C * 0.19, head, x + sign * C * 0.19, Math.min(b, B), 2 * u, 0x555b61)
      for (let i = 0; i < roof; i++) {
        const y = b - i * F
        line(a - 5 * u, y - 4 * u, a + 5 * u, y - 4 * u, 5 * u, 0xb2b7bb)
      }
      const start = sign < 0 ? L : x + S,
        span = W / 2 - S
      rect(start - 12 * u, b - 8 * u, span + 24 * u, 16 * u, steel)
      hazard(start + span * 0.26, b - 7 * u, span * 0.48, 12 * u)
      for (let j = 0; j <= 4; j++) rect(start + (j * span) / 4 - 1.5 * u, t - 26 * u, 3 * u, 23 * u, steel)
      for (const dy of [15, 26]) rect(start, t - dy * u, span, 2.5 * u, steel)
      rect(start - 7 * u, t - 9 * u, span + 14 * u, 6 * u, black)
    }
    rect(x - S - 6 * u, head - 9 * u, S * 2 + 12 * u, 10 * u, steel)
    // Spring follows compression, with a fixed seat in the pit
    const seat = b + pit - 12 * u,
      cap = Math.max(b, B)
    const coil = C * 0.32
    for (let i = 0; i < 12; i++) {
      const pos = (j: number) => cap + 6 * u + ((seat - cap - 6 * u) * j) / 12
      line(
        x + (i % 2 ? coil : -coil),
        pos(i),
        x + (i % 2 ? -coil : coil),
        pos(i + 1),
        6 * u,
        i % 2 ? 0x969da6 : 0xe2e5e8,
      )
    }
    rect(x - C * 0.42, seat, C * 0.84, 10 * u, gray)
    rect(x - C * 0.52, cap, C * 1.04, 8 * u, game.qteOpen ? yellow : 0xd3d7dc)
    // Car, handles and directional mark
    const left = x - C / 2,
      top = B - H
    g.roundRect(left, top, C, H, 5 * u)
      .fill(yellow)
      .stroke({ color: black, width: 4 * u })
    rect(left + 3 * u, top + 2 * u, C - 6 * u, 4 * u, 0xffe283)
    rect(left + 3 * u, B - 8 * u, C - 6 * u, 6 * u, 0xe29b12)
    for (const sign of [-1, 1]) {
      for (const j of [0.19, 0.81]) rivet(x + sign * C * 0.405, top + j * H, 2.6 * u, steel)
      rect(x + sign * C * 0.5 - 3 * u, top + H * 0.26, 6 * u, H * 0.48, steel)
    }
    for (const j of [0.34, 0.54]) {
      const y = top + H * j
      g.moveTo(x - H * 0.205, y + H * 0.13)
        .lineTo(x, y)
        .lineTo(x + H * 0.205, y + H * 0.13)
        .stroke({ color: black, width: H * 0.078, join: 'miter' })
    }
    app.render()
  }
  return draw
}
