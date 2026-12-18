import { sweepPose } from './sweep'
import { Container, Sprite } from 'pixi.js'
import type { Cue, Frame } from '../scene'
import type { Materials } from './materials'

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
export const feel = {
  A: { trails: 2, ring: 0.155, tension: 0.04, stretch: 0.045, kick: 0.55 },
  B: { trails: 6, ring: 0.23, tension: 0.08, stretch: 0.085, kick: 1 },
}
const speedLow = 72,
  speedHigh = 930
const lanes = [-0.32, 0.33, -0.14, 0.09, -0.44, 0.47]
const variation = [0.8, 0.52, 1, 0.67, 0.41, 0.95]

// Motion relative to the world, never the camera. The sprite's lower edge stays
// on the projected car contact even at maximum tension and on the first bounce.
export class Impulse extends Container {
  private heat = 0
  private beams: Sprite[] = []
  private confetti: Sprite[] = []
  private confirm = 1
  private burst = 1
  private celebration = 2
  private lines: Sprite[] = []
  private wave: Sprite
  private arc: Sprite
  private spark: Sprite
  private age = 1
  private fullAge = 1
  private wasFull = false
  private impact = 0.5
  private event = ''
  private preset = 0
  private rebound = 0
  stretch = 0
  shake = 0
  longest = 0
  constructor(mat: Materials) {
    super()
    for (let i = 0; i < 6; i++) this.lines.push(this.addChild(new Sprite(mat.trail)))
    for (let i = 0; i < 3; i++) {
      const beam = this.addChild(new Sprite(i === 0 ? mat.path : mat.glow))
      beam.anchor.set(0.5, 1)
      beam.blendMode = 'add'
      this.beams.push(beam)
    }
    for (let i = 0; i < 32; i++) {
      const star = this.addChild(new Sprite(mat.star))
      star.anchor.set(0.5)
      this.confetti.push(star)
    }
    this.wave = this.addChild(new Sprite(mat.ring))
    this.arc = this.addChild(new Sprite(mat.ring))
    this.spark = this.addChild(new Sprite(mat.flash))
    for (const s of [this.wave, this.arc, this.spark]) s.anchor.set(0.5)
  }
  step(frame: Frame, dt: number, mode: 'A' | 'B', events: readonly Cue[], changed: boolean) {
    const { view: v, game: g } = frame,
      cfg = feel[mode]
    const intense = v.selected && !v.overview && mode === 'B'
    const full = g.phase === 'drag' && g.charge >= 1
    const old = this.age < 0.29 || this.fullAge < 0.15
    const wasActive = this.confirm < 0.14 || this.burst < 0.28 || this.celebration < 1.25
    this.confirm += dt
    this.burst += dt
    this.celebration += dt
    this.age += dt
    this.fullAge += dt
    if (full && !this.wasFull) this.fullAge = 0
    if (!full) this.fullAge = 1
    this.wasFull = full
    for (const e of events) {
      if (e.index !== frame.id) continue
      if (e.kind === 'accepted') this.confirm = 0
      if (e.kind === 'combo') this.burst = 0
      if (e.kind === 'delivery') this.celebration = 0
      if (e.kind === 'land') {
        this.age = 0
        this.impact = 0.36 + 0.64 * clamp01(Math.abs(e.impact ?? g.profile?.impactSpeed ?? 20) / 38)
        this.event = 'land'
      } else if (e.kind === 'combo' || e.kind === 'delivery') {
        this.age = 0
        this.event = e.kind
        this.rebound = clamp01(e.amount / 5)
      } else if (e.kind === 'launch') {
        this.preset = (this.preset + 5 + frame.id) % 6
        if (e.launchSource !== 'qte' && g.launchSource !== 'qte') {
          this.age = 0
          this.event = 'launch'
          this.impact = clamp01(g.releaseCharge ?? 1)
        }
      }
    }
    const plan = g.sweepPlan,
      beam = this.beams[0]
    const wasLit = beam.visible
    const sweep = plan && g.sweepAge !== undefined ? sweepPose(g.sweepAge, plan) : null
    beam.visible = !!sweep?.opacity
    if (plan && sweep && beam.visible) {
      beam.position.set(0, v.worldGround - (plan.ground + sweep.tail) * v.floor)
      beam.setSize(plan.width * v.floor, (sweep.head - sweep.tail) * v.floor)
      beam.alpha = sweep.opacity * cfg.kick
    }
    const celebrating = this.celebration < 1.25
    for (let i = 1; i <= 2; i++) {
      const side = this.beams[i]
      side.visible = this.celebration < 0.68
      if (!side.visible) continue
      side.tint = 0xffdc64
      side.position.set((i === 1 ? -1 : 1) * v.width * 0.5, v.ground)
      side.setSize(5, v.floor * g.height)
      side.alpha = (1 - this.celebration / 0.68) * cfg.kick
    }
    for (let i = 0; i < this.confetti.length; i++) {
      const s = this.confetti[i],
        t = this.celebration / 1.25
      s.visible = celebrating && i < (intense ? 32 : 8)
      if (!s.visible) continue
      const f = (i * 0.618) % 1,
        side = i % 2 ? 1 : -1
      s.position.set(
        side * (v.width * 0.35 + (80 + f * 215) * t),
        v.ground - v.floor * g.height * (0.24 + f * 0.7) + t * (395 * t - 140),
      )
      s.rotation = t * (6 + (i % 5))
      s.setSize(11, 12)
      s.alpha = Math.min(1, (1 - t) * 4)
    }
    if (
      !wasLit &&
      !beam.visible &&
      !wasActive &&
      !celebrating &&
      this.confirm >= 0.14 &&
      this.burst >= 0.28 &&
      !changed &&
      !old &&
      this.age > 0.29 &&
      this.fullAge > 0.15
    )
      return false
    const contact = this.event === 'land' || this.event === 'combo'
    const delivery = this.event === 'delivery'
    const special = this.event === 'combo' || delivery
    const t = clamp01(this.age / (special ? cfg.ring : 0.13))
    const power = special ? 0.86 + 0.14 * this.rebound : this.impact
    const ease = 1 - (1 - t) ** 3
    const diameter = Math.min(275, Math.max(46, v.cab * 1.43)) * (0.65 + power * 0.35)
    const tint = delivery ? 0xffcb42 : special ? 0x67ffcf : contact ? 0xffe4ab : 0xffd062
    this.wave.visible = t < 1
    if (this.wave.visible) {
      this.wave.tint = tint
      this.wave.position.set(0, v.ground - 1)
      this.wave.setSize(diameter * (0.61 + ease * (special ? 1.45 : 0.87)), diameter * (0.12 + ease * 0.25))
      this.wave.alpha = (1 - t) ** 1.2 * (special ? 0.98 : 0.62) * cfg.kick
    }
    this.arc.visible = intense && special && t < 1
    if (this.arc.visible) {
      this.arc.tint = tint
      this.arc.position.set(0, v.ground - 2)
      this.arc.setSize(diameter * (0.41 + ease * 1.06), diameter * (0.25 + ease * 0.32))
      this.arc.alpha = 0.86 * (1 - t)
    }
    const fullGlow = 1 - clamp01(this.fullAge / 0.135)
    this.spark.visible = fullGlow > 0 || t < 1
    if (this.spark.visible) {
      this.spark.tint = fullGlow > 0 ? 0xffc946 : tint
      this.spark.position.set(0, fullGlow > 0 ? v.bottom - v.ch * 0.34 : v.ground)
      this.spark.setSize(diameter * (1.52 + ease * 0.32), diameter * (fullGlow > 0 ? 1.35 : 0.68))
      this.spark.alpha = Math.max(0.44 * fullGlow, (special ? 0.73 : 0.36) * (1 - t) ** 2) * cfg.kick
    }
    if (this.confirm < 0.14) {
      this.arc.visible = true
      this.arc.tint = 0x70ffda
      this.arc.alpha = 0.9
      this.arc.position.set(0, v.ground - v.ch * 0.5)
      this.arc.setSize(Math.max(40, v.cab) * (1.55 - this.confirm * 4))
    }
    const targetHeat = intense ? clamp01((g.combo ?? 0) / 10) : 0
    this.heat += (targetHeat - this.heat) * (1 - Math.exp(-dt * 14))
    const speed = g.v ?? 0
    const px = Math.abs(speed) * v.floor
    const r = clamp01((px - speedLow) / (speedHigh - speedLow))
    const strength = r * r * (3 - 2 * r)
    const up = speed > 0
    const compression = clamp01((v.bottom - v.ground) / (v.pit * 0.56))
    const contactPressure = contact
      ? Math.sin(Math.PI * clamp01(this.age / 0.105)) * power * 0.09 * cfg.kick
      : 0
    const launch = up ? 1 - clamp01((g.flightAge ?? 1) / 0.11) : 0
    this.stretch = launch * cfg.stretch * strength - compression * cfg.tension - contactPressure
    this.shake = intense && contact ? Math.exp(-this.age * 24) * Math.sin(this.age * 117) * power : 0
    const edge = up ? v.bottom : v.bottom - v.ch * (1 + this.stretch)
    const limit = up ? v.ground - edge : edge - (v.ground - Math.max(g.height, g.y) * v.floor - v.ch)
    this.longest = 0
    const count =
      v.cab < 5 ? 0 : Math.min(intense ? cfg.trails : 2, Math.ceil(strength * (6 + this.heat * 3)))
    for (let i = 0; i < 6; i++) {
      const line = this.lines[i],
        j = (i + this.preset) % 6
      const length = Math.min(
        limit,
        Math.min(8 + strength * 68, v.cab * 1.35) * variation[j] * (1 + 0.94 * this.heat) * (up ? 1 : 1.17),
      )
      line.visible = i < count && length > 1.25
      if (!line.visible) continue
      this.longest = Math.max(this.longest, length)
      line.anchor.set(0.5, 0)
      line.position.set(lanes[j] * v.cab, edge)
      line.setSize(Math.min(3, Math.max(0.9, v.cab * 0.024)) * (1 + this.heat * 0.9), length)
      line.scale.y = (up ? 1 : -1) * Math.abs(line.scale.y)
      line.alpha = clamp01((0.99 - 0.085 * i) * strength ** 0.72 * (1 + this.heat * 0.48))
      line.tint =
        this.heat > 0.7
          ? [0x98edff, 0xffa7ef, 0xfff2b6][j % 3]
          : this.heat > 0.25
            ? up
              ? 0x69ffda
              : 0x91bcff
            : up
              ? g.launchSource === 'qte'
                ? 0xa5ffe0
                : 0xffca48
              : 0xf9ead1
    }
    return true
  }
}
