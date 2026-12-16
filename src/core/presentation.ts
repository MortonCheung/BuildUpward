import { relics, type Relic } from './relics'
import type { Talent } from './effects'
const talentLabels = {
  momentum: ['动能累积', '有效二连时本楼额外成长一层'],
  relay: ['竣工接力', '此后交付让首栋在建楼手动力度加两层'],
  insurance: ['节奏保险', '失误保留一次连击'],
  finisher: ['压轴一击', '每三次命中追加施工'],
  device: ['回弹装置', '命中有 25% 追加施工'],
}

export function item<T extends Talent | Relic>(id: T) {
  const relic = Object.hasOwn(relics, id)
  const [name, description] = relic ? relics[id as Relic].split(' · ') : talentLabels[id as Talent]
  return Object.freeze({ id, name, description, asset: (relic ? 'relic.' : 'talent.') + id })
}
export function options<T extends Talent | Relic>(ids: readonly T[]) {
  return Object.freeze(ids.map((id) => item(id)))
}
