import { elevations, positions, bounds, buildingWidth } from './core/config'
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
export function fit(w: number, h: number, index: number, height: number, group = false): Projection {
  const ground = h * L.ground
  const floor = Math.min(
    (ground - h * (group ? 0.18 : 0.033)) / (Math.max(height, 6) + 1.12),
    w * (group ? 0.56 / (L.spacing + 6) : 0.31 / L.building),
    (h - ground - h * 0.026) / L.pit,
  )
  return {
    ground: ground + elevations[index] * floor,
    floor,
    originX:
      w * L.center - (group && index < 4 ? (siteX(index & ~1) + siteX(index | 1)) / 2 : siteX(index)) * floor,
  }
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
  private start = copy(this.pose)
  private goal = copy(this.pose)
  private elapsed = 0
  private duration = 0
  private target = ''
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
  pan(dx: number, dy: number) {
    this.manual = true
    this.to(this.bound({ ...this.pose, originX: this.pose.originX + dx, ground: this.pose.ground + dy }), 0)
  }
  constructor(readonly smooth = true) {}
  get moving() {
    return this.elapsed < this.duration
  }
  reset() {
    this.target = ''
    this.manual = false
  }
  private to(p: Projection, time: number) {
    this.start = copy(this.pose)
    this.goal = p
    const distance = Math.min(
      1,
      Math.abs(Math.log(p.floor / this.pose.floor)) + Math.abs(p.originX - this.pose.originX) / 1280,
    )
    this.duration = time === L.wheelTime ? time : time * (0.8 + 0.2 * distance)
    this.elapsed = 0
    if (!time) this.pose = copy(p)
  }
  wheel(x: number, y: number, delta: number, w: number, h: number, _index?: number) {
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
    const height = group ? Math.max(...g.sites.filter((b) => b.unlocked).map(reach)) : reach(g.current)
    const mapScale = Math.min((h * 0.78) / bounds.top, (w * 0.62) / (bounds.right - bounds.left))
    const goal =
      g.view === 'L3'
        ? {
            floor: mapScale,
            ground: h * 0.86,
            originX: w * 0.5 - ((bounds.right + bounds.left) / 2) * mapScale,
          }
        : fit(w, h, g.selected, height, group)
    if (size !== this.size || key !== this.target) {
      this.manual = false
      this.to(goal, size !== this.size ? 0 : L.focusTime)
      this.size = size
      this.target = key
      this.planned = height
    } else if (!this.manual && height > this.planned) {
      this.planned = height
      this.to(goal, L.growthTime)
    }
    if (this.moving) {
      this.elapsed = Math.min(this.duration, this.elapsed + dt)
      const u = this.elapsed / this.duration
      const t = this.manual ? 1 - (1 - u) ** 2 : u * u * (3 - 2 * u)
      for (const k of ['originX', 'floor', 'ground'] as const)
        this.pose[k] = this.start[k] + (this.goal[k] - this.start[k]) * t
      if (!this.moving) this.pose = copy(this.goal)
    }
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
