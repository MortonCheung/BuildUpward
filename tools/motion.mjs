// node tools/motion.mjs > reports/motion.csv   (Node 22.18+)
// 取样包含制动、最高点、触及下行速度上限与着地边界。v 带符号，impact 为触底前的速率。
import { createProfile, sample } from '../src/core/motion.ts'

console.log('height,level,time,phase,y,v,a,v0,peakSpeed,upTime,downTime,impact')
for (const height of [1, 6, 9, 18, 36, 48, 1000, 1000000]) {
  for (const level of [1, 5, 10]) {
    const p = createProfile(height, level)
    const times = new Set([0, p.cruiseTime, p.upTime, p.duration])
    if (p.impactSpeed >= p.fallCap) times.add(p.upTime + p.fallCap / p.gravity)
    for (let i = 1; i < 16; i++) times.add((p.duration * i) / 16)
    for (const t of [...times].sort((a, b) => a - b)) {
      const { y, v, a, phase } = sample(p, t)
      const row = [
        height,
        level,
        t,
        phase,
        y,
        v,
        a,
        p.v0,
        Math.max(p.v0, p.impactSpeed),
        p.upTime,
        p.downTime,
        p.impactSpeed,
      ]
      console.log(row.map((x) => (typeof x === 'number' ? Number(x.toFixed(7)) : x)).join(','))
    }
  }
}
