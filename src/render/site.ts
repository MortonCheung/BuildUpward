import { study, palettes } from './home-study'
import { workerTexture } from './providers'
import { visual } from './catalog'
import { paint, rect, line, amber, ink, dark } from './brush'

// Low contrast silhouettes deliberately stop short of the decision area.
export function skyGradient() {
  return paint(8, 512, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 512)
    const t = study(),
      colors = palettes[t?.key ?? 'harbor'].sky
    sky.addColorStop(0, colors?.[0] ?? '#70becf')
    sky.addColorStop(0.56, colors?.[1] ?? '#ffedc3')
    sky.addColorStop(1, colors?.[2] ?? '#ffc680')
    c.fillStyle = sky
    c.fillRect(0, 0, 8, 512)
  })
}
export function skyline(mid = false) {
  return paint(1536, 512, (c) => {
    if (!mid)
      for (const [x, y, w] of [
        [0, 131, 200],
        [415, 222, 148],
        [971, 222, 152],
        [1223, 89, 193],
        [1390, 255, 267],
      ]) {
        rect(c, '#ffffff60', x, y, w, 5)
        rect(c, '#ffffff60', x + w * 0.2, y - 6, w * 0.65, 6)
        rect(c, '#ffffff60', x + w * 0.29, y - 11, w * 0.24, 5)
      }
    // Static seeded geometry, independent of the economy's random stream.
    let seed = mid ? 305 : 101
    const rng = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
    for (let i = mid ? 1 : 0; i < (mid ? 3 : 1); i++) {
      const color = ['#b2cac6', '#81a6b2', '#527690'][i]
      for (let x = -5; x < 1536;) {
        const w = 16 + Math.floor(45 * rng())
        const y = Math.round(482 - (42 + 104 * rng()) * (1 - i * 0.32))
        rect(c, color, x, y, w, 510 - y)
        if (rng() > 0.3) rect(c, color, x + 5, y - 7, w * 0.44, 8)
        if (rng() > 0.75) rect(c, color, x + 10, y - 21, 2, 21)
        rect(c, '#fff9ef3c', x, y, w * 0.35, 510 - y)
        if (i > 0)
          for (let r = y + 6; r < 492; r += 9)
            for (let j = x + 5; j < x + w - 5; j += 8) if (rng() > 0.44) rect(c, '#fff9ef55', j, r, 4, 3)
        x += w + Math.floor(8 * rng())
      }
    }
    if (!mid) return // Bridge and distant crane.
    for (const [x, y] of [
      [357, 315],
      [1235, 354],
    ]) {
      const gray = '#6f8c9d'
      line(c, gray, 7, x, 462, x, y)
      line(c, gray, 6, x - 48, y + 19, x + 128, y + 19)
      line(c, gray, 1, x - 48, y + 19, x, y, x + 107, y + 19)
      line(c, gray, 1, x + 98, y + 19, x + 98, y + 57)
      rect(c, gray, x - 47, y + 20, 20, 13)
    }
    for (let x = 0; x < 1536; x += 82) rect(c, '#b9b7a9', x, 486, 9, 26)
    rect(c, '#b2aea0', 0, 484, 1536, 6)
    rect(c, '#969488', 0, 503, 1536, 9)
  })
}
export function earth() {
  return paint(1024, 256, (c) => {
    rect(c, '#314156', 0, 0, 1024, 256)
    for (let j = 0; j < 2; j++) {
      c.fillStyle = j ? '#223046' : '#415268'
      c.beginPath()
      c.moveTo(0, j ? 256 : 0)
      for (let i = 0; i <= 1024; i += 32)
        c.lineTo(i, (j ? 172 : 78) + Math.sin(i * 0.015) * 15 + Math.cos(i * 0.035) * 9)
      c.lineTo(1024, j ? 256 : 0)
      c.fill()
    }
    for (let j = 0; j < 130; j++) {
      rect(c, '#ffefca0c', (j * 237) % 1024, 42 + ((j * j * 213) % 211), 4 + (j % 9), 3 + (j % 5))
    }
    rect(c, '#526377', 0, 0, 1024, 30)
    rect(c, '#dbb68c', 0, 0, 1024, 11)
    rect(c, '#393936', 0, 0, 1024, 3)
    for (let x = 0; x < 1024; x += 128) rect(c, '#ffdfa5', x, 18, 56, 3)
    rect(c, '#353530', 0, 29, 1024, 5)
    for (let i = 0; i < 1024; i += 64) rect(c, '#646056', i, 2, 1, 9)
  })
}
export function equipment() {
  const crane = paint(320, 160, (c) => {
    const steel = '#61433b',
      fill = '#e57722'
    // Portable jib, counterweight and occupied cabin.
    line(c, steel, 4, 6, 64, 105, 4, 293, 63)
    rect(c, ink, 81, 140, 52, 20)
    rect(c, fill, 90, 29, 30, 111)
    rect(c, '#fff3cd', 95, 30, 20, 109)
    line(c, fill, 5, 94, 137, 116, 115, 94, 93, 116, 71, 94, 49)
    rect(c, ink, 9, 64, 40, 27)
    rect(c, amber, 5, 60, 41, 26)
    rect(c, fill, 0, 47, 320, 24)
    rect(c, '#fff0ce', 0, 51, 320, 14)
    for (let i = 0; i < 320; i += 32) line(c, fill, 4, i, 49, i + 16, 67, i + 32, 49)
    rect(c, amber, 96, 0, 16, 46)
    rect(c, fill, 118, 75, 42, 34)
    rect(c, ink, 122, 79, 32, 18)
    rect(c, '#71b3c0', 126, 82, 17, 13)
  })
  const hook = paint(32, 32, (c) => {
    rect(c, ink, 8, 0, 16, 10)
    line(c, ink, 4, 16, 8, 16, 26, 24, 26, 24, 19)
  })
  const worker = workerTexture()
  const pallet = paint(128, 64, (c) => {
    for (const x of [0, 82]) {
      rect(c, ink, x, 18, 46, 46)
      rect(c, '#f59937', x + 4, 22, 38, 38)
      line(c, '#974426', 5, x + 6, 25, x + 38, 55)
    }
    rect(c, ink, 0, 56, 128, 8)
    for (let i = 0; i < 3; i++) {
      rect(c, '#694831', 6 + i * 5, 37 - i * 17, 113 - i * 8, 15)
      rect(c, '#c3894f', 6 + i * 5, 37 - i * 17, 113 - i * 8, 11)
      rect(c, '#ffcf84', 6 + i * 5, 37 - i * 17, 21, 11)
    }
    rect(c, ink, 10, 4, 51, 49)
    rect(c, '#ec9038', 14, 8, 43, 41)
    line(c, '#ffcb72', 6, 17, 12, 52, 45)
    for (const x of [90]) rect(c, '#504c44', x, 3, 7, 52)
  })
  const cone = paint(48, 56, (c) => {
    c.fillStyle = '#e57a27'
    c.beginPath()
    c.moveTo(21, 2)
    c.lineTo(27, 2)
    c.lineTo(40, 51)
    c.lineTo(7, 51)
    c.fill()
    rect(c, '#fff0d4', 15, 21, 18, 9)
    rect(c, ink, 0, 49, 48, 7)
  })
  const coin = paint(48, 48, (c) => {
    for (const [color, r] of [
      [dark, 23],
      ['#c26b08', 20],
      ['#ffcc34', 17],
    ] as const) {
      c.fillStyle = color
      c.beginPath()
      c.arc(24, 24, r, 0, Math.PI * 2)
      c.fill()
    }
    rect(c, '#9f580e', 21, 13, 6, 22)
    rect(c, '#fff5b3', 9, 13, 6, 8)
  })
  return {
    crane: visual('equipment.crane', crane),
    hook: visual('equipment.hook', hook),
    worker: visual('worker.walk', worker),
    pallet: visual('equipment.pallet', pallet),
    cone: visual('equipment.cone', cone),
    coin: visual('fx.coin', coin),
  }
}
