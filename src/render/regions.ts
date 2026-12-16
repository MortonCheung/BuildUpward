import { positions as x } from '../core/config'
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
export function layerPose(w: number, h: number, ox: number, base: number, floor: number, z: number) {
  return { x: w * 0.5 + (ox - w * 0.5) * z, y: h * 0.766 + (base - h * 0.766) * z, scale: z * floor }
}
export const skyLayers = { depth: 0.15, zoom: 0.12, coverage: 0.84 }
export const lighting: Record<string, [number, number]> = {
  home: [0xffdc89, 1],
  city: [0xb7d7ff, -1],
  peak: [0xf1fcff, 1],
  moon: [0x8ebdff, -1],
  deep: [0xae88ff, 1],
}
