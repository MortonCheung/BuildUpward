// Floor units, clocked from acceptance. Only the soft cap extends past the flight target.
export const sweepTuning = { attack: 0.15, hold: 0.06, retract: 0.23, overshoot: 0.48 }
export function sweepPose(age: number, p: { target: number; upTime: number }) {
  const A = Math.min(sweepTuning.attack, p.upTime * 0.5)
  const B = sweepTuning.hold,
    C = sweepTuning.retract
  const a = Math.max(0, Math.min(1, age / A))
  const t = Math.max(0, Math.min(1, (age - A - B) / C))
  const extra = Math.min(sweepTuning.overshoot, p.target * 0.06)
  const height = p.target * (1 - (1 - a) ** 3)
  const head = height + extra * a
  const tail = (p.target + extra) * t * t * (3 - 2 * t)
  const visible = age > 0 && age < A + B + C - 1e-9
  return {
    A,
    B,
    C,
    height,
    head,
    tail: age >= A + B + C - 1e-9 ? head : tail,
    opacity: visible ? 0.76 + 0.24 * (1 - a) ** 2 : 0,
  }
}
export function energy(c: CanvasRenderingContext2D) {
  const { width: w, height: h } = c.canvas
  for (let x = 0; x < w; x++) {
    const center = 1 - Math.abs(((x + 0.5) * 2) / w - 1)
    const streak = 0.08 * Math.sin(4 * x) + 0.04 * Math.cos(7 * x)
    for (let y = 0; y < h; y++) {
      const t = y / h
      const ink = Math.min(1, Math.max(0, (1 - t + streak * t * t) / 0.32))
      const a = Math.min(1, t / 0.095) * ink * ink * (0.24 + 0.76 * center ** 1.5)
      c.fillStyle = 'rgba(' + Math.round(60 + 190 * center ** 3) + ',255,236,' + a + ')'
      c.fillRect(x, y, 1, 1)
    }
  }
}
