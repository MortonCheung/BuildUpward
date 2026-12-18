// Stateless at any flight sample. The visible edge is anchored to the car, never camera velocity.
export const trailTuning = { low: 72, high: 930, maxPixels: 152, maxLines: 6 }
const variation = [1, 0.87, 0.73, 0.56, 0.47, 0.39]
const clamp = (n: number) => Math.max(0, Math.min(1, n))
export function trailSample(
  speed: number,
  floor: number,
  cab: number,
  combo: number,
  age: number,
  intense: boolean,
) {
  const t = trailTuning
  const r = clamp((Math.abs(speed) * floor - t.low) / (t.high - t.low))
  const strength = r * r * (3 - 2 * r)
  const heat = intense ? clamp(combo / 10) * -Math.expm1(-18 * age) : 0
  const capacity = intense ? Math.min(t.maxLines, 3 + Math.ceil(3 * heat)) : 2
  const count = cab < 5 ? 0 : Math.ceil(capacity * strength)
  const length = Math.min(
    t.maxPixels,
    Math.min(8 + strength * 68, cab * 1.35) * (1 + 0.94 * heat) * (speed > 0 ? 1 : 1.17),
  )
  return { strength, heat, count, length, sign: speed > 0 ? 1 : -1 }
}
export function strand(s: ReturnType<typeof trailSample>, i: number, age: number) {
  const phase = age * 18 + i * 2.4
  return {
    length: s.length * variation[i] * (i ? 0.9 + 0.1 * Math.sin(phase) : 1),
    opacity: clamp(
      (0.79 - 0.075 * i) * s.strength ** 0.72 * (1 + s.heat * 0.48) * (i ? 0.9 + 0.1 * Math.cos(phase) : 1),
    ),
  }
}
