import type { Texture } from 'pixi.js'
import { paint } from './brush'

// File keys are semantic. Providers render into renderer-owned canvases, never
// replacing a running Sprite's texture or changing its world hit rectangle.
const slot = (width: number, height: number, x = 0, y = 0) => ({ width, height, pivot: [x, y] as const })
export const floors = [
  'building.frame',
  'building.wall',
  'building.glass',
  'building.closed',
  'building.lit',
] as const
export const decor = ['decor.ac', 'decor.curtain', 'decor.grille', 'decor.plant'] as const
export const assets = {
  'home.sun': slot(96, 96, 0.5, 0.5),
  'home.tree': slot(40, 64, 0.5, 1),
  'home.mid': slot(1536, 512),
  'home.sky': slot(8, 512),
  'home.cloud': slot(256, 64, 0.5, 1),
  'home.city': slot(1536, 512),
  'home.earth': slot(1024, 256),
  'equipment.hook': slot(32, 32),
  'equipment.stripe': slot(128, 32),
  'equipment.crane': slot(320, 160),
  'equipment.cone': slot(48, 56),
  'equipment.pallet': slot(128, 64),
  'elevator.rails': slot(128, 64),
  'elevator.spring': slot(128, 256),
  'elevator.pit': slot(192, 256),
  'building.roof': slot(256, 64),
  'building.frame': slot(512, 128),
  'building.wall': slot(512, 128),
  'building.glass': slot(512, 128),
  'building.closed': slot(512, 128),
  'building.lit': slot(512, 128),
  'decor.ac': slot(48, 64),
  'decor.curtain': slot(48, 64),
  'decor.grille': slot(48, 64),
  'decor.plant': slot(48, 64),
  'ui.team': slot(24, 24, 0.5, 0.5),

  'qte.path': slot(16, 128, 0.5, 1),
  'qte.ring': { pivot: [0.5, 0.5], width: 224, height: 224 },
  'qte.burst': { pivot: [0.5, 0.5], width: 128, height: 128 },
  'qte.trail': { pivot: [0.5, 1], width: 8, height: 128 },
  'delivery.sweep': { pivot: [0.5, 0.5], width: 128, height: 128 },
  'delivery.glow': { pivot: [0.5, 1], width: 8, height: 128 },
  'delivery.celebration': { pivot: [0.5, 0.5], width: 64, height: 64 },
  'elevator.car': { pivot: [0.5, 1], width: 128, height: 96 },
  'worker.walk': { pivot: [0.5, 1], width: 64, height: 96 },
  'fx.coin': { pivot: [0.5, 0.5], width: 64, height: 64 },
} as const
type AssetKey = keyof typeof assets
const files = import.meta.glob<string>('./skins/*/*.{png,webp,svg}', {
  query: '?url',
  import: 'default',
  eager: true,
})
export function visual(key: AssetKey, placeholder: Texture) {
  const skin =
    import.meta.env.DEV && new URLSearchParams(globalThis.location?.search).get('skin') === 'graphite'
      ? 'graphite'
      : 'quarry'
  const source = Object.entries(files).find(([name]) =>
    name.startsWith('./skins/' + skin + '/' + key + '.'),
  )?.[1]
  if (!source && skin === 'quarry') return placeholder
  const { width, height } = assets[key]
  const texture = paint(width, height, (c) => {
    if (skin === 'graphite')
      c.filter = key === 'fx.coin' ? 'saturate(180%) brightness(110%)' : 'hue-rotate(156deg) saturate(70%)'
    c.drawImage(placeholder.source.resource as HTMLCanvasElement, 0, 0, width, height)
    c.filter = 'none'
    if (source) {
      const image = new Image()
      image.onload = () => {
        if (texture.destroyed) return
        c.clearRect(0, 0, width, height)
        c.drawImage(image, 0, 0, width, height)
        texture.source.update()
      }
      image.onerror = () => console.warn('BuildUpward asset fallback', key, source)
      image.src = source
    }
  })
  placeholder.destroy(true)
  return texture
}
