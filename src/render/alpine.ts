import { paint, rect } from './brush'
import { pose } from './actors'
const ink = '#1c3047',
  steel = '#537188',
  frost = '#b8e3ef',
  snow = '#f1fbff',
  red = '#e64630',
  lamp = '#ffbe48'
type Pen = CanvasRenderingContext2D
// Projected onto the existing mountain bounds. Broken buttresses share a single light direction.
export function glacier() {
  return paint(368, 576, (c) => {
    for (let y = 0; y < 576; y++) {
      const t = y / 576,
        noise = Math.round(Math.sin(y * 0.058) * 3 + Math.sin(y * 0.43))
      const ridge = Math.floor(260 - 36 * t + noise * t * 3)
      const a = Math.max(0, Math.floor(260 * (1 - t) - Math.sin(y * 0.025) * 9 * t + noise * t))
      const b = Math.min(368, Math.ceil(261 + 107 * t + noise * t * 2))
      for (let x = a; x < b; x++) {
        const face = x < ridge
        const seam = x + (face ? 0.44 : -0.24) * y + noise
        const facet = Math.floor(
          Math.sin(seam * 0.094) * 3 + Math.cos(seam * 0.38) + Math.sin((x + y) * 0.023) * 2,
        )
        const stripe = Math.sin(seam * 0.18 + y * 0.016) + Math.sin(seam * 0.041) * 2
        const ice = y < 150 + stripe * 37 + facet * 8 || (stripe > 2.12 && y < 425) || y > 520 + stripe * 10
        c.fillStyle = ice
          ? face
            ? facet > 0
              ? snow
              : '#d9eff5'
            : facet > 1
              ? frost
              : '#90b2c9'
          : face
            ? facet > 1
              ? '#90a8b9'
              : '#66839b'
            : facet > 0
              ? '#435f7d'
              : '#314966'
        c.fillRect(x, y, 1, 1)
      }
    }
    for (const [y, x, w] of [
      [187, 59, 215],
      [342, 16, 320],
      [466, 0, 355],
    ]) {
      for (let i = 0; i < 6; i++) rect(c, '#edfaff22', x + 6 * i, y + i * 3, w - 17 * i, 5 + i)
    }
  })
}
export function winterCrew() {
  return Array.from({ length: 12 }, (_, n) =>
    paint(24, 24, (c) => {
      pose(c, n)
      const y = n >= 8 ? [0, 0, 2, 1][n % 4] : n % 2
      rect(c, red, 3, 9 + y, 4, 9)
      rect(c, frost, 4, 10 + y, 2, 5)
      rect(c, ink, 7 + y, 5 + y, 10, 5)
      rect(c, '#5ad5ed', 10 + y, 6 + y, 6, 2)
      rect(c, snow, 6 + y, 10 + y, 10, 2)
    }),
  )
}
function rack(c: Pen, u: number, relay: boolean, deck = false) {
  for (const side of [0, 134]) {
    const r = (t: string, x: number, y: number, w: number, h: number) =>
      rect(c, t, side + (side ? 68 - x - w : x), y, w, h)
    const edge = relay ? 22 : 6
    r(ink, edge, 41, 68 - edge, 7)
    if (u >= 2) r(steel, edge, 0, 5, 41)
    if (u >= 3) r(ink, 61, 0, 7, 41)
    if (u >= 4) r(frost, edge, 2, 68 - edge, 3)
    if (u >= 5) r(steel, edge, 5, 68 - edge, 3)
    for (let j = 0; j < 4; j++)
      if (u >= 6 + j)
        for (let i = j * 4; i < j * 4 + 4; i++) {
          const x = edge + Math.floor(((58 - edge) * i) / 16)
          r(ink, x, 8 + 2 * i, 5, 3)
          r(steel, x, 38 - 2 * i, 4, 3)
        }
    if (u >= 10) r(snow, edge, 40, 68 - edge, 2)
    if (u >= 11) r(ink, edge + 4, 17, 50 - edge, 24)
    if (u >= 12) r(relay ? steel : red, edge + 6, 19, 46 - edge, 20)
    if (u >= 13) r(frost, edge + 6, 21, 46 - edge, 3)
    if (u >= 14) r(ink, edge + 8, 25, 42 - edge, 9)
    if (u >= 15) r(u === 21 ? lamp : frost, edge + 10, 26, 38 - edge, 5)
    if (u >= 16) r(ink, 52, 11, 6, 29)
    if (u >= 17) r(relay ? frost : lamp, 53, 12, 3, 23)
    if (u >= 18) r(snow, edge + 1, 15, 52 - edge, 3)
    if (u >= 19) r(red, 62, 0, 4, 10)
    if (u >= 20) {
      r(snow, edge - 3, 0, 71 - edge, 3)
      if (relay) {
        r(ink, 8, 11, 4, 33)
        r(ink, 6, 38, 23, 5)
        for (let i = 0; i < 10; i++) r(frost, i * 2, 9 + i, 4, 5)
        r(u === 21 ? lamp : red, 12, 4, 5, 5)
      } else for (let x = 11; x < 48; x += 9) r(ink, x, 28, 2, 13)
    }
    if (deck) {
      r(ink, 0, 34, 68, 13)
      r(snow, 0, 34, 68, 3)
      if (relay) {
        for (let i = 0; i < 11; i++)
          r(i < 5 ? snow : frost, i * 5, 19 - Math.floor(Math.sqrt(25 - (i - 5) ** 2) * 3), 5, 18)
        r(steel, 0, 18, 55, 4)
        r(red, 24, 1, 6, 33)
      } else
        for (const x of [2, 27]) {
          r(ink, x, 15, 24, 19)
          r(lamp, x + 2, 17, 20, 15)
          r(red, x + 10, 17, 4, 15)
        }
    }
  }
}
export function alpineSet(relay: boolean) {
  return [
    ...Array.from({ length: 21 }, (_, i) => paint(202, 48, (c) => rack(c, i + 1, relay))),
    ...[false, true].map((open) =>
      paint(48, 36, (c) => {
        const r = (t: string, x: number, y: number, w: number, h: number) => rect(c, t, x, y, w, h)
        r(ink, 4, 2, 40, 33)
        r(relay ? steel : red, 6, 5, 36, 24)
        r(ink, 1, 10, 46, 16)
        r(open ? lamp : '#67cce7', 9, 12, 30, 10)
        if (relay) {
          r(frost, 14, 1, 20, 8)
          r(ink, 21, 10, 6, 16)
        } else for (const x of [1, 16, 30, 44]) r(steel, x, 9, 3, 20)
        r(snow, 2, 2, 44, 3)
        r(frost, 6, 5, 5, 3)
        for (const x of [6, 35]) r(lamp, x, 28, 7, 4)
      }),
    ),
    paint(202, 48, (c) => rack(c, 21, relay, true)),
  ]
}
