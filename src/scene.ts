import { visual, assetRevision } from './render/catalog'
import { positions, elevations, mountain, siteGeometry } from './core/config'
import { environment } from './render/environment'
import { earth } from './render/site'
import { Application, Graphics, Container, Sprite, TilingSprite, Texture } from 'pixi.js'
import type { View } from './camera'

import { materials } from './render/materials'
import { Tower } from './render/tower'

export type Frame = {
  id: number
  game: {
    topK: readonly number[]
    height: number
    y: number
    phase: string
    combo?: number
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
    doorsOpen?: boolean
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
  const terrain = visual('home.earth', earth())
  const env = environment(app.stage)
  const earthFill = app.stage.addChild(new Sprite(Texture.WHITE))
  earthFill.tint = 0x223046
  const ground = app.stage.addChild(new TilingSprite({ texture: terrain }))
  const { digits, ...owned } = mat
  const textures = [...Object.values(owned).flat(), terrain, ...env.textures]
  const texturePixels = textures.reduce((n, t) => n + t.width * t.height, 0)
  const land = app.stage.addChild(new Graphics())
  const {
    left,
    right,
    peak: { x: peak, y: top },
  } = mountain
  // From home the station is encountered before the cliff. The snow cap and
  // both faces end west of the outermost building column.
  land.poly([left, 0, peak - 10, -top * 0.58, peak, -top, peak + 5, -top * 0.74, right, 0]).fill(0x8395a2)
  land.poly([peak, -top, peak + 5, -top * 0.74, right, 0, peak - 2, 0]).fill(0x576a82)
  land
    .poly([
      peak - 6,
      -top * 0.75,
      peak,
      -top,
      peak + 5,
      -top * 0.74,
      peak + 2,
      -top * 0.84,
      peak + 1,
      -top * 0.78,
      peak - 1,
      -top * 0.83,
    ])
    .fill(0xf7fbff)
  const moon = positions[5],
    surface = -elevations[5]
  land
    .circle(moon, surface + 15, 15)
    .fill(0xb7bcc2)
    .circle(moon - 5, surface + 10, 3)
    .fill(0x949ba0)
  land.rect(positions[6] - 9, -elevations[6], 18, 1.8).fill(0x697c9a)
  for (const s of siteGeometry) if (!s.required && s.y) land.rect(s.x - 6, -s.y, 12, 1.8).fill(0x697c9a)
  app.stage.addChild(env.front)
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
    const signature = [w, h, d, assetRevision()].join('/')
    let dirty = signature !== viewport
    if (dirty) {
      viewport = signature
      if (w !== app.screen.width || h !== app.screen.height || d !== app.renderer.resolution)
        app.renderer.resize(w, h, d)
      counts.staticBuilds++
    }
    const projection = [originX, b, floor, quality].join('/')
    if (dirty || projection !== camera || env.moving) {
      camera = projection
      cityOffset = env.update(focus, quality !== 'low', dt)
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
      dirty = true
    }
    if (!reduce.matches && quality !== 'low' && env.breeze(focus)) dirty = true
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
      environment: env.stats(),
      offsets: env.offsets(),
    }),
    destroy: () => {
      if (disposed) return
      disposed = true
      env.destroy()
      app.destroy(true, { children: true, style: true })
      towers.clear()
      for (const char of digits) char.destroy(false)
      for (const tex of textures) tex.destroy(true)
    },
  }
}
