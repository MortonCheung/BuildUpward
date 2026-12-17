import { positions as x, elevations } from '../core/config'
export const themes = [
  { id: 'moon', sky: 0x14223e, split: (x[5] + x[4]) / 2 },
  { id: 'peak', sky: 0xc3dcee, split: (x[4] + x[0]) / 2 },
  { id: 'home', sky: 0xfff6e7, split: (x[1] + x[2]) / 2 },
  { id: 'city', sky: 0xe4eef3, split: (x[3] + x[6]) / 2 },
  { id: 'deep', sky: 0x100f26, split: Infinity },
]
export function resolveRegion(x: number) {
  for (let i = 0; i < themes.length - 1; i++) {
    const t = (x - themes[i].split + 4) / 8
    if (t <= 0) return [{ id: themes[i].id, weight: 1 }]
    if (t < 1) {
      const weight = t * t * (3 - 2 * t)
      return [
        { id: themes[i].id, weight: 1 - weight },
        { id: themes[i + 1].id, weight },
      ]
    }
  }
  return [{ id: themes.at(-1)!.id, weight: 1 }]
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
