// Experimental cumulative thresholds, independent of construction RNG.
export const pool = [
  { end: 75, coins: 12 },
  { end: 98, coins: 36 },
  { end: 100, coins: 160 },
]
export class Surprise {
  pending = 0
  sequence = 0
  award: null | { id: string; index: number; state: 'committed' | 'claimed' } = null
  constructor(public seed: number) {}
  earn(before: number, after: number) {
    this.pending += Math.max(0, Math.floor(after * 4) - Math.floor(before * 4))
  }
  commit(run: number) {
    if (!this.pending || this.award) return false
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    this.pending--
    this.award = {
      id: run + '-' + ++this.sequence,
      index: pool.findIndex((p) => (this.seed / 2 ** 32) * 100 < p.end),
      state: 'committed',
    }
    return true
  }
  restore(data: Surprise, run: number) {
    const a = data.award
    if (
      ![data.seed, data.pending, data.sequence].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      data.seed > 4294967295 ||
      (a &&
        (!Number.isInteger(a.index) ||
          !pool[a.index] ||
          a.id !== run + '-' + data.sequence ||
          !['committed', 'claimed'].includes(a.state)))
    )
      throw Error('惊喜记录无效')
    this.pending = data.pending
    this.sequence = data.sequence
    this.seed = data.seed
    this.award = a
  }
}
