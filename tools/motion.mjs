// 运动模型验证数据导出。usage: node tools/motion.mjs [target] [speedLevel]
// 输出同目标高度下不同速度等级的对比表与逐帧采样（CSV），供 8.5 验收。
// 注意：本文件的 flight/sample 是 src/core/motion.ts 的镜像（独立运行不依赖 TS 转译）。
// 一致性由 tests/motion.test.ts 的"工具镜像"用例守护，防止公式漂移。
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// 直接用 esbuild-free 方式：vitest 可转译 TS，这里用 node 的 TS 剥离（node>=22.6 --experimental-strip-types 不可移植）。
// 简化：内联复刻 motion.ts 的闭式模型（与 src 保持一致的公式），只做数据导出。
const rules = {
  upBase: 0.72, upPerFloor: 0.035, upMin: 0.62, upMax: 1.85,
  dnBase: 0.55, dnPerFloor: 0.035, dnMin: 0.48, dnMax: 1.35,
  apexPause: 0.05, fallAccelShare: 0.6, speedPerLevel: 0.18,
}
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
export function flight(target, speedLevel) {
  const H = Math.max(1, target)
  const speedF = 1 + rules.speedPerLevel * (speedLevel - 1)
  const upSeconds = clamp(rules.upBase + rules.upPerFloor * H, rules.upMin, rules.upMax) / speedF
  const downSeconds = clamp(rules.dnBase + rules.dnPerFloor * H, rules.dnMin, rules.dnMax) / speedF
  const v0 = (2 * H) / upSeconds
  const upDecel = (v0 * v0) / (2 * H)
  const phi = rules.fallAccelShare
  const fallTerminal = (H * (1 + phi)) / downSeconds
  const fallGravity = (fallTerminal * fallTerminal) / (2 * phi * H)
  const terminalDistance = phi * H
  const terminalTime = fallTerminal / fallGravity
  return { H, speedF, upSeconds, downSeconds, total: upSeconds + rules.apexPause + downSeconds, v0, upDecel, fallGravity, fallTerminal, terminalDistance, terminalTime }
}
export function sample(p, elapsed) {
  const t = clamp(elapsed, 0, p.total)
  if (t <= p.upSeconds) return { y: p.v0 * t - (p.upDecel * t * t) / 2, v: p.v0 - p.upDecel * t, a: -p.upDecel, phase: 'up' }
  const down = t - p.upSeconds
  if (down <= rules.apexPause) return { y: p.H, v: 0, a: 0, phase: 'hover' }
  const e = down - rules.apexPause
  if (e <= p.terminalTime) return { y: p.H - (p.fallGravity * e * e) / 2, v: -p.fallGravity * e, a: -p.fallGravity, phase: 'down' }
  return { y: p.H - (p.terminalDistance + p.fallTerminal * (e - p.terminalTime)), v: -p.fallTerminal, a: 0, phase: 'down' }
}

// CLI 入口（被测试导入时跳过）。
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
function main() {

const target = Number(process.argv[2] ?? 24)
const levels = process.argv[3] ? [Number(process.argv[3])] : [1, 2, 3, 5, 8]
console.log(`\n=== 运动模型对比 · 目标高度 ${target} 层 ===\n`)
const rows = []
for (const lv of levels) {
  const p = flight(target, lv)
  let apexTime = 0, maxUp = 0, maxDown = 0
  for (let t = 0; t <= p.total; t += 1 / 480) {
    const s = sample(p, t)
    if (s.phase === 'hover' && !apexTime) apexTime = t
    if (s.v > maxUp) maxUp = s.v
    if (-s.v > maxDown) maxDown = -s.v
  }
  const row = {
    Lv: lv, speedF: +p.speedF.toFixed(3),
    'v0(层/s)': +p.v0.toFixed(2),
    'maxUp(层/s)': +maxUp.toFixed(2),
    'maxDown(层/s)': +maxDown.toFixed(2),
    't_apex(s)': +apexTime.toFixed(3),
    't_total(s)': +p.total.toFixed(3),
    'v_impact(层/s)': +p.fallTerminal.toFixed(2),
  }
  rows.push(row)
}
console.table(rows)

// 逐帧 CSV：y(t)、v(t) 曲线（每 1/60 s）。
const p = flight(target, levels[0])
let csv = 't,y,v,a,phase\n'
for (let t = 0; t <= p.total; t += 1 / 60) {
  const s = sample(p, t)
  csv += `${t.toFixed(4)},${s.y.toFixed(4)},${s.v.toFixed(4)},${s.a.toFixed(4)},${s.phase}\n`
}
writeFileSync('reports/motion-curve.csv', csv)
console.log('\n曲线数据 → reports/motion-curve.csv')
console.log('验收断言：apex===target 恒等；v0/触底速度随 Lv 严格递增；t_total 随 Lv 严格递减；顶点 |v|<1e-9；y 相位单调。')
}
