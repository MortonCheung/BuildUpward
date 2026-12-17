import { ink, dark, amber, rect } from './brush'

// 128 × 32 design pixels. Two mirrored bays leave the central lift shaft clear.
export function paintWork(c: CanvasRenderingContext2D, u: number) {
  if (!u) return
  for (const side of [0, 1]) {
    c.save()
    if (side) {
      c.translate(128, 0)
      c.scale(-1, 1)
    }
    const slab = (color: string, x: number, y: number, w: number, h: number) => rect(c, color, x, y, w, h)
    slab(ink, 0, 28, 44, 4)
    slab('#90b4bc', 0, 28, 44, 1)
    slab(ink, 0, 0, 4, 29)
    slab('#7ea3b4', 1, 0, 1, 28)
    if (u >= 2) slab(ink, 40, 0, 4, 30)
    if (u >= 3) slab(dark, 0, 0, 44, 3)
    if (u >= 4 && u < 10) {
      for (let x = 0; x < 18; x++) {
        slab('#40596d', 4 + x * 2, 3 + Math.floor(x * 1.35), 3, 3)
        if (u >= 5) slab('#668396', 4 + x * 2, 26 - Math.floor(x * 1.35), 3, 3)
      }
    }
    if (u >= 6) {
      slab('#945437', 4, 22, 36, 6)
      slab('#ea9952', 4, 22, 36, 2)
    }
    if (u >= 7) slab('#dd8a43', 4, 3, 7, 19)
    if (u >= 8) slab('#c46a39', 33, 3, 7, 19)
    if (u >= 9) slab('#ffb957', 4, 3, 36, 4)
    if (u >= 10) slab('#233448', 10, 7, 24, 15)
    if (u >= 11) {
      slab('#732f29', 5, 3, 2, 25)
      slab(amber, 6, 4, 1, 23)
      slab(ink, 4, 16, 5, 6)
    }
    if (u >= 12) {
      slab('#964832', 8, 24, 30, 3)
      slab('#f2c37b', 8, 24, 30, 1)
    }
    for (let i = 0; i < 3; i++) {
      const x = 11 + i * 8
      if (u >= 13 + i) {
        slab('#45758b', x, 8, 7, 13)
        slab('#9bc6c8', x, 8, 7, 3)
      }
      if (u >= 16) slab(ink, x, 12, 7, 2)
      if (u >= 17) for (let j = 0; j < 5; j++) slab('#92d5d6', x + 1 + j, 19 - j, 2, 2)
    }
    if (u >= 18) {
      slab(dark, 7, 22, 30, 3)
      slab('#f4dab1', 7, 22, 30, 1)
    }
    if (u >= 19) {
      slab('#995543', 4, 3, 5, 25)
      slab('#feb366', 5, 4, 2, 23)
    }
    if (u >= 20) {
      slab('#512f2e', 11, 3, 22, 4)
      slab('#ffe3a1', 13, 4, 18, 2)
      slab('#e28d47', 0, 0, 44, 1)
    }
    c.restore()
  }
}
