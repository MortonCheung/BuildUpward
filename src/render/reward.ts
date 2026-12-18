import { Container, Sprite, Text, Texture } from 'pixi.js'
import type { Cue, Frame } from '../scene'
import type { Materials } from './materials'
import { clamp01 } from './impulse'

// CSS units are intentional for readability. Each emitter keeps its floor anchor
// in world units and reprojects every frame, including during focus changes.
export const payout = {
  A: { count: 1, dust: 2, pop: 0.44, interval: 0.1, speed: 0.72 },
  B: { count: 8, dust: 5, pop: 0.59, interval: 0.086, speed: 1 },
  caps: { motes: 144, numbers: 11, distant: 32 },
}

class NumberBurst extends Container {
  private icon = this.addChild(new Sprite())
  private digits: Sprite[] = []
  age = 0
  life = 0
  amount = 0
  floor = 0
  side = 0
  source = ''
  importance = 0
  flight = 0
  constructor(readonly assets: Materials) {
    super()
    this.icon.texture = assets.coin
    this.icon.anchor.set(0.5)
    this.icon.setSize(29)
  }
  show(value: number) {
    this.amount = value
    const length = String(value).length
    const spacing = 21
    const x = -(length * spacing + 37) / 2
    this.icon.x = x
    let cursor = value
    for (let i = 0; i <= length; i++) {
      const id = i === length ? 10 : cursor % 10
      let char = this.digits[i]
      if (!char) {
        char = this.addChild(new Sprite())
        char.anchor.set(0.5)
        this.digits.push(char)
      }
      char.texture = this.assets.digits[id]
      char.x = x + 31 + (length - i) * spacing
      char.visible = true
      cursor = Math.floor(cursor / 10)
    }
    for (let i = length + 1; i < this.digits.length; i++) this.digits[i].visible = false
    this.visible = true
  }
}
type Mote = {
  s: Sprite
  age: number
  life: number
  speedX: number
  speedY: number
  origin: number
  floor: number
  dy: number
  spin: number
  size: number
  priority: number
}
const gold = 0xffd046
function headline() {
  const text = new Text({
    text: '',
    style: {
      fontFamily: 'PingFang SC, sans-serif',
      fontWeight: 'bold',
      fontSize: 28,
      fill: 0xffe493,
      stroke: { color: 0x302616, width: 5, join: 'round' },
    },
  })
  text.anchor.set(0.5)
  text.visible = false
  return text
}

