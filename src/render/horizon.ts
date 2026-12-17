import { paint } from './brush'

// Original procedural horizon tiles. 256 x 128, foot at y=128.
// Roof and snow profiles wrap on the same 32 px grid at both edges.
export function horizon(kind: 'city' | 'peak' | 'stars' | 'dust') {
  return paint(256, 128, (c) => {
    if (kind === 'stars' || kind === 'dust') {
      for (let i = 0; i < 80; i++) {
        const size = kind === 'dust' ? 1 + (i % 3) : 1
        c.fillStyle = kind === 'dust' ? '#a498d145' : '#fff8dfaa'
        c.fillRect((i * 119) % 252, (i * 43 + i * i * 7) % 124, size, size)
      }
      return
    }
    if (kind === 'city') {
      for (let i = 0; i < 16; i++) {
        const y = 26 + ((i * 43) % 66)
        c.fillStyle = '#a9b3b8'
        c.fillRect(i * 16, y, 16, 128 - y)
        c.fillStyle = '#c4ccce'
        c.fillRect(i * 16, y, 4, 128 - y)
        c.fillStyle = '#ffefc8'
        for (let j = y + 4; j < 128; j += 10) c.fillRect(i * 16 + 6, j, 7, 2)
      }
      return
    }
    for (let x = 0; x < 256; x++) {
      const t = x % 64
      const y = 112 - Math.round(Math.min(t, 64 - t) * [2.4, 1.6, 2.8, 1.9][Math.floor(x / 64)])
      c.fillStyle = t < 32 ? '#afbecb' : '#96adbf'
      c.fillRect(x, y, 1, 128 - y)
      if (Math.abs(t - 32) < 9) c.fillStyle = '#f4fbff'
      c.fillRect(x, y, 1, Math.max(0, 14 - Math.abs(t - 32) * 1.5))
    }
    // Fade the shaded faces into a single foothill tone at the lower seam.
    const haze = c.createLinearGradient(0, 96, 0, 124)
    haze.addColorStop(0, '#afbecb00')
    haze.addColorStop(1, '#afbecb')
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = haze
    c.fillRect(0, 96, 256, 32)
  })
}
