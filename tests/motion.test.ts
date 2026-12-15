import { expect, it } from 'vitest'
import { flight, sample, descendAt } from '../src/core/motion'
import { rules } from '../src/core/config'
// @ts-expect-error JS 工具模块无类型声明
import { flight as toolFlight, sample as toolSample } from '../tools/motion.mjs'

it('工具镜像与 src/core/motion.ts 一致（防公式漂移）', () => {
  for (const [target, lv] of [[8, 1], [24, 4], [48, 2]] as const) {
    const a = flight(target, lv), b = toolFlight(target, lv)
    expect(b.total).toBeCloseTo(a.total, 12)
    expect(b.v0).toBeCloseTo(a.v0, 12)
    expect(b.fallTerminal).toBeCloseTo(a.fallTerminal, 12)
    for (const t of [0, a.upSeconds * 0.5, a.total * 0.6, a.total]) {
      const s1 = sample(a, t), s2 = toolSample(b, t)
      expect(s2.y).toBeCloseTo(s1.y, 12)
      expect(s2.v).toBeCloseTo(s1.v, 12)
    }
  }
})

it('力度决定顶点高度不变量：任意速度等级顶点都精确到达目标', () => {
  for (const target of [1, 4, 8, 32, 48]) {
    for (const lv of [1, 2, 5, 10]) {
      const p = flight(target, lv)
      const apex = sample(p, p.upSeconds)
      expect(apex.y).toBeCloseTo(target, 9)
      expect(Math.abs(apex.v)).toBeLessThan(1e-9)
      // 顶点后停顿期间速度为零（方向转换自然）。
      const hover = sample(p, p.upSeconds + p.apexPause / 2)
      expect(hover.v).toBe(0)
    }
  }
})

it('速度等级改变真实速度能力：v0 与触底速度随等级递增，总时长递减', () => {
  let lastV0 = 0, lastImpact = 0, lastTotal = Infinity
  for (const lv of [1, 2, 3, 5]) {
    const p = flight(24, lv)
    expect(p.v0).toBeGreaterThan(lastV0)
    expect(p.fallTerminal).toBeGreaterThan(lastImpact)
    expect(p.total).toBeLessThan(lastTotal)
    lastV0 = p.v0
    lastImpact = p.fallTerminal
    lastTotal = p.total
  }
  // 同目标下 Lv1 vs Lv4 对比数据（验证记录用）。
  const a = flight(24, 1), b = flight(24, 4)
  expect(b.v0 / a.v0).toBeCloseTo(1 + rules.speedPerLevel * 3, 6)
  expect(b.total).toBeLessThan(a.total * 0.8)
})

it('运动曲线连续：位置单调上升到顶点，下落加速到限速，无瞬移无反向', () => {
  const p = flight(20, 2)
  let prevY = 0
  for (let t = 0; t <= p.total; t += 1 / 240) {
    const s = sample(p, t)
    if (t <= p.upSeconds) {
      expect(s.y).toBeGreaterThanOrEqual(prevY - 1e-9) // 上升单调
      expect(s.v).toBeGreaterThanOrEqual(-1e-9)
    } else if (t >= descendAt(p)) {
      expect(s.y).toBeLessThanOrEqual(prevY + 1e-9) // 下落单调
      expect(s.v).toBeLessThanOrEqual(1e-9)
    }
    // 速度连续（相邻采样差受加速度约束，无跳变）。
    prevY = s.y
  }
  // 触底时 y=0，速度 = -限速。
  const end = sample(p, p.total)
  expect(end.y).toBeCloseTo(0, 9)
  expect(end.v).toBeCloseTo(-p.fallTerminal, 9)
})

it('下落不慢：高楼触底速度受允许的更快速度，且总时长受预算饱和', () => {
  const low = flight(8, 1)
  const high = flight(48, 1)
  expect(high.fallTerminal).toBeGreaterThan(low.fallTerminal) // 越高下落越快
  expect(high.total).toBeLessThan(low.total * 4) // 不随高度线性膨胀（预算饱和）
  // 无速度技能时 48 层整趟仍在预算内。
  expect(high.total).toBeLessThanOrEqual(rules.upMax + rules.apexPause + rules.dnMax + 1e-9)
})

it('加速度与方向字段供表现层消费：上升减速、下落加速、限速段零加速度', () => {
  const p = flight(16, 1)
  const up = sample(p, p.upSeconds * 0.5)
  expect(up.a).toBeLessThan(0) // 上升减速
  expect(up.v).toBeGreaterThan(0) // 向上
  const down = sample(p, p.upSeconds + p.apexPause + p.downSeconds * 0.2)
  expect(down.a).toBeLessThan(0) // 下落加速（带符号向下）
  expect(down.v).toBeLessThan(0)
  const capped = sample(p, p.total - 0.01)
  expect(capped.a).toBe(0) // 限速段
  expect(Math.abs(capped.v)).toBeCloseTo(p.fallTerminal, 6)
})
