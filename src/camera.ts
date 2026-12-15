import { world } from './core/world'

// V0.0.3 镜头模型。唯一缩放来源是 s（px/世界单位，1 单位 = 1 层高）：
// 建筑、楼层纹理、电梯、弹簧井、工人、起重机全部 ×s 等比缩放。
// 建筑宽度固定为 world.width×s，楼层固定为 s 高——增长只表现为真正的纵向扩张。
export const layout = {
  center: 0.5275, // 建筑中心屏幕偏移（52.75%，+4~+7 带内）
  ground: 0.758, // 地面线
  widthShare: 0.3, // 矮楼宽度封顶：楼宽≈30% 屏宽
  heightShare: 0.8, // 楼体占地上高度约 80%（构图目标）
  districtShare: 0.52, // L2 全景构图比例（更低留出建筑群语境）
  headroom: 0.5, // 楼顶飞行余量（层）
  pitKeep: 0.07, // 屏幕底部操作留白
  minScale: 3, // 极端超高楼的可读下限（px/层）
  deadZone: 4,
  maxDrag: 155,
  dragShare: 0.146,
  minDrag: 30, // 远景缩放下最小蓄力行程
  release: 0.085, // 发射后弹簧复位形变窗口
  landing: 0.165, // 触底缓冲窗口
  rebound: 0.085, // 触底压缩幅度
  comboSeconds: 1.05,
  transition: 0.38, // 焦点切换平滑时间
  hudWidth: 1280,
  hudHeight: 760,
  hudMax: 1.27,
  // 伪自由镜头：z=1 为当前楼默认构图，z=0 为建筑群全景（连续过渡）
  zoomStep: 0.0011,
  zoomIn: 1.5,
  zoomOut: -0.25,
  levelIn: 0.6, // z 越过此值进入 L1
  levelOut: 0.5, // z 跌破此值进入 L2（滞回带）
  smoothOut: 0.35, // 拉远（突破新高度）平滑时间常数
  smoothIn: 1.2, // 拉近平滑时间常数
}
const L = layout
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

export function viewport() {
  const vv = window.visualViewport
  const w = Math.round(vv?.width || innerWidth), h = Math.round(vv?.height || innerHeight)
  return {
    w, h, left: vv?.offsetLeft || 0, top: vv?.offsetTop || 0,
    scale: Math.min(L.hudMax, w / L.hudWidth, h / L.hudHeight),
  }
}
type Pose = {
  height: number; y: number; phase: string
  charge: number; releaseCharge: number; flightAge: number; landingAge: number
}
export type Site = { x: number; height: number }

// 自动构图目标比例：宽度封顶 + 楼体占地上高度约 80%（构图目标）+ 弹簧井可见。
export function framing(w: number, h: number, frontier: number) {
  const ground = h * L.ground
  return Math.max(
    L.minScale,
    Math.min(
      (w * L.widthShare) / world.width,
      (L.heightShare * ground) / (frontier + L.headroom),
      (h - ground - h * L.pitKeep) / world.pit,
    ),
  )
}

export class Camera {
  private s = 0 // 当前 px/层（对数平滑）
  private centerW = 0 // 当前世界焦点 x
  private zTarget = 1 // 用户缩放目标（0=全景，1=默认构图）
  private z = 1
  private record = 0 // 历史最高点（滞回防抖）
  private hold = 0
  private level: 'L1' | 'L2' = 'L1'
  private focusX: number | null = null // 点击聚焦
  private inited = false

  get moving() {
    return this.focusX !== null
  }
  get view() {
    return this.level
  }
  get zooming() {
    return Math.abs(this.z - this.zTarget) > 0.004
  }
  // 滚轮 / 触控板捏合：连续缩放。
  zoomBy(delta: number) {
    this.zTarget = clamp(this.zTarget + delta, L.zoomOut, L.zoomIn)
    this.focusX = null
  }
  // 复位至当前楼默认自动构图。
  restore() {
    this.zTarget = 1
    this.focusX = null
  }
  // L2 导航：拉远到建筑群全景。
  overview() {
    this.zTarget = 0
    this.focusX = null
  }
  // 点击其他建筑平滑聚焦。
  focus(index: number, sites: Site[]) {
    const site = sites[index]
    if (!site) return
    this.zTarget = 1
    this.focusX = site.x
  }
  // 点击命中：世界 x 在某楼宽度内即选中。
  pick(clientX: number, w: number, sites: Site[]) {
    for (let i = 0; i < sites.length; i++) {
      const sx = w * L.center + (sites[i].x - this.centerW) * this.s
      if (Math.abs(clientX - sx) <= (world.width * this.s) / 2 + 12) return i
    }
    return null
  }

