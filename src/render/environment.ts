import { visual } from './catalog'
import { cloudTexture } from './providers'
import { positions as xWorld } from '../core/config'
import { Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js'
import { skyGradient, skyline } from './site'
import type { View } from '../camera'
import { paint } from './brush'
import { themes, resolveRegion, layerPose, skyLayers, lighting } from './regions'
export function environment(stage: Container) {
  const back = stage.addChild(new Container()),
    front = new Container()
  const sky = visual('home.sky', skyGradient()),
    cloud = visual('home.cloud', cloudTexture()),
    tree = visual(
      'home.tree',
      paint(40, 64, (c) => {
        c.fillStyle = '#514752'
        c.fillRect(18, 22, 4, 42)
        for (const [x, y, r] of [
          [18, 15, 13],
          [24, 27, 15],
          [12, 32, 12],
          [19, 39, 11],
        ]) {
          for (let j = -r; j <= r; j += 2) {
            const w = Math.round(Math.sqrt(r * r - j * j))
            c.fillStyle = '#386271'
            c.fillRect(x - w, y + j, w * 2, 2)
            c.fillStyle = j < -r * 0.55 ? '#b1ce83' : '#639c83'
            c.fillRect(x - w, y + j, w * 1.45, 2)
          }
        }
      }),
    ),
    sunTex = visual(
      'home.sun',
      paint(96, 96, (c) => {
        for (let r = 46; r >= 24; r -= 2) {
          c.fillStyle = r === 24 ? '#fffbd6' : '#fff7b326'
          for (let j = -r; j <= r; j++) {
            const w = Math.round(Math.sqrt(r * r - j * j))
            c.fillRect(48 - w, 48 + j, w * 2, 1)
          }
        }
      }),
    ),
    blocks = visual('home.mid', skyline(true)),
    district = visual('home.city', skyline())
  const wash = paint(128, 64, (c) => {
    const grad = c.createLinearGradient(0, 0, 128, 64)
    grad.addColorStop(0, '#ffffff42')
    grad.addColorStop(1, '#ffffff00')
    c.fillStyle = grad
    c.fillRect(0, 0, 128, 64)
  })
  function build(id: string) {
    const cfg = themes.find((t) => t.id === id)!
    const group = back.addChild(new Container()),
      detail = front.addChild(new Container())
    const fill = group.addChild(new Sprite(id === 'home' ? sky : Texture.WHITE))
    if (id !== 'home') fill.tint = cfg.sky
    const far = group.addChild(new Graphics()),
      mid = group.addChild(new Graphics()),
      near = detail.addChild(new Container()),
      lights = detail.addChild(new Graphics())
    const city = id === 'home' ? group.addChild(new TilingSprite({ texture: district })) : null
    const street = city ? group.addChild(new TilingSprite({ texture: blocks })) : null
    const sun = city ? group.addChild(new Sprite(sunTex)) : null
    sun?.anchor.set(0.5)
    if (id === 'home') {
      for (const x of [-5, -3, 3, 6, 9, 16]) {
        const t = near.addChild(new Sprite(tree))
        t.anchor.set(0.5, 1)
        t.x = x
        t.setSize(1.18, 1.9 + (Math.abs(x) % 3) * 0.23)
        lights.ellipse(x + 0.43, -0.04, 0.97, 0.09).fill({ color: 0x383d38, alpha: 0.23 })
      }
      for (const x of [-2, 4, 11, 15, 23, 28, 36, 41]) {
        near
          .addChild(new Graphics())
          .rect(x, -2, 0.06, 2)
          .fill(0x494a47)
          .rect(x - 0.14, -2.15, 0.34, 0.25)
          .fill(0xffe495)
        for (let j = 1; j < 8; j++) lights.circle(x, -2, j * 0.09).fill({ color: 0xffd66a, alpha: 0.09 })
      }
    } else if (id === 'city') {
      for (let i = 0; i < 17; i++) {
        const x = 16 + i * 1.9,
          y = 5 + ((i * 7) % 10)
        mid.rect(x, -y, 1.8, y).fill(0xa9b3b8).rect(x, -y, 0.35, y).fill(0xc4ccce)
        for (let j = 1; j < y; j += 2) mid.rect(x + 0.6, -j, 0.9, 0.18).fill(0xffefc8)
      }
    } else if (id === 'peak') {
      for (let i = 0; i < 6; i++) {
        const x = xWorld[4] - 18 + 7 * i,
          y = 23 + ((i * 7) % 13)
        mid.poly([x - 12, 0, x, -y, x + 14, 0]).fill(0xafbecb)
        mid.poly([x - 4, -y * 0.67, x, -y, x + 4.65, -y * 0.67, x + 1, -y * 0.78]).fill(0xffffff)
      }
      for (let i = 0; i < 14; i++)
        mid.ellipse(xWorld[4] - 19 + i * 3, -22 - (i % 4), 6, 1.3).fill({ color: 0xffffff, alpha: 0.45 })
    } else {
      for (let i = 0; i < 180; i++)
        far
          .circle(
            ((i * 37) % 183) + (id === 'moon' ? xWorld[5] : xWorld[6]) - 90,
            -((i * 71) % 144) - 36,
            0.09 + (i % 4) * 0.035,
          )
          .fill(0xfff6db)
      if (id === 'deep')
        for (let i = 1; i <= 8; i++)
          far.ellipse(xWorld[6] + 13, -137, 3 * i, i).fill({ color: 0x9988ef, alpha: 0.08 })
      if (id === 'moon')
        far
          .circle(xWorld[5] + 17, -86, 7)
          .fill(0x4fa3cc)
          .ellipse(xWorld[5] + 15, -88, 4, 2)
          .fill(0x94cea9)
      if (id === 'deep')
        far
          .circle(xWorld[6] - 22, -134, 4)
          .fill(0xdca17c)
          .ellipse(xWorld[6] - 22, -134, 7, 1)
          .stroke({ width: 0.35, color: 0xffddac })
    }
    const clouds =
      id === 'home'
        ? [0, 1, 2].map(() => {
            const s = group.addChild(new Sprite(cloud))
            s.anchor.set(0.5, 1)
            return s
          })
        : []
    const ambient = group.addChild(new Sprite(wash))
    const [color, direction] = lighting[id]
    ambient.tint = color
    ambient.anchor.set(0.5)
    return { clouds, ambient, direction, group, detail, fill, far, mid, near, lights, city, sun, street }
  }
  const cache = new Map<string, ReturnType<typeof build>>()
  let active: ReturnType<typeof resolveRegion> = []
  return {
    front,
    textures: [sky, district, wash, cloud, tree, sunTex, blocks],
    stats: () => active,
    update({ w, h, originX, worldGround: b, floor }: View, lit: boolean) {
      active = resolveRegion((w * 0.5 - originX) / floor)
      for (const [id, c] of cache) c.group.visible = c.detail.visible = active.some((a) => a.id === id)
      const { x: offset, y: line } = layerPose(w, h, originX, b, floor, skyLayers.depth)
      for (const [index, { id, weight }] of active.entries()) {
        const c = cache.get(id) ?? build(id)
        cache.set(id, c)
        const { group, detail, fill, far, mid, near, lights, city, sun, street } = c
        back.setChildIndex(group, back.children.length - 1)
        group.alpha = index === 0 ? 1 : weight
        detail.alpha = weight
        fill.setSize(w, h)
        c.ambient.setSize(w, h)
        c.ambient.scale.x = Math.abs(c.ambient.scale.x) * c.direction
        c.ambient.position.set(w / 2, h / 2)
        c.clouds.forEach((s, i) => {
          s.position.set(offset + (i - 1) * w * 0.41, line - h * (0.48 + (i % 2) * 0.14))
          s.setSize(h * 0.29, h * 0.0725)
        })
        if (sun) {
          sun.position.set(0.312 * w + (offset - w * 0.5) * 0.22, 0.307 * h + (line - h * 0.766) * 0.22)
          sun.setSize(Math.min(0.16 * w, 0.24 * h))
        }
        if (city) {
          const scale = h * skyLayers.coverage + floor * skyLayers.zoom
          if (street) {
            const pos = layerPose(w, h, originX, b, floor, 0.45)
            street.y = pos.y - scale
            street.setSize(w, scale)
            street.tileScale.set(scale / 512)
            street.tilePosition.x = pos.x - scale * 1.5
          }
          city.y = line - scale
          city.setSize(w, scale)
          city.tileScale.set(scale / district.height)
          city.tilePosition.x = offset - scale * 1.5
        }
        for (const [layer, z] of [
          [far, 0.15],
          [mid, 0.45],
          [near, 1],
          [lights, 1],
        ] as const) {
          const p = layerPose(w, h, originX, b, floor, z)
          layer.position.set(p.x, p.y)
          layer.scale.set(p.scale)
        }
        lights.visible = lit
      }
      return offset
    },
  }
}
