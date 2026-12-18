import { positions as x, elevations } from '../core/config'
export const themes = [
  { id: 'moon', sky: 0x14223e, split: (x[5] + x[4]) / 2 },
  { id: 'peak', sky: 0xc3dcee, split: (x[4] + x[0]) / 2 },
  { id: 'home', sky: 0xfff6e7, split: (x[1] + x[2]) / 2 },
  { id: 'city', sky: 0xe4eef3, split: (x[3] + x[6]) / 2 },
  { id: 'deep', sky: 0x100f26, split: Infinity },
]
// A continuous coordinate in spatial theme order. Clamp the half-width
// short of each station so that a centered building keeps its own sky.
function coordinate(x: number, span: number) {
  for (let i = 0; i < themes.length - 1; i++) {
    const half = Math.min([24, 24, 4.8, 30][i], 4 + Math.max(0, span) * 0.14)
    const t = (x - themes[i].split + half) / (2 * half)
    if (t <= 0) return i
    if (t < 1) return i + t * t * (3 - 2 * t)
  }
  return themes.length - 1
}
function pair(value: number) {
  const i = Math.floor(value),
    weight = value - i
  const a = { id: themes[i].id, weight: 1 - weight }
  return weight ? [a, { id: themes[i + 1].id, weight }] : [a]
}
export function resolveRegion(x: number, span = 0) {
  return pair(coordinate(x, span))
}

export class RegionBlend {
  private value?: number
  moving = false
  sample(x: number, span: number, dt: number) {
    const goal = coordinate(x, span)
    const current = this.value ?? goal
    const distance = goal - current
    // Limit a single visible step even on a slow frame. A reversal immediately
    // changes the sign of travel without retaining any third background.
    // Give the large luminance change into space more time than the
    // short daytime commute between home and the business district.
    const dark = current < 1 || current > 3 || (current === 1 && goal < 1) || (current === 3 && goal > 3)
    const step = Math.min(
      dark ? 0.12 : 0.176,
      Math.max(0, dt) * (dark ? 5 : 8),
      Math.abs(distance) * -Math.expm1(-90 * Math.max(0, dt)),
    )
    this.moving = Math.abs(distance) - step > 1 / 255
    this.value = this.moving ? current + Math.sign(distance) * step : goal
    return pair(this.value)
  }
}
export const skyLayers = { depth: 0.15, mid: 0.45, zoom: 0.12, coverage: 0.84 }
export const anchors: Record<string, number> = { home: 0, city: 2, peak: 4, moon: 5, deep: 6 }
// Project the region origin first. Depth controls translation only.
// Art coordinates relative to that origin use a separately tuned zoom response.
export function layerPose(
  w: number,
  h: number,
  ox: number,
  base: number,
  floor: number,
  z: number,
  site = 0,
) {
  if (z === 1) return { x: ox, y: base, scale: floor }
  const cx = w / 2,
    cy = h * 0.766
  const dx = ox - cx + x[site] * floor,
    dy = base - cy - elevations[site] * floor
  const scale = z === skyLayers.mid ? h / 110 + floor * 0.16 : h / 175 + floor * 0.055
  return { x: cx + dx * z, y: cy + dy * z, scale }
}
export const lighting: Record<string, [number, number]> = {
  home: [0xffdc89, 1],
  city: [0xb7d7ff, -1],
  peak: [0xf1fcff, 1],
  moon: [0x8ebdff, -1],
  deep: [0xae88ff, 1],
}

// Surface response and local emitter are intentionally separate from the sky wash.
export const daylight: Record<string, number> = {
  home: 0xe3ebff,
  city: 0xd5eaff,
  peak: 0xc6e4ff,
  moon: 0x9ca6cf,
  deep: 0xb9b3ec,
}
export function ambientTint(weights: { id: string; weight: number }[]) {
  let color = 0
  for (const shift of [16, 8, 0]) {
    let value = 0
    for (const w of weights) value += ((daylight[w.id] >> shift) & 255) * w.weight
    color |= Math.round(value) << shift
  }
  return color
}
