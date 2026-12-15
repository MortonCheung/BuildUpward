import { rules } from './config'

export function duration(height: number, speedLevel: number) {
  const base = Math.min(rules.maxSeconds, rules.baseSeconds + height * rules.secondsPerFloor)
  return Math.max(rules.minSeconds, base / (1 + rules.speedPerLevel * (speedLevel - 1)))
}

// 绝对时间采样。顶点两侧速度连续，触底时精确归零。
export function position(height: number, elapsed: number, seconds: number) {
  const t = Math.min(1, elapsed / seconds)
  return height * (1 - (2 * t - 1) ** 2)
}
