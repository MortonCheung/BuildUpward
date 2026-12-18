import { ambientTint } from './render/regions'
import { visual, assetRevision } from './render/catalog'
import { mountain, siteGeometry } from './core/config'
import { environment } from './render/environment'
import { earth } from './render/site'
import { Application, Container, Sprite, TilingSprite, Texture } from 'pixi.js'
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
    sweepPlan?: import('./core/game').Building['sweepPlan']
    sweepAge?: number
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
  const lightEnabled = !import.meta.env.DEV || new URLSearchParams(location.search).get('light') !== '0'
  const terrain = visual('home.earth', earth())
  const env = environment(app.stage)
  const earthFill = app.stage.addChild(new Sprite(Texture.WHITE))
  earthFill.tint = 0x223046
  const ground = app.stage.addChild(new TilingSprite({ texture: terrain }))
  const { digits, ...owned } = mat
  const textures = [...Object.values(owned).flat(), terrain, ...env.textures]
  const texturePixels = textures.reduce((n, t) => n + t.width * t.height, 0)
  const land = app.stage.addChild(new Container())
  const ice = land.addChild(new Sprite(mat.glacier))
  ice.position.set(mountain.left, -mountain.peak.y)
  ice.setSize(mountain.right - mountain.left, mountain.peak.y)
  const moon = land.addChild(new Sprite(mat.regolith))
  const pads = siteGeometry.filter((s) => s.regionId === 3)
  const west = Math.min(...pads.map((s) => s.x)) - 12
  moon.position.set(west, -pads[0].y)
  moon.setSize(Math.max(...pads.map((s) => s.x)) + 12 - west, 18)
  for (const s of siteGeometry)
    if (s.regionId === 4) {
      const dock = s.family === 'dock'
      const base = land.addChild(new Sprite(dock ? mat.dockBase : mat.beaconBase))
      const w = dock ? 16 : 12
      base.position.set(s.x - w / 2, -s.y)
      base.setSize(w, 3.2)
    }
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
    const ambient = ambientTint(env.stats())
    for (const frame of frames) {
      let tower = towers.get(frame.id)
      if (!tower) {
        tower = app.stage.addChild(new Tower(mat))
        towers.set(frame.id, tower)
      }
      if (
        tower.updateFrame(
          frame,
          counts,
          dt,
          reduce.matches || document.documentElement.dataset.dim === '1' || quality === 'low' ? 'A' : mode,
          events,
          lightEnabled && quality !== 'low',
          ambient,
        )
      )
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
