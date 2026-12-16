// 实验能力曲线。距离为层，时间为秒；镜头缩放、反馈时长和输入窗口不参与求解。
export const motionTuning = {
  referenceHeight: 760,
  pixelsPerUnit: 32,
  launchBase: 11,
  launchGain: 4,
  brakeBase: 32,
  brakeGain: 1.1,
  gravityBase: 45,
  gravityGain: 0.45,
  terminalBase: 16,
  terminalGain: 3,
  levelLimit: 0.65,
  levelRate: 0.25,
  brakeBonus: 0.2,
  terminalBonus: 0.35,
}

export type MotionProfile = Readonly<{
  target: number
  v0: number
  brake: number
  gravity: number
  fallCap: number
  cruiseTime: number
  upTime: number
  downTime: number
  duration: number
  impactSpeed: number
}>

export type MotionState = {
  y: number
  v: number
  a: number
  phase: 'up' | 'down' | 'land'
  direction: -1 | 0 | 1
}

/** 每趟发射时求解一次。以标准构图下的屏幕行程求解，再反投影到楼层。 */
export function createProfile(target: number, speedLevel: number, tune = motionTuning): MotionProfile {
  if (!(target > 0) || !Number.isFinite(target) || !Number.isFinite(speedLevel))
    throw new RangeError('弹射需要有限的正高度和有效速度等级')
  const referenceScale = Math.min(78, (tune.referenceHeight * 0.733) / (target + 1.12))
  const h = (target * referenceScale) / tune.pixelsPerUnit
  const scale = target / h
  const bonus = -tune.levelLimit * Math.expm1(-tune.levelRate * Math.max(0, speedLevel - 1))
  const upCap = (tune.launchBase + tune.launchGain * Math.sqrt(h)) * (1 + bonus)
  const brake = (tune.brakeBase + tune.brakeGain * h) * (1 + tune.brakeBonus * bonus)
  const gravity = tune.gravityBase + tune.gravityGain * h
  const fallCap = (tune.terminalBase + tune.terminalGain * Math.sqrt(h)) * (1 + tune.terminalBonus * bonus)

  // 短跳必须留够制动距离，不能为了提速越过目标。
  const stoppingSpeed = Math.sqrt(2 * brake * h)
  const v0 = Math.min(upCap, stoppingSpeed)
  const cruiseTime = v0 === stoppingSpeed ? 0 : (h - (v0 * v0) / (2 * brake)) / v0
  const upTime = cruiseTime + v0 / brake
  const impactSpeed = Math.min(fallCap, Math.sqrt(2 * gravity * h))
  const downTime = h / impactSpeed + impactSpeed / (2 * gravity)
  return {
    target,
    v0: v0 * scale,
    brake: brake * scale,
    gravity: gravity * scale,
    fallCap: fallCap * scale,
    cruiseTime,
    upTime,
    downTime,
    duration: upTime + downTime,
    impactSpeed: impactSpeed * scale,
  }
}

/** 相对发射时刻采样。触底后速度归零，接触前瞬时速率保存在 profile.impactSpeed。 */
export function sample(p: MotionProfile, elapsed: number): MotionState {
  const t = elapsed > 0 ? elapsed : 0
  if (t >= p.duration) return { y: 0, v: 0, a: 0, phase: 'land', direction: 0 }
  if (t < p.upTime) {
    const braking = t >= p.cruiseTime
    const dt = Math.max(0, t - p.cruiseTime)
    return {
      y: Math.min(p.target, p.v0 * t - 0.5 * p.brake * dt * dt),
      v: dt > 0 ? p.brake * (p.upTime - t) : p.v0,
      a: braking ? -p.brake : 0,
      phase: 'up',
      direction: 1,
    }
  }

  const fall = t - p.upTime
  const capped = p.gravity * fall >= p.fallCap
  return {
    y: capped ? p.fallCap * (p.duration - t) : Math.max(0, p.target - 0.5 * p.gravity * fall * fall),
    v: fall === 0 ? 0 : -Math.min(p.fallCap, p.gravity * fall),
    a: capped ? 0 : -p.gravity,
    phase: 'down',
    direction: fall === 0 ? 0 : -1,
  }
}

/** 给跨帧施工、通电与粒子补偿使用。调用方仅传入本趟可抵达的高度。 */
export function crossingTime(p: MotionProfile, floor: number, leg: 'up' | 'down') {
  if (!(floor >= 0 && floor <= p.target)) throw new RangeError('高度不在本趟行程内')
  if (floor === 0) return leg === 'up' ? 0 : p.duration
  if (floor === p.target) return p.upTime
  if (leg === 'up') {
    if (floor <= p.cruiseTime * p.v0) return floor / p.v0
    return p.upTime - Math.sqrt((2 * (p.target - floor)) / p.brake)
  }
  const drop = p.target - floor
  return 2 * p.gravity * drop <= p.fallCap * p.fallCap
    ? p.upTime + Math.sqrt((2 * drop) / p.gravity)
    : p.duration - floor / p.fallCap
}

// Integral of a trapezoidal velocity profile, normalized by its area.
export function servicePosition(from: number, to: number, t: number) {
  if (t <= 0) return from
  if (t >= 1) return to
  const r = 0.24
  const u = t < r ? (t * t) / (2 * r) : t > 1 - r ? 1 - r - (1 - t) ** 2 / (2 * r) : t - r / 2
  return from + (to - from) * (u / (1 - r))
}
