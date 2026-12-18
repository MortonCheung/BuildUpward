import { paint, rect } from './brush'
import { pose } from './actors'
const ink = '#14213e',
  metal = '#7083a2',
  silver = '#c5d7e7',
  white = '#edf8ff',
  amber = '#ffaf34',
  blue = '#4354bd',
  cyan = '#68ecfe'
export function regolith() {
  return paint(512, 192, (c) => {
    for (let x = 0; x < 512; x++) {
      const d = Math.abs(x - 256) / 256
      const bottom = 190 * Math.sqrt(1 - d * d)
      const y = Math.floor(34 * d ** 7)
      rect(c, '#595a76', x, y, 1, Math.floor(bottom * 0.76))
      rect(c, '#9996aa', x, y, 1, Math.floor(bottom * 0.53))
      rect(c, '#d9d3cb', x, y, 1, Math.floor(bottom * 0.24))
      rect(c, white, x, y, 1, 3)
    }
    c.globalCompositeOperation = 'source-atop'
    for (let i = 0; i < 680; i++)
      rect(c, i % 3 ? '#52557965' : '#fff9dd90', (i * 37) % 512, (i * i * 53) % 151, 2 + (i % 5), 2)
    for (const [x, y, w] of [
      [54, 39, 37],
      [133, 85, 45],
      [238, 23, 40],
      [305, 78, 21],
      [361, 19, 10],
      [439, 48, 46],
      [215, 106, 19],
    ]) {
      for (let j = -w; j <= w; j++) {
        const h = Math.round(Math.sqrt(w * w - j * j) * 0.34)
        rect(c, white, x + j, y - h, 1, h * 2)
        rect(c, '#474966', x + j, y - h, 1, h * 2 - 3)
        rect(c, '#777b96', x + j, y, 1, h - 3)
      }
    }
  })
}
export function suits() {
  return Array.from({ length: 12 }, (_, n) =>
    paint(24, 24, (c) => {
      pose(c, n)
      const y = n >= 8 ? [0, 0, 2, 1][n % 4] : n % 2
      rect(c, silver, 2, 7 + y, 5, 12)
      rect(c, white, 6, 1 + y, 12, 10)
      rect(c, ink, 8, 3 + y, 10, 7)
      rect(c, amber, 10, 4 + y, 7, 4)
      rect(c, white, 11, 4 + y, 3, 1)
      rect(c, silver, 7, 11 + y, 5, 7)
    }),
  )
}
type Pen = CanvasRenderingContext2D
function floor(c: Pen, u: number, mine: boolean, deck = false) {
  for (const side of [0, 134]) {
    const r = (t: string, x: number, y: number, w: number, h: number) =>
      rect(c, t, side + (side ? 68 - x - w : x), y, w, h)
    const a = mine ? 4 : 11
    r(ink, a, 42, 68 - a, 6)
    if (u >= 2) r(metal, 60, 0, 8, 42)
    if (u >= 3) r(silver, a, 0, 4, 42)
    if (u >= 4) r(ink, a, 0, 68 - a, 5)
    if (u >= 5) r(amber, a + 1, 43, 61 - a, 2)
    for (let i = 0; i < 5; i++)
      if (u >= 6 + i) {
        r(metal, 17 + i * 8, 4, 3, 38)
        r(silver, 18 + i * 8, 5, 1, 35)
      }
    if (u >= 11) r(ink, a + 2, 11, 59 - a, 27)
    if (u >= 12) r(mine ? amber : silver, a + 4, 13, 55 - a, 23)
    if (u >= 13) r(white, a + 5, 14, 52 - a, 4)
    if (u >= 14) r(metal, a + 5, 30, 52 - a, 5)
    if (u >= 15) r(ink, 25, 17, 19, 15)
    if (u >= 16) r(mine ? metal : blue, 27, 18, 15, 12)
    if (u >= 17) r(u === 21 ? cyan : silver, 28, 20, 13, 4)
    if (u >= 18) r(amber, 62, 5, 2, 22)
    if (u >= 19) r(white, 57, 16, 3, 17)
    if (u >= 20) {
      if (mine) {
        for (let x = 12; x < 56; x += 19) r(ink, x, 11, 3, 27)
        for (let x = 9; x < 56; x += 8) r(metal, x, 39, 5, 2)
      } else {
        r(ink, 0, 8, 16, 29)
        r(metal, 2, 10, 12, 25)
        for (let y = 11; y < 35; y += 4) r(white, 2, y, 11, 2)
        r(white, 22, 9, 29, 3)
      }
    }
    if (deck) {
      r(ink, 0, 4, 62, 39)
      if (mine) {
        for (let i = 0; i < 7; i++) {
          r(metal, 5 + i * 7, 10 + i * 2, 8, 8)
          r(amber, 5 + i * 7, 10 + i * 2, 6, 2)
        }
        r(silver, 3, 30, 55, 4)
      } else
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 3; j++) {
            r(blue, 2 + i * 12, 6 + j * 12, 10, 10)
            r(cyan, 2 + i * 12, 6 + j * 12, 10, 2)
          }
    }
  }
}
export function lunarSet(mine: boolean) {
  return [
    ...Array.from({ length: 21 }, (_, i) => paint(202, 48, (c) => floor(c, i + 1, mine))),
    ...[false, true].map((open) =>
      paint(48, 36, (c) => {
        const r = (t: string, x: number, y: number, w: number, h: number) => rect(c, t, x, y, w, h)
        const margin = mine ? 1 : 6
        r(ink, margin, 0, 48 - 2 * margin, 36)
        r(mine ? amber : white, margin + 2, 2, 44 - 2 * margin, 32)
        r(metal, 1, 7, 46, 22)
        r(silver, 3, 8, 42, 18)
        r(ink, 13, 5, 22, 25)
        r(ink, 10, 8, 28, 18)
        r(open ? cyan : blue, 14, 10, 20, 14)
        r(white, 17, 11, 12, 2)
        if (mine) for (const x of [5, 18, 27, 40]) r(ink, x, 5, 3, 25)
        r(open ? cyan : amber, 18, 31, 12, 2)
      }),
    ),
    paint(202, 48, (c) => floor(c, 21, mine, true)),
  ]
}
