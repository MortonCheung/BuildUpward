// Original 48 px grid. Two mirrored wings leave the playable shaft unobstructed.
import { rect, paint } from './brush'
const steel = '#14283e',
  blue = '#396283',
  ice = '#97e3ef',
  warm = '#ffe7a0',
  coral = '#ed6355'
type Pen = CanvasRenderingContext2D
export function cbdFloor(c: Pen, u: number, mall: boolean, deck = false) {
  const lit = u === 21
  for (const wing of [0, 134]) {
    const r = (t: string, x: number, y: number, w: number, h: number) =>
      rect(c, t, wing + (wing ? 68 - x - w : x), y, w, h)
    const edge = mall ? 6 : 1
    r(steel, 0, 41, 68, 7)
    r(mall ? coral : ice, 1, 42, 66, 2)
    if (u >= 2) r(blue, edge, 0, 5, 41)
    if (u >= 3) r(steel, 61, 0, 7, 41)
    if (u >= 4) r(steel, edge, 0, 68 - edge, 5)
    if (u >= 5) for (let i = 0; i < 10; i++) r(blue, edge + 4 + i * 5, 36 - i * 3, 6, 3)
    for (let i = 0; i < 4; i++)
      if (u >= 6 + i) {
        const x = 10 + 13 * i
        r(steel, x, 5, 13, 36)
        r(lit ? (mall ? '#ed9973' : '#5dbbc8') : blue, x + 1, 6, 12, 34)
        r(lit ? warm : '#75a5bb', x + 2, 7, 10, 6)
      }
    if (u >= 10) r(ice, edge + 1, 1, 2, 39)
    if (u >= 11) r(mall ? '#af3645' : steel, 9, 29, 50, 5)
    if (u >= 12) for (const x of [13, 39]) r(steel, x, 34, 4, 7)
    if (u >= 13) r(warm, 10, 28, 48, 2)
    if (u >= 14)
      for (const x of [15, 41]) {
        r(steel, x, 18, 13, 10)
        r(lit ? (mall ? coral : ice) : '#68849a', x + 2, 19, 9, 6)
      }
    if (u >= 15) r(steel, 33, 6, 3, 35)
    if (u >= 16) r(mall ? coral : '#256380', edge, 2, 64 - edge, 7)
    if (u >= 17) for (let i = 0; i < 5; i++) r(mall ? warm : ice, edge + i * 11, 3, 6, mall ? 8 : 2)
    if (u >= 18) r(ice, 62, 8, 2, 30)
    if (u >= 19) for (let i = 0; i < 6; i++) r('#ffffff50', 13 + 2 * i, 16 - i, 4, 2)
    if (u >= 20) {
      if (mall) {
        r(steel, 0, 8, 12, 26)
        r(coral, 2, 10, 8, 22)
        for (let y = 12; y < 30; y += 6) r(warm, 4, y, 4, 4)
        r(warm, 0, 40, 68, 2)
      } else {
        r(steel, 0, 0, 6, 48)
        r(ice, 2, 0, 2, 48)
      }
    }
    if (lit) {
      // A clerk behind the counter or a seated operator behind a display.
      const x = wing ? 45 : 21
      r(steel, x - 3, 13, 9, 9)
      r('#ffbd86', x - 2, 16, 6, 6)
      r(mall ? coral : steel, x - 4, 22, 11, 6)
      r('#fff5db', x, 22, 2, 5)
      r(mall ? warm : ice, x - 7, 24, 8, 4)
    }
    if (deck) {
      r(steel, 7, 4, 55, 36)
      if (mall) {
        r('#bf4a54', 9, 6, 51, 10)
        for (let x = 12; x < 56; x += 10) r(warm, x, 9, 6, 4)
        for (let i = 0; i < 10; i++) {
          r(ice, 11 + i * 4, 36 - i * 2, 6, 2)
          r(warm, 11 + i * 4, 30 - i * 2, 5, 1)
        }
      } else {
        for (let x = 11; x < 56; x += 16) {
          r(blue, x, 8, 14, 28)
          for (let y = 11; y <= 30; y += 4) r('#8aaeba', x + 2, y, 10, 2)
          r(warm, x + 3, 33, 3, 2)
        }
      }
    }
  }
}
function cab(c: Pen, mall: boolean, open: boolean) {
  const r = (t: string, x: number, y: number, w: number, h: number) => rect(c, t, x, y, w, h)
  const trim = mall ? coral : ice
  r(steel, mall ? 5 : 1, 0, mall ? 38 : 46, 35)
  r(steel, 0, 6, 48, 23)
  r(trim, 2, 7, 44, 21)
  r(steel, 7, 5, 34, 26)
  const gap = open ? 9 : 0
  for (const x of [9, 25 + gap]) {
    r(mall ? '#ffbd73' : '#89aec5', x, 7, 14 - gap, 21)
    r(blue, x + 1, 9, 12 - gap, 11)
    r(ice, x + 1, 10, 12 - gap, 2)
  }
  if (open) r(warm, 15, 26, 18, 2)
  r(open ? '#68ffd3' : warm, 17, 2, 14, 2)
  r(trim, 4, 31, 40, 2)
  if (mall) for (const x of [2, 42]) r(warm, x, 10, 4, 15)
}
export function cbdSet(mall: boolean) {
  return [
    ...Array.from({ length: 21 }, (_, i) => paint(202, 48, (c) => cbdFloor(c, i + 1, mall))),
    paint(48, 36, (c) => cab(c, mall, false)),
    paint(48, 36, (c) => cab(c, mall, true)),
    paint(202, 48, (c) => cbdFloor(c, 21, mall, true)),
  ]
}
