import { siteGeometry } from './config'
// Experimental cumulative thresholds, independent of construction RNG.
export const pool = [
  { end: 75, coins: 12, label: '普通' },
  { end: 98, coins: 36, label: '稀有' },
  { end: 100, coins: 160, label: '特大' },
]
export class Surprise {
  history: { site: number; coins: number; index: number }[] = []
  record() {
    const a = this.award
    if (!a || a.state !== 'committed') return
    this.history.unshift({ site: a.site, coins: a.coins, index: a.index })
    if (this.history.length > 28) this.history.pop()
  }
  origins: number[] = []
  pending = 0
  sequence = 0
  award: null | { id: string; index: number; site: number; coins: number; state: 'committed' | 'claimed' } =
    null
  constructor(public seed: number) {}
  earn(before: number, after: number, site = -1) {
    const count = Math.max(0, Math.floor(after * 4) - Math.floor(before * 4))
    for (let i = 0; i < count; i++) this.origins.push(site)
    this.pending += count
  }
  commit(run: number) {
    if (!this.pending || this.award) return false
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    this.pending--
    const index = pool.findIndex((p) => (this.seed / 2 ** 32) * 100 < p.end)
    this.award = {
      index,
      site: this.origins.shift() ?? -1,
      coins: pool[index].coins,
      id: run + '-' + ++this.sequence,

      state: 'committed',
    }
    return true
  }
  restore(data: Surprise, run: number, sites: number = siteGeometry.length) {
    const a = data.award
    const valid = (n: number) => Number.isInteger(n) && n >= -1 && n < sites
    if (
      data.pending > 10000 ||
      data.sequence > Number.MAX_SAFE_INTEGER - 10000 ||
      (data.origins !== undefined &&
        (!Array.isArray(data.origins) ||
          data.origins.length !== data.pending ||
          !data.origins.every(valid))) ||
      (a !== null &&
        (!a ||
          !data.sequence ||
          (a.site !== undefined && !valid(a.site)) ||
          (a.coins !== undefined && (!Number.isSafeInteger(a.coins) || a.coins <= 0 || a.coins > 1000000))))
    )
      throw Error('惊喜快照无效')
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
    const history = data.history === undefined ? [] : data.history
    if (
      !Array.isArray(history) ||
      history.length > Math.min(28, data.sequence) ||
      history.some(
        (h) =>
          !h ||
          !valid(h.site) ||
          !Number.isInteger(h.index) ||
          !pool[h.index] ||
          !Number.isSafeInteger(h.coins) ||
          h.coins <= 0 ||
          h.coins > 1000000,
      )
    )
      throw Error('非法惊喜历史')
    this.history = history.map(({ site, coins, index }) => ({ site, coins, index }))
    this.pending = data.pending
    this.sequence = data.sequence
    this.seed = data.seed
    this.origins = data.origins?.slice() ?? Array(data.pending).fill(-1)
    this.award = a ? { ...a, site: a.site ?? -1, coins: a.coins ?? pool[a.index].coins } : null
  }
}
