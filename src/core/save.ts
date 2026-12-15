// 实验存档：与正式项目严格隔离（bup-explore 前缀）。
// 双版本写入：先备份旧档，再写新档；读取时校验 profile/schema，损坏不静默清除。
import { initialMeta, type MetaState } from './relics'
import type { Game } from './game'

export const SAVE_PREFIX = 'bup-explore'
export const SAVE_SCHEMA = 2
export const RULE_VERSION = 1

export interface Settings {
  volume: number
  muted: boolean
  reducedMotion: boolean
  numberFormat: 'compact' | 'full'
  tutorial: boolean
}

export const defaultSettings: Settings = {
  volume: 0.38, muted: false, reducedMotion: false, numberFormat: 'compact', tutorial: true,
}

export interface SaveEnvelope {
  schemaVersion: number
  ruleVersion: number
  profileId: string
  savedAt: number
  runId: string
  meta: MetaState
  settings: Settings
  run: ReturnType<Game['serialize']> & { lab?: boolean }
}

const key = (suffix: string) => `${SAVE_PREFIX}:${suffix}`
const runKey = (profile: string, lab: boolean) => key(`run:${profile}:${lab ? 'lab' : 'normal'}`)

function readRaw(k: string): unknown | null {
  try {
    const raw = localStorage.getItem(k)
    return raw ? JSON.parse(raw) : null
  } catch (e) {
    console.warn('存档读取失败', k, e)
    return null
  }
}

export function loadMeta(): MetaState {
  const raw = readRaw(key('meta')) as MetaState | null
  if (!raw || typeof raw !== 'object') return initialMeta()
  return {
    ...initialMeta(), ...raw,
    unlockedRelics: Array.isArray(raw.unlockedRelics) ? raw.unlockedRelics : [],
    milestones: Array.isArray(raw.milestones) ? raw.milestones : [],
    stats: { ...initialMeta().stats, ...(raw.stats ?? {}) },
  }
}
export function saveMeta(meta: MetaState) {
  try { localStorage.setItem(key('meta'), JSON.stringify(meta)) } catch (e) { console.warn('meta 保存失败', e) }
}

export function loadSettings(): Settings {
  const raw = readRaw(key('settings')) as Partial<Settings> | null
  return { ...defaultSettings, ...(raw ?? {}) }
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(key('settings'), JSON.stringify(s)) } catch { /* 设置失败不崩溃 */ }
}

export function saveGame(game: Game, settings: Settings): { ok: boolean; error?: string } {
  const k = runKey(game.profile.id, game.lab)
  const previous = readRaw(k)
  if (previous) {
    try { localStorage.setItem(`${k}:previous`, JSON.stringify(previous)) } catch { /* 备份失败不阻塞 */ }
  }
  const envelope: SaveEnvelope = {
    schemaVersion: SAVE_SCHEMA, ruleVersion: RULE_VERSION, profileId: game.profile.id,
    savedAt: Date.now(), runId: game.runId, meta: game.meta, settings,
    run: game.serialize(),
  }
  try {
    localStorage.setItem(k, JSON.stringify(envelope))
    saveMeta(game.meta)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

export function loadGame(profile: string, lab = false): { envelope?: SaveEnvelope; error?: string; recovered?: boolean } {
  const k = runKey(profile, lab)
  let raw = readRaw(k) as SaveEnvelope | null
  let recovered = false
  if (!raw || raw.schemaVersion !== SAVE_SCHEMA || !raw.run) {
    const backup = readRaw(`${k}:previous`) as SaveEnvelope | null
    if (backup && backup.schemaVersion === SAVE_SCHEMA && backup.run) { raw = backup; recovered = true }
    else if (raw) return { error: '存档版本不兼容或已损坏，可尝试导入备份。' }
    else return {}
  }
  if (raw.profileId !== profile) return { error: '存档与当前实验配置不匹配，请从对应配置入口继续。' }
  return { envelope: raw, recovered }
}

export function hasSave(profile: string, lab = false) {
  return !!readRaw(runKey(profile, lab))
}

export function clearRun(profile: string, lab = false) {
  const k = runKey(profile, lab)
  const raw = readRaw(k)
  if (raw) { try { localStorage.setItem(`${k}:deleted-backup`, JSON.stringify(raw)) } catch { /* ignore */ } }
  localStorage.removeItem(k)
}

export function exportSave(profile: string, lab = false): string {
  const raw = localStorage.getItem(runKey(profile, lab))
  if (!raw) throw new Error('没有可导出的存档')
  return raw
}

export function importSave(text: string): SaveEnvelope {
  const data = JSON.parse(text) as SaveEnvelope
  if (!data || data.schemaVersion !== SAVE_SCHEMA || !data.run || typeof data.run !== 'object') throw new Error('不是有效的实验存档')
  if (typeof data.profileId !== 'string') throw new Error('存档缺少 profileId')
  return data
}

export function writeImported(data: SaveEnvelope) {
  localStorage.setItem(runKey(data.profileId, !!data.run?.lab), JSON.stringify(data))
  if (data.meta) saveMeta(data.meta)
}
