import { siteGeometry } from '../core/config'
import { Container, Sprite, Texture } from 'pixi.js'
import type { Cue, Frame } from '../scene'
import type { Materials } from './materials'
import { Rewards } from './reward'

function ramp(t: number) {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
export class FeedbackLayer extends Container {
  readonly rewards: Rewards
  get particles() {
    return this.rewards.particles
  }
  private last = -1
  private workingUntil = 0
  private jib = -10
  private paused = 0
  private strikeAt = -10
  private crane = this.addChild(new Sprite())
  private trolley = this.addChild(new Sprite(Texture.WHITE))
  private rope = this.addChild(new Sprite(Texture.WHITE))
  private hook = this.addChild(new Sprite())
  private runner = this.addChild(new Sprite())
  private crate = this.addChild(new Sprite())
  private crew = this.addChild(new Sprite())
  private goods = this.addChild(new Sprite())
  private marker = this.addChild(new Sprite())
  constructor(private mat: Materials) {
    super()
    this.crane.texture = mat.crane
    this.hook.texture = mat.hook
    this.trolley.tint = this.rope.tint = 0x303336
    this.runner.texture = this.crew.texture = mat.worker
    this.crate.texture = this.goods.texture = mat.pallet
    this.marker.texture = mat.cone
    this.crew.anchor.set(0.5, 1)
    this.runner.anchor.set(0.5, 1)
    this.rewards = this.addChild(new Rewards(mat))
  }
  step(frame: Frame, dt: number, mode: 'A' | 'B', events: readonly Cue[], changed: boolean) {
    const { game: g, view: v } = frame

    const dirty = this.rewards.step(frame, dt, mode, events)
    const fps = mode === 'B' ? 24 : 12
    const tick = Math.floor((performance.now() * fps) / 1000)
    const now = tick / fps
    if (!g.delivered)
      for (const e of events) {
        if (e.index !== frame.id) continue
        if (e.kind === 'launch') {
          this.workingUntil = now + 4.6
          if (now - this.jib >= 8) this.jib = now
        }
        if (e.kind === 'apex') {
          this.paused += Math.min(1, now - this.strikeAt)
          this.strikeAt = now
          this.workingUntil = now + 3.1
        }
      }
    const active = !g.delivered && v.floor > 7
    if (!changed && (!active || tick === this.last)) return dirty
    this.last = tick
    const t = Math.min(8, now - this.jib)
    const w = v.width,
      u = w / 420,
      b = v.ground
    const top = b - Math.max(g.y, g.height) * v.floor
    this.crane.visible = this.hook.visible = this.rope.visible = this.trolley.visible = active
    this.crane.position.set(-231 * u, top - 78 * u)
    this.crane.setSize(154 * u, 74 * u)
    // Fixed roof mast. Lift a pallet, shuttle along the jib and lower it
    // before the trolley returns empty to the supply point.
    const cycle = t % 8
    const lift = ramp(cycle - 0.5) - ramp(cycle - 3.6)
    const move = ramp((cycle - 1.6) / 1.9) - ramp((cycle - 5.8) / 1.6)
    const empty = ramp(cycle - 4.7) - ramp((cycle - 7.4) / 0.6)
    const x = (-146 + 51 * move) * u
    const drop = (13 - 11 * (lift + empty)) * u
    this.trolley.position.set(x - 7 * u, top - 48 * u)
    this.trolley.setSize(14 * u, 6 * u)
    this.rope.position.set(x - u, top - 42 * u)
    this.rope.setSize(2 * u, drop)
    this.hook.position.set(x - 6 * u, top - 42 * u + drop)
    this.hook.setSize(12 * u, 12 * u)
    this.crate.visible = active
    this.crate.position.set(x - 14 * u, top - 19 * u - lift * 11 * u)
    this.crate.setSize(28 * u, 14 * u)
    this.crate.alpha = ramp(cycle * 4) - ramp((cycle - 4.8) * 2)
    // Each route owns a separate lane, clear of the shaft and crane.
    const near = active && v.floor > 12
    const age = now - this.strikeAt
    const route = (sprite: Sprite, start: number, length: number, y: number, offset: number) => {
      sprite.visible = near
      if (!near) return
      const roof = sprite === this.crew
      const strikes = roof && age >= 0 && age < 1
      const clock = roof ? now - this.paused - Math.max(0, Math.min(age, 1)) : now
      const cycle = (clock + offset + frame.id * 1.73) % 6
      const back = cycle >= 3
      const step = Math.round((((length * (back ? 6 - cycle : cycle)) / 3) * 24) / 100)
      const distance = (step * 100) / 24
      const carry = !roof && now < this.workingUntil
      const stride = (back ? 4 - (step % 4) : step) % 4
      const frameIndex = strikes ? 8 + (Math.floor(age * 8) % 4) : (carry ? 4 : 0) + stride
      sprite.texture = (
        siteGeometry[frame.id].regionId >= 3
          ? this.mat.suits
          : siteGeometry[frame.id].regionId === 2
            ? this.mat.winter
            : this.mat.poses
      )[frameIndex]
      sprite.position.set((start + distance) * u, y - (roof ? 5 : 0) * u)
      sprite.setSize(50 * u, 50 * u)
      sprite.scale.x = Math.abs(sprite.scale.x) * (back ? -1 : 1)
    }
    route(this.crew, 100, 70, top, 1.26)
    route(this.runner, 248, 52, b, 0)
    this.goods.visible = this.marker.visible = near
    this.goods.position.set(317 * u, b - 34 * u)
    this.goods.setSize(67 * u, 34 * u)
    this.marker.position.set(-w * 0.63, b - 29 * u)
    this.marker.setSize(24 * u, 29 * u)
    return true
  }
}
