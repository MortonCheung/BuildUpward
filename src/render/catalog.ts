import type { Texture } from 'pixi.js'
import { paint } from './brush'

// File keys are semantic. Providers render into renderer-owned canvases, never
// replacing a running Sprite's texture or changing its world hit rectangle.
import { assets, type AssetKey } from './slots'
export { assets, floors, decor, catalog } from './slots'
let revision = 0
export const assetRevision = () => revision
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
  const file = Object.entries(files).find(([name]) => name.startsWith('./skins/' + skin + '/' + key + '.'))
  const source = file?.[1]
  if (!source && skin === 'quarry') return placeholder
  const { width, height } = (assets as Record<AssetKey, { width: number; height: number }>)[key]
  const texture = paint(width, height, (c) => {
    c.imageSmoothingEnabled = false
    if (skin === 'graphite')
      c.filter = key === 'fx.coin' ? 'saturate(180%) brightness(110%)' : 'hue-rotate(156deg) saturate(70%)'
    c.drawImage(placeholder.source.resource as HTMLCanvasElement, 0, 0, width, height)
    c.filter = 'none'
    if (source) {
      const image = new Image()
      image.onload = () => {
        if (texture.destroyed) return
        if (!file?.[0].endsWith('.svg') && (image.naturalWidth !== width || image.naturalHeight !== height)) {
          console.warn('BuildUpward unexpected dimensions', key)
          return
        }
        c.clearRect(0, 0, width, height)
        c.drawImage(image, 0, 0, width, height)
        texture.source.update()
        revision++
      }
      image.onerror = () => console.warn('BuildUpward asset fallback', key, source)
      image.src = source
    }
  })
  placeholder.destroy(true)
  return texture
}
