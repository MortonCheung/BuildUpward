import { rules, type RuleSet } from './config'

// V0.0.3 游戏化运动模型。力度决定顶点高度，速度技能决定真实速度能力，
// 上升恒减速、下落重力加速加限速。所有曲线闭式采样，与帧率无关。
//
// 上升：v0 出发恒减速到顶点恰好 0，顶点高度精确等于 target。
//   v0 = 2*target/T_up，a = v0²/(2*target)
// 下落：两段式（加速段 + 限速段），phi 为加速段距离占比。
//   vTerm = target*(1+phi)/T_dn，g = vTerm²/(2*phi*target)
//   触底速度恒等于 vTerm，高度越高或速度等级越高，触底越快越狠。
export interface FlightProfile {
  target: number // 顶点高度（层）
  upSeconds: number // 上升时长
  apexPause: number // 顶点停顿（让方向转换自然）
  downSeconds: number // 下落时长
  total: number // 整趟飞行时长
  v0: number // 初始释放速度（层/秒）
  upDecel: number // 上升减速度（正值）
  fallGravity: number // 下落加速度（正值）
  fallTerminal: number // 下落限速（=触底速度）
  terminalDistance: number // 加速段距离（层）
  terminalTime: number // 加速段时长（秒）
  speedF: number // 速度技能倍率
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

export function flight(target: number, speedLevel: number, cfg: RuleSet = rules as unknown as RuleSet, timeScale = 1): FlightProfile {
  const H = Math.max(1, target)
  const speedF = 1 + cfg.speedPerLevel * (speedLevel - 1)
  // 时间预算随高度缓增后饱和：极高楼不会慢落，短跳保持轻快。
  const upSeconds = clamp(cfg.upBase + cfg.upPerFloor * H, cfg.upMin, cfg.upMax) / speedF * timeScale
  const downSeconds = clamp(cfg.dnBase + cfg.dnPerFloor * H, cfg.dnMin, cfg.dnMax) / speedF * timeScale
  const v0 = (2 * H) / upSeconds
  const upDecel = (v0 * v0) / (2 * H)
  const phi = cfg.fallAccelShare
  const fallTerminal = (H * (1 + phi)) / downSeconds
  const fallGravity = (fallTerminal * fallTerminal) / (2 * phi * H)
  const terminalDistance = phi * H
  const terminalTime = fallTerminal / fallGravity
  return {
    target: H,
    upSeconds,
    apexPause: cfg.apexPause,
    downSeconds,
    total: upSeconds + cfg.apexPause + downSeconds,
    v0,
    upDecel,
    fallGravity,
    fallTerminal,
    terminalDistance,
    terminalTime,
    speedF,
  }
}

export type MotionSample = {
  y: number // 世界高度（层）
  v: number // 带符号速度（层/秒，上正下负）
  a: number // 带符号加速度（层/秒²）
  phase: 'up' | 'hover' | 'down'
}

// 闭式采样：任意 elapsed 给出位置/速度/加速度，跨帧结果一致。
export function sample(p: FlightProfile, elapsed: number): MotionSample {
  const t = clamp(elapsed, 0, p.total)
  if (t <= p.upSeconds) {
    return { y: p.v0 * t - (p.upDecel * t * t) / 2, v: p.v0 - p.upDecel * t, a: -p.upDecel, phase: 'up' }
  }
  const down = t - p.upSeconds
  if (down <= p.apexPause) {
    return { y: p.target, v: 0, a: 0, phase: 'hover' }
  }
  const e = down - p.apexPause
  if (e <= p.terminalTime) {
    const d = (p.fallGravity * e * e) / 2
    return { y: p.target - d, v: -p.fallGravity * e, a: -p.fallGravity, phase: 'down' }
  }
  const d = p.terminalDistance + p.fallTerminal * (e - p.terminalTime)
  return { y: p.target - d, v: -p.fallTerminal, a: 0, phase: 'down' }
}

// 顶点相位起始时刻（含停顿），供表现层切换上升/下落特效。
export const apexAt = (p: FlightProfile) => p.upSeconds
export const descendAt = (p: FlightProfile) => p.upSeconds + p.apexPause

// 速度数据接口。镜头、特效、音效、QTE 一律读它，表现层不独立猜测速度。
export interface MotionState {
  height: number // 当前世界高度（层）
  speed: number // 当前实际速度（层/秒，带符号）
  accel: number // 当前加速度（层/秒²，带符号）
  direction: -1 | 0 | 1 // 运动方向：上/静/下
  timeToApex: number // 预计到达顶点时间（秒）
  timeToLand: number // 预计触底时间（秒）
  impactSpeed: number // 触底前速度（层/秒）
  charge: number // 当前蓄力程度 0~1
}

export const idleMotion: MotionState = {
  height: 0, speed: 0, accel: 0, direction: 0,
  timeToApex: 0, timeToLand: 0, impactSpeed: 0, charge: 0,
}
