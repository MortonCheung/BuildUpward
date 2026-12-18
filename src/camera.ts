import { elevations, positions, bounds, buildingWidth, mountain, siteGeometry, regions } from './core/config'
import type { Building, Game } from './core/game'
export const layout = {
  center: 0.5275,
  ground: 0.766,
  building: buildingWidth,
  cab: 1.02,
  ch: 0.76,
  pit: 1.85,
  travel: 1.03,
  spacing: positions[1] - positions[0],
  drag: 0.146,
  maxDrag: 150,
  deadZone: 4,
  keyboardPixelsPerSecond: 660,
  release: 0.078,
  landing: 0.15,
  hudWidth: 1280,
  hudHeight: 760,
  hudMax: 1.27,
  focusTime: 0.48,
  growthTime: 0.52,
  wheelTime: 0.14,
}
const L = layout
export function viewport() {
  const vv = window.visualViewport
  const w = Math.max(1, Math.round(vv?.width || innerWidth)),
    h = Math.max(1, Math.round(vv?.height || innerHeight))
  return {
    w,
    h,
    left: vv?.offsetLeft || 0,
    top: vv?.offsetTop || 0,
    scale: Math.min(L.hudMax, w / L.hudWidth, h / L.hudHeight),
  }
}
export type Projection = { originX: number; ground: number; floor: number }
export const project = (p: Projection, x: number, y: number) => ({
  x: p.originX + x * p.floor,
  y: p.ground - y * p.floor,
})
export const inverse = (p: Projection, x: number, y: number) => ({
  x: (x - p.originX) / p.floor,
  y: (p.ground - y) / p.floor,
})
export const siteX = (index: number) => positions[index]
export function fit(
  w: number,
  h: number,
  index: number,
  height: number,
  group = false,
  operating = false,
): Projection {
  const ground = h * (operating ? 0.895 : L.ground)
  const ids = group ? regions[siteGeometry[index].regionId].sites : [index]
  const base = Math.min(...ids.map((i) => elevations[i]))
  let left = Math.min(...ids.map((i) => siteX(i))) - L.building / 2
  let right = Math.max(...ids.map((i) => siteX(i))) + L.building / 2
  if (group && ids.includes(4)) left = mountain.left
  if (group && ids.includes(5)) left = Math.min(left, siteX(5) - 15)
  if (group && ids.includes(6)) right = Math.max(right, siteX(6) + 9)
  const top = group ? Math.max(height, ids.includes(4) ? mountain.peak.y - base : 0) : height
  const upper = group ? Math.max(0.18 * h, Math.min(124, h * 0.32)) : h * 0.033
  const floor = Math.min(
    (ground - upper) / (Math.max(top, 6) + 1.12),
    w * (group ? (w < 570 ? 0.76 : 0.56) / (right - left + 1.8) : 0.31 / L.building),
    (h - ground - h * 0.026) / L.pit,
    // Keep the summit below the left HUD when it projects behind the skill controls.
    index === 4 && !group && w < 810 ? Math.max(ground * 0.45, ground - 218) / mountain.peak.y : Infinity,
  )
  return { ground: ground + base * floor, floor, originX: w * L.center - (left + right) * 0.5 * floor }
}

