import { paint, rect } from './brush'
import { visual } from './catalog'
import { poses } from './slots'

// 24 x 24, origin at the bottom centre. Both supporting poses touch row 23.
export function pose(c: CanvasRenderingContext2D, n: number) {
  const r = (color: string, x: number, y: number, w: number, h: number) => rect(c, color, x, y, w, h)
  const ink = '#17283d',
    jacket = '#de692e',
    band = '#ffe397',
    steel = '#476581'
  if (n >= 12) {
    const x = [8, 11, 14, 11][n - 12]
    r(ink, x - 3, 6, 7, 7)
    r('#e9a66e', x - 2, 8, 5, 4)
    r(ink, x + (n === 15 ? -2 : 1), 9, 1, 1)
    r(ink, x - 4, 13, 9, 8)
    r('#388286', x - 3, 13, 7, 6)
    r('#dc9b6c', x + 2, n === 14 ? 10 : 16, 3, 4)
    r(ink, 1, 20, 22, 2)
    return
  }
  const step = n % 4,
    hammer = n >= 8,
    carry = n >= 4 && !hammer
  const bend = hammer ? [0, 0, 2, 1][step] : step % 2
  // At each advancing pose the planted boot retreats by the same two grid pixels.
  for (const leg of [0, 1]) {
    const beat = (step + 2 * leg) % 4
    const x = hammer ? 7 + leg * 6 : [12, 10, 8, 9][beat]
    const lift = !hammer && beat === 3 ? 2 : 0
    r(leg ? steel : ink, x, 18, 3, 5 - lift)
    r(ink, x, 22 - lift, 5, 2)
    if (leg) r(steel, x, 22 - lift, 3, 1)
  }
  r(ink, 6, 10 + bend, 11, 9)
  r(jacket, 7, 11 + bend, 9, 7)
  r(band, 8, 12 + bend, 2, 5)
  r(band, 7, 16 + bend, 9, 1)
  r(ink, 7 + bend, 3 + bend, 10, 8)
  r('#ffbb7a', 9 + bend, 5 + bend, 7, 5)
  r(ink, 14 + bend, 7 + bend, 1, 2)
  r(ink, 6 + bend, bend, 11, 5)
  r(ink, 5 + bend, 4 + bend, 14, 2)
  r('#ffb322', 7 + bend, 1 + bend, 9, 4)
  r(band, 8 + bend, 1 + bend, 4, 1)
  if (carry) {
    r(ink, 11, 10 + bend, 12, 9)
    r('#b67245', 12, 11 + bend, 10, 7)
    r(band, 16, 11 + bend, 2, 7)
    r(ink, 8, 12 + bend, 6, 4)
    r(band, 10, 13 + bend, 3, 2)
  } else if (hammer) {
    const y = [5, 3, 17, 12][step]
    for (let j = 0; j <= 6; j++) r(ink, 14 + j, Math.round(14 + ((y - 14) * j) / 6), 2, 3)
    r(ink, 18, y - 2, 6, 5)
    r('#96b6c4', 19, y - 1, 4, 2)
    r(band, 14, 13 + bend, 3, 3)
  } else {
    const x = [5, 8, 13, 9][step]
    r(ink, x, 12 + bend, 4, 5)
    r(band, x + 1, 14 + bend, 2, 2)
  }
}
export function actorFrames() {
  return poses.map((key, i) =>
    visual(
      key,
      paint(24, 24, (c) => pose(c, i)),
    ),
  )
}
