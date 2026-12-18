import { WorkLights } from './lights'
import { siteGeometry, shaftWidth } from '../core/config'
import { workState, workRules } from '../core/construction'
import { Container, Sprite, Text, Texture, TilingSprite } from 'pixi.js'
import { Impulse } from './impulse'
import { FeedbackLayer } from './feedback'
import type { Frame, Cue } from '../scene'
import type { Materials } from './materials'

// One non-empty (lo, hi] interval per retained threshold, including repeated heights.
export function bands(topK: readonly number[]) {
  const out: { lo: number; hi: number; stage: number; units: number }[] = []
  let lo = 0
  for (let i = 0; i < topK.length; i++) {
    const hi = topK[i]
    if (hi > lo) {
      const state = workState(topK.length - i, topK.length)
      out.push({ lo, hi, stage: state.majorPhase - 1, units: state.progressUnits })
    }
    lo = hi
  }
  return out
}
function place(s: Sprite, x: number, y: number, w: number, h: number) {
  s.position.set(x, y)
  s.setSize(w, h)
}
function repeat(s: TilingSprite, x: number, y: number, w: number, h: number, period: number) {
  s.position.set(x, y)
  s.width = w
  s.height = h
  s.tileScale.set(w / s.texture.width, period / s.texture.height)
}

// Local y points down. Each unit of world height is 100 design pixels.
// Only the parent transform changes as the camera moves.
const interval = {
  office: 8,
  commerce: 5,
  relay: 11,
  summit: 12,
  habitat: 5,
  mine: 4,
  beacon: 8,
  dock: 6,
}

const U = 100
const worldPixels = (pixels: number, scale: number) => Math.round(((pixels * U) / scale) * 1e6) / 1e6
export class Tower extends Container {
  private structure = this.addChild(new Container())
  private body = this.structure.addChild(new Container())
  private wall = this.structure.addChild(new Sprite())
  private lighting?: TilingSprite
  private rails = this.structure.addChild(new TilingSprite())
  private pit = this.structure.addChild(new Sprite())
  private spring = this.structure.addChild(new Sprite())
  private cap = this.structure.addChild(new Sprite(Texture.WHITE))
  private lintel = this.structure.addChild(new Sprite(Texture.WHITE))
  private lamps?: WorkLights
  private car = this.structure.addChild(new Sprite())
  private beams = [-1, 1].map(() => this.structure.addChild(new Sprite(Texture.WHITE)))
  private stripes = [-1, 1].map(() => this.structure.addChild(new Sprite()))
  private fences = [-1, 1].map(() => this.structure.addChild(new Sprite()))
  private residents: { s: Sprite; offset: number }[] = []
  private beat = -1
  private decorated = ''
  private homes: Sprite[] = []
  private labels: Text[] = []
  readonly impulse: Impulse
  private feedbackLayer: FeedbackLayer
  private structural = ''
  private well = ''
  private key = ''
  private ruler = ''
  private coarse = false
  get ranges() {
    return this.body.children.length
  }
  get lod() {
    return this.coarse
  }
  get particles() {
    return this.feedbackLayer.particles
  }