function worldFit(w: number, h: number, top: number): Projection {
  const ground = Math.min(h * 0.8, Math.max(h * 0.51, h - (w <= 800 || h <= 850 ? 136 : 168)))
  const floor = Math.min(
    (ground - h * 0.055) / top,
    (w * (w <= 800 ? 0.88 : 0.59)) / (bounds.right - bounds.left),
  )
  return { floor, ground, originX: w * 0.5 - (bounds.right + bounds.left) * 0.5 * floor }
}
export const contact = (v: View) => ({
  x: v.x,
  y: v.ground - v.ch / 2,
  width: v.cab * 1.13,
  height: v.ch * 1.17,
})
export type View = Projection & {
  x: number
  w: number
  h: number
  width: number
  cab: number
  ch: number
  spring: number
  worldGround: number
  bottom: number
  pit: number
  drag: number
  selected: boolean
  overview: boolean
}
const copy = (p: Projection) => ({ originX: p.originX, ground: p.ground, floor: p.floor })
export class DistrictCamera {
  pose = fit(1280, 760, 0, 6)
  private momentum = [0, 0, 0]
  private keys = { x: 0, y: 0 }
  private goal = copy(this.pose)
  private elapsed = 0
  private duration = 0
  private target = ''
  private operating = false
  private size = ''
  private planned = 0
  private w = 0
  private h = 0
  private ceiling = bounds.top
  manual = false
  get mode() {
    return this.manual ? 'free' : 'auto'
  }
  private bound(p: Projection) {
    const margin = 12 * p.floor
    p.originX = Math.min(
      this.w * 0.5 - bounds.left * p.floor,
      Math.max(this.w * 0.5 - bounds.right * p.floor, p.originX),
    )
    p.ground = Math.min(
      this.h * 0.5 + this.ceiling * p.floor + margin,
      Math.max(this.h * 0.5 - margin, p.ground),
    )
    return p
  }
  stopKeys() {
    this.keys.x = this.keys.y = 0
  }
  // Integrate an exponential velocity ramp exactly, including deceleration after key-up.
  keyboard(x: number, y: number, dt: number) {
    if (!(dt > 0)) return
    const travel = (axis: 'x' | 'y', target: number) => {
      const rate = target ? 20 : 32
      const old = this.keys[axis]
      const diff = (old - target) * -Math.expm1(-rate * dt)
      this.keys[axis] = old - diff
      if (!target && Math.abs(this.keys[axis]) < 0.5) this.keys[axis] = 0
      return target * dt + diff / rate
    }
    const dx = travel('x', x),
      dy = travel('y', y)
    if (dx || dy) this.translate(dx, dy)
  }
  private translate(dx: number, dy: number) {
    this.manual = true
    this.to(this.bound({ ...this.pose, originX: this.pose.originX + dx, ground: this.pose.ground + dy }), 0)
  }
  pan(dx: number, dy: number) {
    this.stopKeys()
    this.translate(dx, dy)
  }
  pinch(x: number, y: number, ratio: number, dx: number, dy: number) {
    if (!(ratio > 0 && Number.isFinite(ratio))) return
    const a = inverse(this.pose, x, y)
    const floor = Math.max(
      Math.min(this.pose.floor, this.h / 250, this.w / 160),
      Math.min(this.h * 0.26, this.pose.floor * ratio),
    )
    this.stopKeys()
    this.manual = true
    this.to(this.bound({ floor, originX: x + dx - a.x * floor, ground: y + dy + a.y * floor }), 0)
  }
  constructor(readonly smooth = true) {}
  get moving() {
    return this.elapsed < this.duration
  }
  reset() {
    this.stopKeys()
    this.target = ''
    this.manual = false
  }
  private to(p: Projection, time: number) {
    this.goal = p
    this.duration = time
    this.elapsed = 0
    if (!time) {
      this.pose = copy(p)
      this.momentum.fill(0)
    }
  }
  private advance(dt: number, w: number, h: number) {
    const p = this.pose,
      q = this.goal
    this.elapsed += dt
    if (this.elapsed >= this.duration) {
      this.pose = copy(q)
      this.momentum.fill(0)
      return
    }
    if (this.manual) {
      // Both projections share the cursor anchor. Blend positions by the
      // resulting scale fraction, including when the cursor itself moved.
      const floor = p.floor * Math.exp(Math.log(q.floor / p.floor) * -Math.expm1((-7 * dt) / L.wheelTime))
      const mix = q.floor === p.floor ? 1 : (floor - p.floor) / (q.floor - p.floor)
      this.pose = {
        floor,
        originX: p.originX + (q.originX - p.originX) * mix,
        ground: p.ground + (q.ground - p.ground) * mix,
      }
      return
    }
    const rate = 14 / this.duration,
      decay = Math.exp(-rate * dt)
    const damp = (i: number, from: number, to: number) => {
      const delta = from - to,
        v = this.momentum[i],
        c = v + rate * delta
      this.momentum[i] = (v - rate * c * dt) * decay
      return to + (delta + c * dt) * decay
    }
    const x = w * L.center,
      y = h * L.ground
    const from = inverse(p, x, y),
      to = inverse(q, x, y)
    const floor = Math.exp(damp(2, Math.log(p.floor), Math.log(q.floor)))
    this.pose = {
      floor,
      originX: x - damp(0, from.x, to.x) * floor,
      ground: y + damp(1, from.y, to.y) * floor,
    }
  }
  wheel(x: number, y: number, delta: number, w: number, h: number, _index?: number) {
    this.stopKeys()
    this.momentum.fill(0)
    const anchor = inverse(this.pose, x, y)
    const reverse = (this.goal.floor - this.pose.floor) * delta > 0
    const base = this.manual && !reverse ? this.goal.floor : this.pose.floor
    const floor = Math.max(
      Math.min(this.pose.floor, h / 250, w / 160),
      Math.min(h * 0.26, base * Math.exp(-0.00183 * delta)),
    )
    this.to(
      this.bound({ floor, originX: x - anchor.x * floor, ground: y + anchor.y * floor }),
      this.smooth ? L.wheelTime : 0,
    )
    this.manual = true
  }
  tick(dt: number, w: number, h: number, g: Game) {
    const size = w + '/' + h,
      key = g.view + g.selected,
      group = g.view === 'L2'
    if (this.manual && key === this.target && size !== this.size) {
      this.to(
        {
          ...this.pose,
          originX: this.pose.originX + (w - this.w) / 2,
          ground: this.pose.ground + (h - this.h) / 2,
        },
        0,
      )
      this.size = size
    }
    this.w = w
    this.h = h
    this.ceiling = Math.max(bounds.top, g.current.spec.floors)
    const reach = (b: Building) =>
      Math.max(b.height, b.phase === 'up' || b.phase === 'down' ? b.flightTarget : 0)
    const map = g.view === 'L3'
    const height = map
      ? Math.max(
          mountain.peak.y,
          ...g.buildings.map((b) => elevations[b.spec.id] + Math.max(6, reach(b)) + 4),
        )
      : group
        ? Math.max(...g.sites.filter((b) => b.unlocked).map(reach), 0)
        : reach(g.current)
    // A commissioned home needs no drag reserve until the lift is recalled.
    const b = g.current
    const operating =
      !map &&
      !group &&
      siteGeometry[g.selected].family === 'home' &&
      b.delivered &&
      !b.pendingChoice &&
      !b.service.manual &&
      b.phase === 'idle'
    const changed = this.operating !== operating
    this.operating = operating
    const goal = map ? worldFit(w, h, height) : fit(w, h, g.selected, height, group, operating)
    if (size !== this.size || key !== this.target) {
      this.manual = false
      this.to(goal, size !== this.size ? 0 : L.focusTime)
      this.size = size
      this.target = key
      this.planned = height
    } else if (!this.manual && (changed || height > this.planned)) {
      this.planned = height
      this.to(goal, L.growthTime)
    }
    if (this.moving) this.advance(Math.max(0, dt), w, h)
  }
  frame(b: Building, w: number, h: number, selected: number, overview: boolean): View {
    const p = this.pose,
      s = p.floor,
      x = project(p, siteX(b.spec.id), 0).x
    const ground = p.ground - elevations[b.spec.id] * s
    const pull =
      b.phase === 'drag'
        ? b.charge
        : b.phase === 'rebound'
          ? 0.23 * Math.sin(Math.PI * b.contactRatio)
          : b.phase === 'up'
            ? (b.launchSource === 'qte' ? 0 : b.releaseCharge) * Math.max(0, 1 - b.flightAge / L.release) ** 2
            : b.autoCharge > 0
              ? b.autoCharge
              : b.landingAge < L.landing
                ? 0.13 * Math.sin((Math.PI * b.landingAge) / L.landing)
                : 0
    return {
      ...p,
      ground,
      worldGround: p.ground,
      w,
      h,
      x,
      width: s * L.building,
      cab: s * L.cab,
      ch: s * L.ch,
      pit: s * L.pit,
      drag: Math.min(L.maxDrag, h * L.drag),
      spring: Math.max(pull, b.spring.pull * Math.min(1, b.timeToLand / 0.12)) * L.travel,
      bottom: ground + (pull * L.travel - b.y - b.serviceY) * s,
      selected: selected === b.spec.id,
      overview,
    }
  }
}
export function visible(v: View) {
  return v.x + v.width * 0.85 >= 0 && v.x - v.width * 0.85 <= v.w
}
