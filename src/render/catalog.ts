import type { Texture } from 'pixi.js'
import { paint } from './brush'

// File keys are semantic. Providers render into renderer-owned canvases, never
// replacing a running Sprite's texture or changing its world hit rectangle.
export const assets = {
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
    new URLSearchParams(globalThis.location?.search).get('skin') === 'graphite' ? 'graphite' : 'quarry'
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
