import { Game } from './core/game'
export function serialize(g: Game, lab: boolean) {
  return JSON.stringify({ ...JSON.parse(g.checkpoint()), channel: lab ? 'lab' : 'main', revision: 2 })
}
export function decode(raw: string, lab: boolean, file = false) {
  const d = JSON.parse(raw)
  if ((file || d.channel !== undefined) && d.channel !== (lab ? 'lab' : 'main')) throw Error('存档来源不匹配')
  if (d.revision !== undefined && d.revision !== 2) throw Error('未知存档修订')
  if (
    !lab &&
    (d.draft ||
      d.rhythm?.active?.length ||
      d.crewUnlocked ||
      d.cooperation ||
      (d.curve && d.curve !== 'base') ||
      (d.breakthrough && d.breakthrough !== 'A') ||
      d.routes?.some(Boolean) ||
      d.sites?.length === 1)
  )
    throw Error('正式环境不能导入实验档')
  return Game.restore(raw, lab)
}
export function writeSave(store: Storage, key: string, text: string | null, explicit = false) {
  const old = store.getItem(key)
  if (old !== null && old !== text) {
    if (!store.getItem(key + '.original')) store.setItem(key + '.original', old)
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
