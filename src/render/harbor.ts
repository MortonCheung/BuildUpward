import { facade, palettes } from './home-study'
import { paint, rect } from './brush'
const steel = '#17283d',
  rib = '#37516a',
  shine = '#99c7c9',
  gold = '#ffd176',
  p = palettes.harbor
// Four trades, each with five cumulative construction steps. The shaft stays transparent.
export function harborFloor(c: CanvasRenderingContext2D, u: number) {
  if (u < 1) return
  if (u >= 20) facade(c, { key: 'harbor', px: 48 })
  for (const origin of [0, 134]) {
    const r = (fill: string, x: number, y: number, w: number, h: number) =>
      rect(c, fill, origin + (origin && u < 7 ? 68 - x - w : x), y, w, h)
    if (u >= 20) {
      if (u === 21)
        for (const dx of [10, 26, 42]) {
          r('#ffd078', dx + 2, 10, 12, 22)
          r('#fff2b1', dx + 2, 11, 12, 7)
          r('#ef9e4e', dx + 2, 29, 12, 3)
          r(steel, dx + 1, 17, 14, 2)
        }
      continue
    }
    r(steel, 0, 41, 68, 7)
    r(rib, 2, 43, 64, 2)
    r(shine, 1, 41, 65, 1)
    if (u < 3) {
      r(rib, 2, 0, 2, 41)
      r(rib, 62, 0, 2, 41)
      for (const a of [1, 61]) r(gold, a, 8, 4, 3)
    }
    if (u >= 2) {
      r(steel, 0, 0, 5, 41)
      r(shine, 1, 0, 2, 41)
    }
    if (u >= 3) {
      r(steel, 60, 0, 8, 41)
      r(rib, 62, 0, 3, 41)
    }
    if (u >= 4) {
      r(steel, 0, 0, 68, 4)
      r(shine, 1, 0, 64, 1)
    }
    if (u >= 5 && u < 11)
      for (let j = 0; j < 54; j++) {
        const dy = Math.floor((34 * j) / 54)
        r(rib, 5 + j, 4 + dy, 2, 4)
        r(shine, 5 + j, 4 + dy, 1, 1)
        if (u >= 6) r(rib, 5 + j, 37 - dy, 2, 4)
      }
    if (u >= 7) {
      const brick = (x: number, y: number, w: number, h: number) => {
        r(p.shade, x, y, w, h)
        for (let j = 0; j < h - 1; j += 5) {
          r(p.wall, x + 1, y + j, w - 1, 4)
          for (let i = j % 2 ? 6 : 12; i < w; i += 12) r(p.shade, x + i, y + j, 1, 4)
        }
      }
      brick(4, 35, 56, 6)
      if (u >= 8) brick(4, 5, 7, 30)
      if (u >= 9) brick(57, 5, 6, 30)
      if (u >= 10) brick(4, 4, 56, 6)
    }
    if (u >= 11) r(steel, 10, 8, 48, 27)
    for (let i = 0; i < 3; i++) {
      if (u < 12 + i) continue
      const x = 12 + 16 * i
      r(p.glass, x, 10, 12, 22)
      r(rib, x, 10, 12, 3)
      if (u >= 15) r(p.reflex, x, 13, 12, 5)
      if (u >= 16) r(steel, x, 17, 12, 2)
      if (u >= 17) for (let j = 0; j < 8; j++) r('#74b7ba', x + j, 27 - j, 3, 2)
    }
    if (u >= 18) {
      r(steel, 7, 34, 53, 4)
      r(p.trim, 7, 34, 50, 2)
    }
    if (u >= 19) {
      r(gold, 4, 4, 2, 30)
      r(gold, 1, 0, 65, 1)
      r(gold, 1, 41, 65, 1)
    }
  }
}
export function ironwork() {
  const rail = paint(66, 24, (c) => {
    rect(c, '#102034', 0, 0, 66, 24)
    for (const x of [3, 58]) {
      rect(c, rib, x, 0, 5, 24)
      rect(c, shine, x + 1, 0, 1, 24)
      rect(c, steel, x - 2, 3, 9, 5)
      rect(c, '#71949e', x - 2, 3, 9, 2)
      rect(c, gold, x + 1, 4, 2, 2)
    }
    rect(c, '#1f3449', 22, 0, 2, 24)
    rect(c, '#1f3449', 42, 0, 2, 24)
  })
  const spring = paint(36, 84, (c) => {
    for (let j = 0; j < 12; j++) {
      for (let x = 0; x < 32; x++) {
        const y = j * 7 + Math.floor(((j % 2 ? 31 - x : x) * 5) / 32)
        rect(c, steel, 2 + x, y, 1, 5)
        rect(c, j % 2 ? '#497588' : '#8fbacf', 2 + x, y, 1, 3)
        if (!(j % 2)) rect(c, '#dcffff', 2 + x, y, 1, 1)
      }
    }
  })
  const pit = paint(70, 90, (c) => {
    rect(c, steel, 0, 0, 70, 90)
    rect(c, '#0e1b2c', 7, 0, 56, 85)
    for (const x of [1, 63]) {
      rect(c, rib, x, 0, 6, 88)
      rect(c, p.shade, x, 0, 2, 88)
      for (let i = 4; i < 88; i += 10) rect(c, i % 20 === 4 ? gold : shine, x + 2, i, 3, 2)
    }
    rect(c, rib, 11, 81, 48, 6)
    rect(c, shine, 12, 81, 46, 1)
  })
  const roof = paint(70, 14, (c) => {
    for (let x = 2; x < 70; x += 16) rect(c, steel, x, 0, 2, 12)
    for (const y of [0, 6, 10]) rect(c, steel, 0, y, 70, y === 10 ? 4 : 1)
    rect(c, gold, 0, 11, 70, 1)
  })
  const footing = paint(74, 7, (c) => {
    rect(c, steel, 0, 0, 74, 7)
    rect(c, rib, 1, 1, 72, 4)
    rect(c, shine, 2, 1, 70, 1)
    for (const x of [4, 13, 59, 68]) rect(c, gold, x, 3, 2, 2)
  })
  return { rail, spring, pit, roof, footing }
}

// Cantilevered shared terraces for the second home. Centre gap aligned to the shaft.
export function terrace() {
  return paint(236, 48, (c) => {
    for (const x of [0, 151]) {
      rect(c, steel, x, 39, 85, 8)
      rect(c, shine, x, 39, 85, 2)
      rect(c, rib, x + 1, 21, 83, 3)
      for (let i = 0; i < 8; i++) rect(c, steel, x + 2 + 11 * i, 23, 2, 17)
      rect(c, '#ac5742', x + 14, 31, 30, 8)
      for (const [a, y] of [
        [15, 23],
        [22, 14],
        [30, 19],
        [37, 11],
      ])
        rect(c, '#30736a', x + a, y, 7, 31 - y)
      rect(c, gold, x + 51, 36, 27, 2)
    }
  })
}
