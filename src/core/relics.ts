export const relics = {
  helmet: '旧安全帽 · 弹力 +1 层',
  watch: '校准怀表 · 速度 +1 级',
  plan: '折痕图纸 · 自然成长 +1',
}
export type Relic = keyof typeof relics
export function validSet(v: Relic[], limit: number) {
  return (
    Array.isArray(v) &&
    v.length <= limit &&
    new Set(v).size === v.length &&
    v.every((k) => typeof k === 'string' && Object.hasOwn(relics, k))
  )
}

export const relicSource: Partial<Record<number, Relic>> = { 0: 'helmet', 1: 'watch', 2: 'plan' }
