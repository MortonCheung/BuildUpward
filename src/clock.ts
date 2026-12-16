// DOM timestamps may be relative to timeOrigin or absolute Unix milliseconds.
// Late input never rewinds committed transactions or extends a closed window.
export function eventTime(stamp: number, now: number, origin: number) {
  const ms = stamp > 1e12 ? stamp - origin : stamp
  return Number.isFinite(ms) && ms > 0 ? Math.min(now, ms) : now
}
export class GameClock {
  private last = performance.now()
  private paused = false
  constructor(private advance: (dt: number) => void) {}
  sync = (stamp?: number) => {
    const now = performance.now()
    const at = stamp === undefined ? now : eventTime(stamp, now, performance.timeOrigin)
    const dt = Math.max(0, at - this.last) / 1000
    if (!this.paused && dt > 0) {
      this.last = at
      this.advance(dt)
    }
    return this.paused ? 0 : dt
  }
  hide(hidden: boolean) {
    if (hidden) this.sync()
    this.paused = hidden
    this.last = performance.now()
  }
}
