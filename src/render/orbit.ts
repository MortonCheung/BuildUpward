import { paint, rect } from './brush'
const hull = '#2f365e',
  rim = '#9399c5',
  white = '#f8eeff',
  ink = '#121735',
  violet = '#bd91ff',
  cyan = '#4ce9fc',
  gold = '#ff9750'
type Pen = CanvasRenderingContext2D
// The truss has no backing wall. The cross members carry the work indication through vacuum.
function truss(c: Pen, u: number, dock: boolean, node = false) {
  for (const wing of [0, 134]) {
    const r = (t: string, x: number, y: number, w: number, h: number) =>
      rect(c, t, wing + (wing ? 68 - x - w : x), y, w, h)
    const signal = dock ? gold : cyan
    const left = dock ? 10 : 32
    r(hull, 55, 0, 13, 48)
    if (u >= 2) r(rim, 61, 0, 4, 48)
    if (u >= 3) r(white, 65, 0, 2, 48)
    if (u >= 4) r(hull, left, 0, 5, 48)
    if (u >= 5) r(rim, left + 1, 0, 2, 48)
    for (let i = 0; i < 10; i++)
      if (u >= 6 + i) {
        const x = left + 3 + Math.floor(((52 - left) * i) / 10)
        const y = dock ? i * 4 : 40 - i * 4
        r(hull, x, y, 8, 7)
        r(rim, x + 1, y + 1, 5, 2)
      }
    if (u >= 16) r(hull, left - 2, 39, 66 - left, 7)
    if (u >= 17) r(white, left, 40, 62 - left, 2)
    if (u >= 18) r(ink, 49, 31, 14, 16)
    if (u >= 19) r(rim, 50, 32, 12, 13)
    if (u >= 20) {
      r(u === 21 ? signal : ink, 52, 35, 8, 7)
      if (dock) {
        r(hull, 2, 3, 19, 9)
        r(gold, 3, 3, 5, 8)
        for (let i = 0; i < 3; i++) r(white, 10 + i * 4, 4, 2, 7)
      } else {
        r(violet, 24, 28, 12, 4)
        r(white, 26, 23, 2, 13)
      }
    }
    if (node) {
      r(ink, 1, 8, 63, 33)
      r(rim, 2, 11, 61, 27)
      if (dock) {
        r(hull, 0, 15, 52, 20)
        r(gold, 0, 19, 50, 11)
        r(ink, 0, 21, 41, 7)
        for (let x = 4; x < 60; x += 12) r(white, x, 9, 6, 4)
      } else {
        for (let x = 5; x < 55; x += 6) r(hull, x, 12, 4, 24)
        for (let i = 0; i < 7; i++) r(cyan, 2 + i * 9, 20 - Math.floor(Math.sin(i * 0.53) * 10), 9, 4)
        r(violet, 2, 33, 59, 4)
      }
    }
  }
}
export function orbitalSet(dock: boolean) {
  return [
    ...Array.from({ length: 21 }, (_, i) => paint(202, 48, (c) => truss(c, i + 1, dock))),
    ...[false, true].map((open) =>
      paint(48, 36, (c) => {
        const r = (t: string, x: number, y: number, w: number, h: number) => rect(c, t, x, y, w, h)
        if (dock) {
          r(ink, 2, 7, 44, 24)
          r(gold, 4, 9, 40, 19)
          for (const x of [0, 12, 32, 42]) {
            r(rim, x, 2, 6, 32)
            r(white, x, 2, 6, 3)
          }
          r(ink, 19, 9, 12, 18)
        } else {
          for (let i = 0; i < 8; i++) {
            r(i < 4 ? white : violet, 20 - i * 2, i * 2, 8 + i * 4, 34 - i * 4)
          }
          r(ink, 9, 13, 30, 10)
          r(cyan, 13, 15, 22, 4)
          for (const x of [1, 41]) r(violet, x, 19, 6, 13)
        }
        r(open ? cyan : rim, 20, 23, 9, 5)
      }),
    ),
    paint(202, 48, (c) => truss(c, 21, dock, true)),
  ]
}
export function track(dock: boolean) {
  return paint(66, 24, (c) => {
    for (const x of [0, 59]) {
      rect(c, hull, x, 0, 7, 24)
      rect(c, white, x + 2, 0, 2, 24)
      rect(c, dock ? gold : cyan, x, 3, 7, dock ? 10 : 4)
    }
    if (dock) rect(c, '#8599dd66', 7, 11, 52, 2)
    else for (const x of [12, 53]) rect(c, violet, x, 1, 1, 6)
  })
}
export function platform(dock: boolean) {
  return paint(256, 48, (c) => {
    for (const x of [0, 152]) {
      for (let j = 0; j < 9; j++) {
        rect(c, hull, x + j * 11, 6, 10, dock ? 20 : 14)
        rect(c, rim, x + j * 11, 6, 9, 3)
        rect(c, dock ? gold : violet, x + j * 11 + 2, 14, 4, 2)
      }
      rect(c, white, x, 0, 104, 4)
    }
    rect(c, ink, 88, 4, 80, 25)
    for (let i = 0; i < 8; i++) rect(c, dock ? rim : violet, 82 + 6 * i, 26 + 2 * i, 92 - 12 * i, 2)
  })
}
