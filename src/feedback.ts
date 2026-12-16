import type { GameEvent } from './core/game'
// Bound presentation work after settlement. Even a stalled frame can cross many floors.
export class Feedback {
  readonly events: (GameEvent & { hits?: number })[] = []
  private floorSums = new Map<number, GameEvent & { hits?: number }>()
  push(e: GameEvent) {
    if (e.source === 'floor' || e.source === 'sweep') {
      e = { ...e }
      const last = this.floorSums.get(e.index * 2 + Number(e.source === 'sweep'))
      if (last && (last.floor === e.floor || this.events.length >= 36)) {
        last.hits = (last.hits ?? 1) + 1
        last.floor = e.floor
        last.amount += e.amount
        return
      }
      this.floorSums.set(e.index * 2 + Number(e.source === 'sweep'), e)
    }
    if (this.events.length < 64) this.events.push(e)
  }
  clear() {
    this.events.length = 0
    this.floorSums.clear()
  }
}