  constructor(private mat: Materials) {
    super()
    this.wall.texture = mat.tiles[0]
    this.rails.texture = mat.rail
    this.car.texture = mat.car
    this.pit.texture = mat.pit
    this.spring.texture = mat.spring
    this.lintel.tint = 0x343739
    this.beams.forEach((s) => (s.texture = mat.footing))
    this.stripes.forEach((s) => (s.texture = mat.stripe))
    this.fences.forEach((s) => (s.texture = mat.roof))
    this.impulse = this.addChild(new Impulse(mat))
    this.feedbackLayer = this.addChild(new FeedbackLayer(mat))
    this.eventMode = 'none'
  }
  updateFrame(
    frame: Frame,
    counts: { rangeUpdates: number; staticBuilds: number },
    dt: number,
    mode: 'A' | 'B',
    events: readonly Cue[],
    lighting = true,
    ambient = 0xe3ebff,
  ) {
    const { view: v, game: g } = frame
    const family = siteGeometry[frame.id].family
    const litMode = lighting && v.floor >= 5
    const set = family === 'home' ? null : this.mat[family]
    const orbital = family === 'beacon' || family === 'dock'
    const courses = set ?? (family === 'home' && this.mat.harbor.length ? this.mat.harbor : null)
    const doors = set && g.doorsOpen
    this.car.texture = set ? set[doors ? 22 : 21] : this.mat.car
    const f = v.floor
    const w = worldPixels(v.width, f),
      c = worldPixels(v.cab, f),
      h = worldPixels(v.ch, f),
      p = worldPixels(v.pit, f)
    const top = -Math.max(g.height, g.y) * U
    const y = ((v.bottom - v.ground) * U) / f
    const shaft = U * shaftWidth
    const beam = (w - shaft) / 2
    const facing = w / 450
    const scale = w / 420
    this.coarse = f < (set && v.selected && !v.overview ? (this.coarse ? 5 : 4) : this.coarse ? 10 : 7)
    const signature = [frame.id, w, g.topK.join(), g.delivered, this.coarse].join('/')
    const key = [
      signature,
      litMode,
      ambient,
      doors,
      v.spring,
      v.x,
      v.ground,
      f,
      v.h,
      v.selected,
      v.overview,
      y,
      p,
      top,
      g.qteOpen,
      g.charge,
      g.phase,
      g.delivering,
      g.litCount,
      g.decorationSeed,
      g.auto,
      g.autoFlight,
      mode,
    ].join('/')
    const motion = this.impulse.step(frame, dt, mode, events, key !== this.key)
    const active = this.feedbackLayer.step(frame, dt, mode, events, key !== this.key)
    let residentChanged = false
    const beat = Math.floor(performance.now() / 500)
    if (beat !== this.beat && this.residents.length) {
      this.beat = beat
      for (const { s, offset } of this.residents) s.texture = this.mat.poses[12 + ((beat + offset) % 4)]
      residentChanged = true
    }
    if (key === this.key && !motion) return active || residentChanged
    this.key = key
    this.position.set(v.x, 0)
    this.structure.scale.set(f / U)
    this.structure.y = v.ground
    if (this.structural !== signature) {
      this.structural = signature
      counts.rangeUpdates++
      const items = bands(g.topK)
      while (this.body.children.length > items.length)
        this.body.removeChildAt(this.body.children.length - 1).destroy()
      items.forEach(({ lo, hi, stage, units }, i) => {
        const s =
          (this.body.children[i] as TilingSprite | undefined) ?? this.body.addChild(new TilingSprite())
        const height = (hi - lo) * U
        s.texture =
          !this.coarse && courses && (g.delivered || g.topK.length === workRules.units)
            ? courses[g.delivered ? 20 : units - 1]
            : !this.coarse && !g.delivered && g.topK.length === workRules.units
              ? this.mat.workTiles[units - 1]
              : (this.coarse ? this.mat.coarse : this.mat.tiles)[g.delivered ? 4 : stage]
        s.tint = frame.id === 1 ? 0xcbedff : 0xffffff
        repeat(s, -w / 2, -hi * U, w, height, this.coarse ? height : U)
      })
    }
    const ruler = [v.width, v.ground, f, g.height, v.overview, v.selected, v.h].join('/')
    if (this.ruler !== ruler) {
      this.ruler = ruler
      this.markers(v.width, v.ground, f, g.height, v.overview || !v.selected, v.h)
    }
    const well = [w, c, p].join('/')
    if (this.well !== well) {
      this.well = well
      counts.staticBuilds++
      place(this.pit, -shaft / 2 - 5 * scale, 0, shaft + 10 * scale, p)
      for (let i = 0; i < 2; i++) {
        const a = i ? shaft / 2 : -w / 2
        place(this.beams[i], a - 7 * facing, -6 * scale, beam + 14 * facing, 13 * scale)
        place(this.stripes[i], a + beam * 0.235, -6 * scale, beam * 0.53, 12 * scale)
      }
    }
    const lit = (g.litCount ?? g.height - g.y) * U
    if (g.delivering && lit > 0) {
      this.lighting ??= this.structure.addChildAt(new TilingSprite(), 2)
      this.lighting.texture =
        courses && !this.coarse ? courses[20] : (this.coarse ? this.mat.coarse : this.mat.tiles)[4]
      repeat(this.lighting, -w / 2, top, w, lit, this.coarse ? lit : U)
    } else if (this.lighting) {
      this.lighting.destroy()
      this.lighting = undefined
    }
    this.wall.visible = g.y > g.height
    if (this.wall.visible) place(this.wall, -w / 2, top, w, (g.y - g.height) * U)
    this.fences.forEach((s, i) => {
      s.visible = top < -1 && !this.coarse
      if (s.visible)
        place(s, (i ? shaft / 2 : -w / 2) - 3 * facing, top - 28 * scale, beam + 6 * facing, 29 * scale)
    })
    const roof = top - h - 4 * scale
    const rail = this.coarse
      ? this.mat.coarseRail
      : orbital
        ? this.mat[family === 'beacon' ? 'beaconRail' : 'dockRail']
        : this.mat.rail
    if (this.rails.y !== roof || this.rails.width !== shaft || this.rails.texture !== rail) {
      this.rails.texture = rail
      repeat(this.rails, -shaft / 2, roof, shaft, -roof, this.coarse ? -roof : 48 * scale)
      place(this.lintel, -shaft / 2 - 4 * scale, roof - 7 * scale, shaft + 8 * scale, 8 * scale)
    }
    const cap = v.spring * U
    place(
      this.spring,
      -c * 0.37 + this.impulse.shake * 1.65,
      cap + 4 * scale,
      c * 0.74,
      Math.max(0, p * 0.93 - cap - 4 * scale),
    )
    place(this.cap, -c * 0.51, cap, c * 1.02, 7 * scale)
    this.cap.tint = g.qteOpen ? 0x57f1cb : g.charge === 1 ? 0xffc030 : 0xbab8aa
    const width = c * (1 - 0.76 * this.impulse.stretch),
      height = h * (1 + this.impulse.stretch)
    this.lintel.tint = g.auto || g.autoFlight ? 0x329f8a : 0x343739
    this.car.tint = g.charge === 1 ? 0xfff6bf : 0xffffff
    const decorationKey = [g.delivered, g.decorationSeed, w, f, v.ground, v.h, g.height].join('/')
    if (this.decorated !== decorationKey) {
      this.decorated = decorationKey
      this.residents.length = 0
      let used = 0
      if (g.delivered && f >= (set ? 5 : 12)) {
        const low = Math.max(1, Math.floor((v.ground - v.h) / f) + 1)
        const high = Math.min(g.height, Math.ceil(v.ground / f))
        for (let floor = low; floor <= high && used < 160; floor++) {
          if (set) {
            if (family !== 'home' && floor % interval[family] === (family === 'commerce' ? 1 : 0)) {
              const s = this.homes[used] ?? (this.homes[used] = this.structure.addChild(new Sprite()))
              s.visible = true
              s.texture = set[23]
              const span = w * (orbital ? 1.44 : family === 'office' ? 1.04 : 1.18)
              place(s, -span / 2, -floor * U, span, U)
              used++
            }
            continue
          }
          if (family !== 'home') continue
          if (frame.id === 1 && floor % 3 === 0) {
            const s = this.homes[used] ?? (this.homes[used] = this.structure.addChild(new Sprite()))
            s.texture = this.mat.terrace
            s.tint = 0xffffff
            s.visible = true
            place(s, (-w * 118) / 202, -floor * U, (w * 236) / 202, U)
            used++
            continue
          }
          for (const side of [-1, 1]) {
            let seed = (g.decorationSeed ?? 0) ^ Math.imul(floor, 0x9e3779b1) ^ side
            seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d)
            const index = (seed ^ (seed >>> 15)) >>> 0
            if (index % 6 === 5) continue
            const s = this.homes[used] ?? (this.homes[used] = this.structure.addChild(new Sprite()))
            s.visible = true
            s.texture = this.mat.homes[index % this.mat.homes.length]
            if (f >= 24 && index % this.mat.homes.length === 4) {
              const offset = (index >>> 12) % 4
              this.residents.push({ s, offset })
              s.texture = this.mat.poses[12 + ((beat + offset) % 4)]
            }
            s.tint = [0xfff3d6, 0xffceae, 0xc6eeff, 0xffffff][(index >>> 8) % 4]
            place(s, side * w * (0.3 + ((index >>> 6) % 3) * 0.03) - 26, -floor * U + 20, 52, 61)
            used++
          }
        }
      }
      for (; used < this.homes.length; used++) this.homes[used].visible = false
    }
    place(this.car, -width / 2, y - height, width, height)
    if (litMode) {
      this.lamps ??= this.structure.addChild(new WorkLights(this.mat))
      this.lamps.visible = true
      this.lamps.project(
        y,
        width,
        height,
        scale,
        g.charge,
        v.overview || !v.selected,
        siteGeometry[frame.id].regionId,
      )
    } else if (this.lamps) this.lamps.visible = false
    this.body.tint = litMode ? ambient : 0xffffff
    return true
  }
  private markers(w: number, b: number, f: number, height: number, hide: boolean, vh: number) {
    const target = Math.max(1, Math.ceil(53 / f))
    const exp = 10 ** Math.floor(Math.log10(target))
    const stride = ([1, 2, 5, 10].find((n) => n * exp >= target) ?? 10) * exp
    let used = 0
    const highest = Math.floor((b - 10) / f)
    for (
      let i = height <= highest ? height : Math.floor(highest / stride) * stride;
      i > 0 && !hide && used < 10;
      i = i === height ? Math.floor((i - stride * 0.68) / stride) * stride : i - stride
    ) {
      const y = b - i * f
      if (y > vh - 10) break
      let label = this.labels[used]
      if (!label) {
        label = this.addChild(
          new Text({
            text: '',
            resolution: 2,
            style: {
              fontFamily: 'monospace',
              fontSize: 13,
              fontWeight: 'bold',
              fill: 0x233849,
              stroke: { color: 0xfff6db, width: 2.5, join: 'round' },
            },
          }),
        )
        label.anchor.set(0, 0.5)
        this.labels.push(label)
      }
      label.visible = true
      label.alpha = used ? 0.92 : 1
      label.scale.set(Math.min(1, Math.max(0.86, vh / 850)))
      const text =
        '– ' + (i >= 1000000 ? (i / 1e6).toFixed(1) + 'M' : i >= 10000 ? Math.round(i / 1000) + 'k' : i) + 'F'
      if (label.text !== text) label.text = text
      label.position.set(Math.round(w / 2 + 9), Math.round(y))
      used++
    }
    for (let i = used; i < this.labels.length; i++) this.labels[i].visible = false
  }
}
