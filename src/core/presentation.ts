import { relics, type Relic } from './relics'
import type { Talent } from './effects'
const talentLabels = {
  tandem: ['协同校准', '施工队每趟自动成长额外 +0.25 层'],
  express: ['快进快出', '自动运营停站等待缩短 0.6 秒 · 与归仓互斥'],
  depot: ['归仓', '自动运营返回底座时额外 +2 金 · 与快进快出互斥'],
  momentum: ['动能累积', '在建楼弹至二层及以上，每逢偶数连击手动力度 +1 层'],
  relay: ['竣工接力', '此后交付让首栋在建楼手动力度加两层'],
  insurance: ['节奏保险', '失误保留一次连击'],
  finisher: ['压轴一击', '每三次命中，在建楼追加一次施工（每趟合计上限四次）'],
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
