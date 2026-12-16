import { environment } from './render/environment'
import { skyline, earth, skyGradient } from './render/site'
import { Application, Graphics, Container, Sprite, TilingSprite, Texture } from 'pixi.js'
import type { View } from './camera'
import { paint } from './render/brush'
import { materials } from './render/materials'
import { Tower } from './render/tower'

export type Frame = {
  id: number
  game: {
    topK: readonly number[]
    height: number
    y: number
    phase: string
    charge: number
    qteOpen: boolean
    v?: number
    a?: number
    profile?: { impactSpeed: number; target: number; upTime: number }
    flightId?: number
    flightAge?: number
    releaseCharge?: number
    launchSource?: string
    litCount?: number
    delivering?: boolean
    delivered?: boolean
    decorationSeed?: number
    auto?: boolean
    autoFlight?: boolean
  }
  view: View
}
export type Cue = {
  hits?: number
  kind: string
  index: number
  floor: number
  amount: number
  source?: string
  impact?: number
  launchSource?: string
  flightId?: number
}
function objects(o: Container): number {
  return 1 + o.children.reduce((n, s) => n + objects(s), 0)
}
export type Quality = 'auto' | 'high' | 'low'
const qualityBudget = { auto: [1.5, 2_500_000], high: [2, 6_000_000], low: [1, 1_400_000] }
function resolution(w: number, h: number, quality: Quality) {
  const [cap, pixels] = qualityBudget[quality]
  return Math.min(window.devicePixelRatio, cap, Math.sqrt(pixels / (w * h)))
}

export async function scene(host: HTMLElement) {
  const app = new Application()
  await app.init({
    width: innerWidth,
    height: innerHeight,
    autoStart: false,
    autoDensity: true,
    background: 0xf6f3ea,
    resolution: resolution(innerWidth, innerHeight, 'auto'),
    antialias: false,
    preference: 'webgl',
  })
  host.appendChild(app.canvas)
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const mat = materials()
  const terrain = earth(),
    atmosphere = skyGradient(),
    district = skyline()
  const sky = app.stage.addChild(new Sprite(atmosphere))
  const sun = paint(160, 160, (c) => {
    c.fillStyle = '#fffdf1'
    c.beginPath()
    c.arc(80, 80, 79, 0, Math.PI * 2)
    c.fill()
  })
  const disk = app.stage.addChild(new Sprite(sun))
  disk.anchor.set(0.5)
  const env = environment(app.stage)
  const city = app.stage.addChild(new TilingSprite({ texture: district }))
  const earthFill = app.stage.addChild(new Sprite(Texture.WHITE))
  earthFill.tint = 0x3c3c39
  const ground = app.stage.addChild(new TilingSprite({ texture: terrain }))
  const { digits, ...owned } = mat
  const textures = [...Object.values(owned).flat(), terrain, atmosphere, sun, district]
  const texturePixels = textures.reduce((n, t) => n + t.width * t.height, 0)
  const land = app.stage.addChild(new Graphics())
  land.poly([45, 0, 60, -26, 68, -26, 85, 0]).fill(0x8c969c)
  land.poly([56, -19, 60, -26, 68, -26, 72, -19, 64, -22]).fill(0xf3f3eb)
  land.circle(94, -61, 15).fill(0xb7bcc2).circle(89, -66, 3).fill(0x949ba0)
  land.rect(115, -126, 18, 1.8).fill(0x697c9a)
  app.stage.addChild(env.near, env.lights)
  const towers = new Map<number, Tower>()
  const counts = { renders: 0, rangeUpdates: 0, staticBuilds: 0, peakParticles: 0 }
  let viewport = '',
    camera = '',
    disposed = false,
    groundPeriod = 0,
    groundOrigin = 0,
    cityOffset = 0,
    particles = 0,
    lod = 0
  function draw(
    frames: readonly Frame[],
    dt: number,
    mode: 'A' | 'B' = 'B',
    events: readonly Cue[] = [],
    view?: View,
    quality: Quality = 'auto',
  ) {
    if (disposed) return
    const focus = view ?? frames[0]?.view
    if (!focus) return
    const { w, h, worldGround: b, originX, floor } = focus
    const d = resolution(w, h, quality)
    const signature = [w, h, d].join('/')
    let dirty = signature !== viewport
    if (dirty) {
      viewport = signature
      if (w !== app.screen.width || h !== app.screen.height || d !== app.renderer.resolution)
        app.renderer.resize(w, h, d)
      sky.setSize(w, h)
      const diameter = Math.min(w * 0.099, h * 0.16)
      disk.position.set(0.312 * w, h * 0.307)
      disk.setSize(diameter, diameter)
      counts.staticBuilds++
    }
    const projection = [originX, b, floor, quality].join('/')
    if (dirty || projection !== camera) {
      camera = projection
      disk.alpha = city.alpha = env.update(focus, quality !== 'low')
      // A world-space strip: one texture every 12.8 floors, phase locked to world x=0.
      // No UV drift and no stretching the road to match the browser width.
      land.position.set(originX, b)
      land.scale.set(floor)
      groundOrigin = originX
      groundPeriod = floor * 12.8
      ground.position.set(0, b)
      ground.width = w
      ground.height = groundPeriod / 4
      ground.tileScale.set(groundPeriod / terrain.width)
      ground.tilePosition.x = originX % groundPeriod
      ground.visible = ground.height >= 0.75
      earthFill.y = b
      earthFill.setSize(w, Math.max(0, h - b))
      // The distant city is attached to the horizon. Its parallax only depends on camera pose.
      const depthScale = 0.77 * h + 0.94 * floor
      cityOffset = w * 0.5 + (originX - w * 0.5) * 0.13
      city.y = b - depthScale
      city.width = w
      city.height = depthScale
      city.tileScale.set(depthScale / district.height)
      city.tilePosition.x = cityOffset - depthScale * 1.5
      dirty = true
    }
    for (const [id, t] of towers) {
      if (!frames.some((f) => f.id === id)) {
        t.destroy({ children: true, style: true })
        towers.delete(id)
        dirty = true
      }
    }
    particles = 0
    lod = 0
    for (const frame of frames) {
      let tower = towers.get(frame.id)
      if (!tower) {
        tower = app.stage.addChild(new Tower(mat))
        towers.set(frame.id, tower)
      }
      if (tower.updateFrame(frame, counts, dt, reduce.matches || quality === 'low' ? 'A' : mode, events))
        dirty = true
      particles += tower.particles
      if (tower.lod) lod++
    }
    counts.peakParticles = Math.max(particles, counts.peakParticles)
    if (dirty) {
      app.render()
      counts.renders++
    }
  }
  return {
    draw,
    stats: () => ({
      ...counts,
      objects: objects(app.stage),
      ranges: [...towers.values()].reduce((n, t) => n + t.ranges, 0),
      resolution: app.renderer.resolution,
      textures: textures.length,
      texturePixels,
      towers: towers.size,
      trailPx: Math.max(0, ...[...towers.values()].map((t) => t.impulse.longest)),
      particles,
      lod,
      groundOrigin,
      groundPeriod,
      cityOffset,
    }),
    destroy: () => {
      if (disposed) return
      disposed = true
      app.destroy(true, { children: true, style: true })
      towers.clear()
      for (const char of digits) char.destroy(false)
      for (const tex of textures) tex.destroy(true)
    },
  }
}