  // 平滑更新。frontier 为施工/飞行最高点（层），只跟建筑成长。
  tick(dt: number, w: number, h: number, sites: Site[], selected: number) {
    // 滞回：历史最高点不因电梯回落而回落，短暂低于 92% 持续 2.5s 才衰减。
    const frontier = Math.max(sites[selected]?.height ?? 0, 0.5)
    if (frontier >= this.record) {
      this.record = frontier
      this.hold = 0
    } else {
      this.hold += dt
      if (this.hold > 2.5 && frontier <= this.record * 0.92) this.record = frontier
    }
    // z 平滑（用户缩放即时性优先，τ 小）
    this.z += (this.zTarget - this.z) * (1 - Math.exp(-dt / 0.18))
    const zc = clamp(this.z, 0, 1)
    // 层级滞回，防止在 L1/L2 间抖动。
    if (this.level === 'L1' && this.z < L.levelOut) this.level = 'L2'
    if (this.level === 'L2' && this.z > L.levelIn) this.level = 'L1'
    // 目标比例：L1 单楼构图与 L2 全景构图在对数空间连续过渡，z>1 允许拉近。
    const sL1 = framing(w, h, this.record)
    const maxH = Math.max(...sites.map((p) => p.height), 0.5)
    const span = Math.max(world.width, (sites[sites.length - 1]?.x ?? 0) - (sites[0]?.x ?? 0) + world.width)
    const sL2 = Math.max(
      L.minScale,
      Math.min((w * 0.72) / span, (L.districtShare * h * L.ground) / (maxH + L.headroom)),
    )
    const lo = Math.log(sL2), hi = Math.log(sL1)
    // z∈[0,1] 在两个构图目标间连续过渡；z>1 继续拉近，z<0 允许再拉远。
    const sGoal = Math.exp(lo + (hi - lo) * zc + (this.z - zc) * (Math.log(2) / 0.5))
    // 对数空间指数平滑：突破新高度快速拉远，回落不急拉近。
    const tau = sGoal < this.s ? L.smoothOut : L.smoothIn
    if (this.s <= 0) this.s = sGoal
    else this.s *= Math.exp((Math.log(sGoal) - Math.log(this.s)) * (1 - Math.exp(-dt / tau)))
    // 世界焦点：L1 对准当前楼，L2 对准建筑群中心，随 z 连续插值。
    const mid = ((sites[0]?.x ?? 0) + (sites[sites.length - 1]?.x ?? 0)) / 2
    const base = this.focusX ?? sites[selected]?.x ?? mid
    const t = zc * zc * (3 - 2 * zc)
    const goal = mid + (base - mid) * t
    if (!this.inited) {
      this.centerW = goal
      this.inited = true
    } else this.centerW += (goal - this.centerW) * (1 - Math.exp(-dt / L.transition))
    if (this.focusX !== null && Math.abs(goal - this.centerW) < 0.05) this.focusX = null
  }

  frame(b: Pose, w: number, h: number, worldX: number): View {
    const s = this.s
    const x = Math.round(w * L.center + (worldX - this.centerW) * s)
    const ground = Math.round(h * L.ground)
    const width = world.width * s
    const drag = clamp(world.springC * s, L.minDrag, Math.min(L.maxDrag, h * L.dragShare))
    const cab = world.cabW * s
    const ch = world.cabH * s
    const compression =
      b.phase === 'drag' || b.phase === 'rebound'
        ? b.charge
        : b.phase === 'up'
          ? b.releaseCharge * Math.max(0, 1 - b.flightAge / L.release) ** 2
          : b.landingAge < L.landing
            ? L.rebound * Math.sin((Math.PI * b.landingAge) / L.landing)
            : 0
    const bottom = ground - b.y * s + drag * compression
    return {
      w, h, x, ground, width, floor: s, drag, cab, ch, bottom,
      pit: world.pit * s,
      top: ground - Math.max(b.height, b.y) * s,
      worldX,
    }
  }
}
export type View = {
  w: number; h: number; x: number; ground: number; width: number
  floor: number; drag: number; cab: number; ch: number; bottom: number
  pit: number; top: number; worldX: number
}

// HUD 的 L2 建筑群导航槽位（DOM 层不受世界缩放影响）。
export const district = { centers: [0.365, 0.69], zoom: 0.7 }
