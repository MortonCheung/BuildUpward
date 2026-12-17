// Original game-space studies. Coordinate art from a 48-unit course to avoid changing camera geometry.
export type Study = { key: 'harbor' | 'kiln'; px: 32 | 48 | 64 }
export function study(): Study | undefined {
  if (!import.meta.env.DEV) return
  const q = new URLSearchParams(globalThis.location?.search)
  const key = q.get('study'),
    px = Number(q.get('grid'))
  if (key === 'harbor' || key === 'kiln') return { key, px: px === 32 || px === 64 ? px : 48 }
}
const iron = '#17283d',
  slate = '#37516a',
  lit = '#fff2b1'
export const palettes = {
  harbor: {
    sky: ['#57aec6', '#ffebc0', '#ffc780'],
    wall: '#dfa160',
    shade: '#ac543c',
    glass: '#346582',
    reflex: '#8be0d2',
    trim: '#ffdb86',
  },
  kiln: {
    sky: ['#545283', '#f2a28b', '#ffd9a6'],
    wall: '#916579',
    shade: '#603951',
    glass: '#243456',
    reflex: '#90b9db',
    trim: '#ec9981',
  },
}
function pen(c: CanvasRenderingContext2D, px: number) {
  const snap = (n: number) => Math.round((n * px) / 48)
  return (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color
    c.fillRect(snap(x), snap(y), Math.max(1, snap(x + w) - snap(x)), Math.max(1, snap(y + h) - snap(y)))
  }
}
export function facade(c: CanvasRenderingContext2D, s: Study) {
  const p = palettes[s.key],
    r = pen(c, s.px)
  for (const x of [0, 134]) {
    r(iron, x, 0, 68, 48)
    r(p.shade, x + 3, 2, 62, 42)
    r(p.wall, x + 4, 2, 56, 37)
    r(p.trim, x + 4, 3, 2, 33)
    r(slate, x + 1, 2, 2, 42)
    for (let y = 5; y < 41; y += 10) r(p.trim, x + 1, y, 2, 2)
    for (let y = 6; y < 40; y += 5) r(p.shade, x + 6, y, 53, 1)
    if (s.key === 'harbor') {
      for (const dx of [10, 26, 42]) {
        const a = x + dx
        r(iron, a, 8, 16, 27)
        r(p.glass, a + 2, 10, 12, 22)
        r(slate, a + 2, 10, 12, 3)
        r(p.reflex, a + 2, 13, 12, 5)
        for (let i = 0; i < 8; i++) r('#74b7ba', a + 2 + i, 27 - i, 3, 2)
        r(iron, a + 1, 17, 14, 2)
        r('#d4f9d7', a + 2, 13, 2, 4)
      }
      r(iron, x + 7, 34, 53, 4)
      r('#ffdc93', x + 7, 34, 50, 2)
      for (let i = 0; i < 6; i++) r('#974c42', x + 9 + i * 8, 6, 7, 2)
    } else {
      for (const a of [x + 10, x + 36]) {
        r(iron, a, 13, 21, 23)
        for (let i = 0; i < 7; i++) r(iron, a + i, 13 - i, 21 - 2 * i, 2)
        for (let i = 0; i < 6; i++) r(p.glass, a + 2 + i, 14 - i, 17 - 2 * i, 20 + i)
        r(p.reflex, a + 2, 15, 17, 5)
        r(iron, a + 9, 10, 2, 24)
        r(iron, a + 2, 20, 17, 2)
        r(p.trim, a - 2, 35, 25, 2)
      }
    }
    r(iron, x, 0, 68, 4)
    r(p.trim, x + 1, 0, 64, 1)
    r(slate, x + 2, 42, 64, 3)
    r(p.trim, x, 41, 66, 1)
    r(iron, x + 60, 4, 4, 37)
    for (const y of [6, 35]) r(lit, x + 61, y, 2, 3)
  }
}
// Pixel Loom doorway motif and the amber/iron ramp of our PixelCore lighting study.
export function studyCab(c: CanvasRenderingContext2D, s: Study) {
  const r = pen(c, s.px)
  r(iron, 0, 3, 48, 30)
  r(iron, 3, 0, 42, 36)
  r(s.key === 'harbor' ? '#ffc745' : '#d4554e', 2, 4, 44, 26)
  r(lit, 4, 3, 40, 2)
  r(iron, 9, 7, 30, 20)
  for (const x of [11, 25]) {
    r('#243d67', x, 9, 12, 17)
    r('#3978a8', x, 9, 12, 12)
    r('#65bad0', x, 9, 12, 3)
  }
  for (const x of [4, 41]) r(lit, x, 13, 3, 8)
  for (let i = 0; i < 7; i++) r(lit, 22 - i, 12 + i, 4 + 2 * i, 2)
  r(slate, 4, 30, 40, 3)
  for (let x = 6; x < 43; x += 6) r(iron, x, 30, 3, 2)
}