export class Rewards extends Container {
  private pool: Mote[] = []
  private values: NumberBurst[] = []
  private serial = 0
  private side = 1
  private last?: NumberBurst
  private badge = this.addChild(headline())
  private badgeAge = 0
  private badgeFloor = 0
  private complete = false
  private beam = this.addChild(new Sprite())
  private litAge = 1
  private previousLit = 0
  private active = 0
  constructor(private mat: Materials) {
    super()
    this.beam.texture = mat.sweep
    this.beam.anchor.set(0.5)
    this.beam.visible = false
  }
  get particles() {
    return this.active
  }
  private slot(priority: number, limit: number) {
    let replace: Mote | undefined
    for (const e of this.pool) {
      if (!e.s.visible) return e
      if (
        !replace ||
        e.priority < replace.priority ||
        (e.priority === replace.priority && e.age / e.life > replace.age / replace.life)
      )
        replace = e
    }
    if (this.pool.length >= limit) return replace && replace.priority <= priority ? replace : undefined
    const s = this.addChild(new Sprite())
    s.anchor.set(0.5)
    const e = {
      s,
      age: 0,
      life: 0,
      speedX: 0,
      speedY: 0,
      origin: 0,
      floor: 0,
      dy: 0,
      spin: 0,
      size: 0,
      priority: 0,
    }
    this.pool.push(e)
    return e
  }
  private spray(
    n: number,
    origin: number,
    floor: number,
    dy: number,
    priority: number,
    tint: number,
    far: boolean,
    delay = 0,
    weld = false,
  ) {
    for (let i = 0; i < n; i++) {
      const e = this.slot(priority, far ? payout.caps.distant : payout.caps.motes)
      if (!e) break
      const coin = priority > 0,
        dir = origin < 0 ? -1 : 1
      const seed = (++this.serial * 0.6180339887) % 1
      e.s.texture = coin ? this.mat.coin : weld ? this.mat.weld : Texture.WHITE
      e.s.tint = tint
      e.s.visible = true
      e.age = -delay
      e.life = (coin ? 0.4 : 0.2) + seed * 0.13
      e.speedX = dir * (coin ? 52 + seed * 166 : 120 + 115 * seed)
      e.speedY = -(coin ? 97 + seed * 105 + (i % 3) * 23 : 45 + seed * 75)
      e.origin = origin
      e.floor = floor
      e.dy = dy
      e.spin = coin ? 9 + seed * 10 : 0
      e.size = coin ? 13 + seed * 5 : weld ? 8 + seed * 6 : 3 + seed * 4
      e.priority = priority
    }
  }
  private credit(e: Cue, cfg: typeof payout.A, far: boolean) {
    if (e.amount <= 0) return
    const source = e.source || 'floor',
      sweep = source === 'sweep',
      passage = source === 'passUp' || source === 'passDown',
      floor = passage || source === 'floor' || source === 'descent'
    const importance =
      source === 'delivery' ? 4 : source === 'combo' || sweep ? 3 : source === 'operation' || passage ? 1 : 2
    const interval = far ? 0.16 : sweep ? 0.075 : cfg.interval
    if (floor || sweep) {
      const hits = Math.min(4, e.hits ?? 1)
      const count = far ? 2 : passage ? Math.max(2, Math.ceil(cfg.count * 0.4)) : cfg.count + (sweep ? 2 : 0)
      for (let pass = 0; pass < hits; pass++) {
        for (const sign of [-1, 1]) {
          this.spray(
            Math.ceil(count / 2),
            sign * 0.14,
            e.floor,
            0,
            importance,
            passage ? 0xb9f4ff : 0xffffff,
            far,
            pass * 0.032,
          )
        }
      }
    }
    const last = this.last
    if (
      last &&
      (floor || sweep) &&
      last.age < interval &&
      last.flight === (e.flightId ?? 0) &&
      last.source === source
    ) {
      last.show(last.amount + e.amount)
      last.floor = e.floor
      return
    }
    let effect: NumberBurst | undefined
    for (const item of this.values) {
      if (!item.visible) {
        effect = item
        break
      }
    }
    if (!effect && this.values.length < payout.caps.numbers) {
      effect = this.addChild(new NumberBurst(this.mat))
      this.values.push(effect)
    }
    if (!effect) {
      for (const item of this.values)
        if (
          !effect ||
          item.importance < effect.importance ||
          (item.importance === effect.importance && item.age > effect.age)
        )
          effect = item
    }
    if (!effect) return
    if (floor || sweep) this.side *= -1
    effect.side =
      source === 'landing'
        ? -1
        : source === 'combo' || source === 'operation'
          ? 1
          : source === 'delivery'
            ? 0
            : this.side
    effect.age = 0
    effect.life = source === 'delivery' ? 1.15 : far ? 0.49 : floor ? cfg.pop : sweep ? 0.48 : 0.79
    effect.floor = e.floor
    effect.importance = importance
    effect.source = source
    effect.flight = e.flightId ?? 0
    effect.show(e.amount)
    this.last = effect
    if (source === 'operation' || floor || sweep) return
    if (source === 'delivery') {
      for (const sign of [-1, 1])
        this.spray(
          far ? 2 : passage ? Math.max(2, Math.ceil(cfg.count * 0.4)) : cfg.count * 3,
          sign * 0.186,
          0,
          -8,
          4,
          0xffffff,
          far,
        )
    } else {
      const count = far ? 1 : sweep ? cfg.count + 1 : source === 'combo' ? cfg.count * 2 : cfg.count
      this.spray(count, effect.side * 0.285, e.floor, 0, importance, 0xffffff, far)
    }
  }
  private cue(e: Cue, cfg: typeof payout.A, far: boolean) {
    if (e.kind === 'work') {
      const major = e.amount === 2
      const side = e.floor % 2 ? 1 : -1
      const n = far || cfg === payout.A ? 1 : major ? 4 : 2
      this.spray(n, 0.18 * side, e.floor, 0, 0, major ? gold : 0xa3eeff, far, 0, true)
      if (n > 1) this.spray(n - 1, -0.18 * side, e.floor, 2, 0, 0xeadac2, far, 0.035)
      return
    }
    if (e.kind === 'cross') {
      this.spray(1, 0.17, e.floor, 0, 0, 0xb7dcea, far)
      return
    }
    if (e.kind === 'coin') {
      this.credit(e, cfg, far)
      return
    }
    if (e.kind === 'launch') this.last = undefined
    if (e.kind === 'land' || e.kind === 'combo' || e.kind === 'launch') {
      const success = e.kind === 'combo',
        up = e.kind === 'launch'
      if (up && e.launchSource === 'qte') return
      const dust = far
        ? 1
        : success
          ? cfg.dust + Math.min(e.amount, 3)
          : up
            ? Math.ceil(cfg.dust / 2)
            : cfg.dust
      for (const side of [-1, 1])
        this.spray(dust, side * 0.16, 0, 0, 0, success ? 0x72f6d4 : up ? 0xffdc83 : 0xe4d7c0, far)
    }
    if (e.kind === 'delivery' || (e.kind === 'apex' && e.amount > 0 && !far)) {
      this.complete = e.kind === 'delivery'
      this.badge.text = this.complete ? '竣工  ·  共 ' + e.amount + ' 金币' : '↑ ' + e.amount + 'F'
      this.badge.visible = true
      this.badgeAge = 0
      this.badgeFloor = e.floor
      if (!this.complete) this.spray(cfg.dust, 0.36, e.floor, -10, 0, gold, far)
    }
  }
  step(frame: Frame, dt: number, mode: 'A' | 'B', events: readonly Cue[]) {
    const { game: g, view: v } = frame
    const far = !v.selected || v.overview || v.floor < 8
    const cfg = payout[far ? 'A' : mode]
    let dirty = this.badge.visible || this.litAge < 0.2 || this.beam.visible
    // Advance prior events before spawning new ones so a hitch cannot instantly
    // expire the confirmation for a reward that arrived on this very frame.
    for (const m of this.pool)
      if (m.s.visible) {
        m.age += dt
        dirty = true
        if (m.age >= m.life) m.s.visible = false
      }
    for (const n of this.values)
      if (n.visible) {
        n.age += dt
        dirty = true
        if (n.age >= n.life) n.visible = false
      }
    this.badgeAge += dt
    this.litAge += dt
    if (g.delivering && this.previousLit !== (g.litCount ?? 0)) {
      this.litAge = 0
      dirty = true
    }
    this.previousLit = g.litCount ?? 0
    for (const e of events)
      if (e.index === frame.id) {
        this.cue(e, cfg, far)
        dirty = true
      }
    if (!dirty) return false
    const scale = Math.max(0.66, Math.min(1.22, v.floor / 69))
    const readable = Math.min(1, Math.max(0.82, v.h / 800))
    const b = v.ground
    this.active = 0
    for (const e of this.pool) {
      if (!e.s.visible) continue
      if (e.age < 0) {
        e.s.alpha = 0
        continue
      }
      this.active++
      const t = e.age,
        life = t / e.life,
        u = cfg.speed * scale
      const y = b - e.floor * v.floor + e.dy + u * t * (e.speedY + 265 * t)
      const x = v.width * e.origin + u * t * e.speedX
      e.s.position.set(x, y)
      e.s.alpha = Math.min(1, (1 - life) * 3.2)
      const size = e.size * (e.spin ? Math.max(0.77, scale) : scale)
      e.s.rotation = e.spin ? 0 : t * 5
      e.s.setSize(e.spin ? size * (0.21 + 0.79 * Math.abs(Math.cos(t * e.spin))) : size, size)
    }
    for (const e of this.values) {
      if (!e.visible) continue
      const t = e.age / e.life
      const final = e.source === 'delivery',
        bottom = e.source === 'landing' || e.source === 'combo' || e.source === 'operation'
      const payoutSize = (final ? 29 : far ? 16 : bottom ? 24 : e.source === 'sweep' ? 21 : 19) * readable
      const dx = bottom || final ? 66 : Math.min(v.w * 0.195, v.width * 0.5 + (e.side > 0 && !far ? 94 : 46))
      const x =
        e.side * ((this.complete && e.source === 'sweep' ? Math.max(dx, 170) : dx) + Math.min(13, t * 19))
      const y = b - e.floor * v.floor - (final ? 91 : bottom ? 40 : 11) - t * (final ? 12 : 34)
      e.position.set(x, Math.max(25, y))
      e.scale.set((payoutSize / 32) * (1 + Math.sin(Math.min(1, t * 4) * Math.PI) * 0.16))
      e.alpha = Math.min(1, (1 - t) * 3.6)
    }
    if (this.badge.visible) {
      const t = this.badgeAge / (this.complete ? 1.5 : 0.72)
      this.badge.visible = t < 1
      const y = this.complete ? b - 135 : b - this.badgeFloor * v.floor - 44
      this.badge.position.set(
        this.complete ? 0 : Math.min(v.w * 0.18, v.width * 0.5 + 40),
        Math.max(19, y - t * 19),
      )
      this.badge.scale.set(
        (this.complete ? (far ? 0.71 : 1) : 0.83) *
          readable *
          (1 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 6))),
      )
      this.badge.alpha = clamp01((1 - t) * 3)
    }
    this.beam.visible = !!g.delivering && this.litAge < 0.17
    if (this.beam.visible) {
      this.beam.tint = 0xffdf69
      this.beam.position.set(0, b - (g.height - this.previousLit + 0.45) * v.floor)
      this.beam.setSize(v.width * 1.6, Math.max(32, v.floor * 1.5))
      this.beam.alpha = (1 - this.litAge / 0.17) * (mode === 'A' ? 0.24 : 0.83)
    }
    return true
  }
}
