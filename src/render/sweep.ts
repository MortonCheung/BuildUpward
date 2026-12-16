// World-space samples referenced to launch time, including after restore/offscreen.
export function sweepPose(age: number, p: { target: number; upTime: number }) {
  const travel = Math.min(0.16, p.upTime * 0.55)
  const t = Math.min(1, age / travel)
  return { height: p.target * (1 - (1 - t) ** 2), opacity: Math.max(0, 1 - Math.max(0, age - travel) / 0.24) }
}
