export const themes = [
  { id: 'home', sky: 0xfff6e7, horizon: 0, split: 19.2 },
  { id: 'city', sky: 0xe4eef3, horizon: 0, split: 51 },
  { id: 'peak', sky: 0xc3dcee, horizon: 26, split: 79 },
  { id: 'moon', sky: 0x14223e, horizon: 76, split: 109 },
  { id: 'deep', sky: 0x100f26, horizon: 126, split: Infinity },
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
