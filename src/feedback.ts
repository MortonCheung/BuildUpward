import type { GameEvent } from './core/game'
// Bound presentation work after settlement. Even a stalled frame can cross many floors.
export class Feedback {
  readonly events: (GameEvent & { hits?: number })[] = []
  private floorSums = new Map<number, GameEvent & { hits?: number }>()
  push(e: GameEvent) {
    if (e.kind === 'work' && this.events.length >= 24) return
    if (e.source === 'surprise') return // The prize view owns this global feedback.
    if (
      e.source === 'passUp' ||
      e.source === 'passDown' ||
      e.source === 'floor' ||
      e.source === 'descent' ||
      e.source === 'sweep'
    ) {
      e = { ...e }
      const last = this.floorSums.get(
        e.index * 10 +
          ['floor', 'descent', 'sweep', 'passUp', 'passDown'].indexOf(e.source!) +
          (e.kind === 'cross' ? 5 : 0),
      )
      if (last && (last.floor === e.floor || this.events.length >= 36)) {
        last.hits = (last.hits ?? 1) + 1
        last.floor = e.floor
        last.amount += e.amount
        return
      }
      this.floorSums.set(
        e.index * 10 +
          ['floor', 'descent', 'sweep', 'passUp', 'passDown'].indexOf(e.source!) +
          (e.kind === 'cross' ? 5 : 0),
        e,
      )
    }
    if (this.events.length < 64) this.events.push(e)
  }
  clear() {
    this.events.length = 0
    this.floorSums.clear()
  }
}
