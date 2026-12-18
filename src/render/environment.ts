import { visual } from './catalog'
import { cloudTexture } from './providers'
import { AlphaFilter, Rectangle, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js'
import { skyGradient, skyline } from './site'
import { layout, type View } from '../camera'
import { paint } from './brush'
import { horizon } from './horizon'
import { anchors, themes, RegionBlend, layerPose, skyLayers, lighting } from './regions'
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
  const bands = {
    city: horizon('city'),
    peak: horizon('peak'),
    stars: horizon('stars'),
    dust: horizon('dust'),
  }
  function tile(
    sprite: TilingSprite,
    x: number,
    y: number,
    size: number,
    w: number,
    h: number,
    full = false,
  ) {
    const pad = 4
    // Crop the vertical wrap texel while retaining the full horizontal period.
    const inset = full ? 0 : size / sprite.texture.height
    sprite.position.set(-pad, full ? -pad : y - size + inset)
    sprite.setSize(w + 2 * pad, full ? h + 2 * pad : size - inset)
    sprite.tileScale.set(size / sprite.texture.height)
    sprite.tilePosition.set(
      x + pad - (size * sprite.texture.width) / sprite.texture.height / 2,
      full ? y + pad : -inset,
    )
  }
  function build(id: string) {
    const cfg = themes.find((t) => t.id === id)!
    const group = back.addChild(new Container()),
      detail = front.addChild(new Container())
    const fill = group.addChild(new Sprite(id === 'home' ? sky : Texture.WHITE))
    if (id !== 'home') fill.tint = cfg.sky
    const space = id === 'moon' || id === 'deep'
    const city = group.addChild(new TilingSprite({ texture: space ? bands.stars : district }))
    const far = group.addChild(new Graphics()),
      street = group.addChild(
        new TilingSprite({
          texture: space ? bands.dust : id === 'city' ? bands.city : id === 'peak' ? bands.peak : blocks,
        }),
      ),
      foot = space ? null : group.addChild(new Sprite(Texture.WHITE)),
      near = detail.addChild(new Container()),
      lights = detail.addChild(new Graphics())
    if (foot) foot.tint = id === 'home' ? 0x527690 : id === 'city' ? 0xa9b3b8 : 0xafbecb
    if (id === 'peak') {
      city.texture = bands.peak
      city.alpha = 0.45
    }
    const sun = id === 'home' ? group.addChild(new Sprite(sunTex)) : null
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
    } else if (space) {
      if (id === 'deep')
        for (let i = 1; i <= 8; i++) far.ellipse(13, -11, 3 * i, i).fill({ color: 0x9988ef, alpha: 0.08 })
      if (id === 'moon')
        far
          .circle(17, -10, 7.4)
          .fill(0x8bdeff)
          .circle(17, -10, 7)
          .fill(0x2765ab)
          .ellipse(15, -12, 4, 2)
          .fill(0x94cea9)
          .ellipse(18, -8, 1.7, 3)
          .fill(0x5aab91)
          .ellipse(18, -13, 5, 0.45)
          .fill(0xd6fbff)
          .ellipse(15, -8, 4, 0.55)
          .fill(0xb6e6f5)
      if (id === 'deep')
        far.circle(-22, -8, 4).fill(0xdca17c).ellipse(-22, -8, 7, 1).stroke({ width: 0.35, color: 0xffddac })
    }
    const clouds =
      id === 'home'
        ? [0, 1, 2].map(() => {
            const s = group.addChild(new Sprite(cloud))
            s.anchor.set(0.5, 1)
            return s
          })
        : []
    const flakes = Array.from({ length: id === 'peak' ? 24 : space ? 8 : 0 }, (_, i) => {
      const s = group.addChild(new Sprite(Texture.WHITE))
      s.tint = id === 'peak' ? 0xffffff : 0xb3d9ff
      s.alpha = id === 'peak' ? 0.58 : 0.32
      s.setSize((i % 3) + 1, (i % 3) + 1)
      s.visible = false
      return s
    })
    const ambient = group.addChild(new Sprite(wash))
    const [color, direction] = lighting[id]
    ambient.tint = color
    ambient.anchor.set(0.5)
    return {
      flakes,
      clouds,
      ambient,
      direction,
      group,
      detail,
      fill,
      far,
      foot,
      space,
      near,
      lights,
      city,
      sun,
      street,
    }
  }
  const cache = new Map<string, ReturnType<typeof build>>()
  const blend = new RegionBlend()
  const fade = new AlphaFilter({ alpha: 1, resolution: 'inherit' })
  const screen = new Rectangle()
  let wind = 0
  function moveClouds(clouds: Sprite[], x: number, w: number, h: number) {
    const span = w + h * 0.36
    clouds.forEach((s, i) => {
      const phase = x + ((i - 1) * span) / 3 + h * 0.18 + Math.floor(performance.now() / 250) * (1 + i * 0.28)
      s.x = phase - Math.floor(phase / span) * span - h * 0.18
    })
  }
  let overlay: Container | undefined
  let active: ReturnType<RegionBlend['sample']> = []
  return {
    front,
    textures: [sky, district, wash, cloud, tree, sunTex, blocks, ...Object.values(bands)],
    stats: () => active,
    breeze(v: View) {
      const snow = active.some((a) => a.id === 'peak')
      const time = performance.now()
      const next = Math.floor(time / (snow ? 83 : 250))
      if (wind === next || !active.some((a) => a.id !== 'city' && (a.id !== 'home' || v.floor >= 12)))
        return false
      wind = next
      for (const { id } of active) {
        const c = cache.get(id)!
        const layer = layerPose(v.w, v.h, v.originX, v.worldGround, v.floor, skyLayers.depth, anchors[id])
        if (id === 'home') moveClouds(c.clouds, layer.x, v.w, v.h)
        c.flakes.forEach((s, i) => {
          const speed = (id === 'peak' ? 1 : 0.12) * (1 + (i % 3) * 0.25)
          s.visible = true
          s.position.set(
            (((i * 157 + layer.x + time * 0.018 * speed) % v.w) + v.w) % v.w,
            (((i * 73 + layer.y + time * 0.044 * speed) % v.h) + v.h) % v.h,
          )
        })
      }
      return true
    },
    get moving() {
      return blend.moving
    },
    destroy() {
      if (overlay) overlay.filters = null
      fade.destroy()
    },
    offsets: () =>
      active.map(({ id }) => {
        const { street, city } = cache.get(id)!
        return { id, mid: street.tilePosition.x, far: city.tilePosition.x }
      }),
    update({ w, h, originX, worldGround: b, floor, overview }: View, lit: boolean, dt: number) {
      active = blend.sample((w * (overview ? 0.5 : layout.center) - originX) / floor, w / floor, dt)
      screen.width = w
      screen.height = h
      if (overlay && active[1]?.id !== overlay.label) {
        overlay.filters = null
        overlay = undefined
      }
      for (const [id, c] of cache) c.group.visible = c.detail.visible = active.some((a) => a.id === id)
      const offset = layerPose(w, h, originX, b, floor, skyLayers.depth).x
      for (const [index, { id, weight }] of active.entries()) {
        const c = cache.get(id) ?? build(id)
        cache.set(id, c)
        const { group, detail, fill, far, foot, space, near, lights, city, sun, street } = c
        back.setChildIndex(group, back.children.length - 1)
        // The lower sky is opaque. Composite the upper sky exactly once
        // after flattening all of its translucent sprites and lighting.
        if (index === 1) {
          fade.alpha = weight
          if (overlay !== group) {
            overlay = group
            group.label = id
            group.filterArea = screen
            group.filters = [fade]
          }
        }
        detail.alpha = weight
        fill.setSize(w, h)
        c.ambient.setSize(w, h)
        c.ambient.scale.x = Math.abs(c.ambient.scale.x) * c.direction
        c.ambient.position.set(w / 2, h / 2)
        const distant = layerPose(w, h, originX, b, floor, skyLayers.depth, anchors[id])
        const middle = layerPose(w, h, originX, b, floor, skyLayers.mid, anchors[id])
        const scale = h * skyLayers.coverage + floor * skyLayers.zoom
        const midSize = id === 'home' ? scale : middle.scale * 38
        const line = distant.y
        moveClouds(c.clouds, distant.x, w, h)
        c.clouds.forEach((s, i) => {
          s.y = line - h * (0.48 + (i % 2) * 0.14)
          s.setSize(h * 0.29, h * 0.0725)
        })
        if (sun) {
          sun.position.set(distant.x - 0.188 * w, line - 0.459 * h)
          sun.setSize(Math.min(0.16 * w, 0.24 * h))
        }
        tile(
          city,
          distant.x,
          line,
          space ? distant.scale * 46 : id === 'peak' ? scale * 0.62 : scale,
          w,
          h,
          space,
        )
        tile(street, middle.x, middle.y, midSize, w, h, space)
        if (foot) {
          foot.position.set(-4, middle.y - midSize * 0.006)
          foot.setSize(w + 8, Math.max(0, h + 4 - foot.y))
        }
        far.position.set(distant.x, line)
        far.scale.set(distant.scale)
        for (const layer of [near, lights]) {
          layer.position.set(originX, b)
          layer.scale.set(floor)
        }
        lights.visible = lit
      }
      return offset
    },
  }
}
