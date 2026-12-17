import { Game } from './core/game'
export function serialize(g: Game, lab: boolean) {
  return JSON.stringify({
    ...JSON.parse(g.checkpoint()),
    channel: lab ? 'lab' : 'main',
    revision: g.fineWork ? 3 : 2,
  })
}
export function decode(raw: string, lab: boolean, file = false) {
  const d = JSON.parse(raw)
  if ((file || d.channel !== undefined) && d.channel !== (lab ? 'lab' : 'main')) throw Error('存档来源不匹配')
  if (d.revision !== undefined && d.revision !== (d.schemaVersion === 2 ? 3 : 2)) throw Error('未知存档修订')
  if (
    !lab &&
    (d.crewUnlocked ||
      d.cooperation ||
      (d.curve && d.curve !== 'base') ||
      (d.breakthrough && d.breakthrough !== 'A') ||
      d.routes?.some((r: { queue: unknown } | null) => r && r.queue !== null) ||
      d.sites?.length === 1)
  )
    throw Error('正式环境不能导入实验档')
  const restored = Game.restore(raw, lab)
  if (!lab && restored.rhythm.active.length !== restored.talentClaims.filter((c) => c.result !== null).length)
    throw Error('天赋缺少交付记录')
  return restored
}
function isUpgrade(old: string, next: string) {
  if (!next.startsWith('{"schemaVersion":2,')) return false
  try {
    return JSON.parse(old)?.schemaVersion === 1
  } catch {
    return false
  }
}
export function writeSave(store: Storage, key: string, text: string | null, explicit = false) {
  const old = store.getItem(key)
  if (old !== null && old !== text) {
    if (text && isUpgrade(old, text) && store.getItem(key + '.beforeWork20') === null)
      store.setItem(key + '.beforeWork20', old)
    if (store.getItem(key + '.original') === null) store.setItem(key + '.original', old)
    store.setItem(key + (explicit ? '.beforeReplace' : '.backup'), old)
  }
  if (text === null) store.removeItem(key)
  else store.setItem(key, text)
}
export function download(text: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  link.download = 'BuildUpward-' + Date.now() + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
