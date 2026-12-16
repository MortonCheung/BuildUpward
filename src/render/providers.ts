// Adapted from 9a56e77 public/relic-lab/site.js. No global context or gameplay RNG.
import { paint, rect, line } from './brush'
export function workerTexture(side = 1, wave = 0) {
  return paint(64, 96, (c) => {
    c.translate(32, 96)
    c.scale(3 * side, 3)
    const ink = '#192b40',
      gold = '#ffc344',
      cream = '#fff2be'
    const plate = (x: number, y: number, w: number, h: number, fill: string) => {
      rect(c, ink, x, y, w, h)
      rect(c, fill, x + 1, y + 1, w - 2, h - 2)
    }
    for (const x of [-6, 1]) rect(c, ink, x, -5, 5, 5)
    rect(c, '#284361', -5, -9, 10, 6)
    plate(-7, -16, 14, 12, '#f19532')
    for (const x of [-4, 2]) rect(c, cream, x, -13, 2, 7)
    plate(-7, -24, 15, 11, '#ffc08a')
    for (const x of [1, 5]) rect(c, ink, x, -20, 1, 3)
    plate(-9, -30, 17, 10, gold)
    rect(c, cream, -5, -28, 7, 2)
    rect(c, '#ef8b26', -1, -29, 2, 7)
    rect(c, ink, -10, -23, 20, 3)
    rect(c, gold, -9, -23, 18, 2)
    line(c, ink, 4, 4, -9, 8, -13 + wave)
    plate(6, -16 + wave, 4, 6, cream)
  })
}
export function cloudTexture(seed = 41) {
  return paint(256, 64, (c) => {
    const parts = Array.from({ length: 10 }, (_, i) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return [24 + i * 23, Math.round((13 + (22 * seed) / 2 ** 32) * (0.8 + 0.3 * Math.sin(i / 3)))]
    })
    for (const [dy, color] of [
      [5, '#bde3e5'],
      [2, '#ffefd1'],
      [0, '#fffbe2'],
    ] as const) {
      for (const [x, r] of parts)
        for (let y = 0; y < r; y += 2) {
          const w = Math.round(Math.sqrt(r * r - y * y))
          rect(c, color, x - w, 50 - y + dy, 2 * w, 2)
        }
      rect(c, color, 4, 50 + dy, 248, 2)
    }
  })
}
