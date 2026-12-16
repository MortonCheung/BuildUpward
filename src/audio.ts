import type { GameEvent } from './core/game'

export type Feel = 'A' | 'B'
export const mix = {
  voices: 10,
  volume: 0.38,
  A: { gain: 0.7, beat: 0.115, tail: 0.75 },
  B: { gain: 1, beat: 0.075, tail: 1 },
}
type Bus = 'sfx' | 'ambient' | 'music' | 'ui'
type Note = [startHz: number, endHz: number, ms: number, offsetMs?: number, type?: OscillatorType]
type CueSpec = { bus: Bus; priority: number; voices: number; minMs: number; gain: number; notes: Note[] }
function spec(
  bus: Bus,
  priority: number,
  voices: number,
  minMs: number,
  gain: number,
  ...notes: Note[]
): CueSpec {
  return { bus, priority, voices, minMs, gain, notes }
}

// Timing, mixing and priority are semantic. Replacing a note set with a sample never changes a transaction.
export const audioCatalog = {
  chargeStart: spec('sfx', 1, 1, 80, 0.06, [128, 91, 65, 0, 'triangle']),
  chargeLevel: spec('sfx', 1, 2, 40, 0.055, [192, 133, 66, 0, 'triangle']),
  fullCharge: spec('sfx', 3, 2, 200, 0.073, [659, 659, 130], [988, 988, 170, 48]),
  release: spec('sfx', 3, 2, 55, 0.129, [130, 540, 183, 0, 'triangle'], [143, 51, 113]),
  impact: spec('sfx', 3, 2, 60, 0.093, [169, 47, 190, 0, 'triangle'], [98, 52, 115]),
  qteAccepted: spec('sfx', 4, 1, 120, 0.076, [960, 1330, 64]),
  qteBurst: spec(
    'sfx',
    5,
    3,
    100,
    0.09,
    [357, 714, 96, 0, 'triangle'],
    [720, 810, 140, 23],
    [1080, 1080, 195, 61],
  ),
  miss: spec('sfx', 1, 1, 180, 0.042, [242, 155, 142, 0, 'triangle']),
  coin: spec('sfx', 2, 4, 75, 0.089, [796, 800, 105], [1194, 1194, 91, 19]),
  landing: spec('sfx', 2, 2, 100, 0.063, [587, 587, 155], [880, 880, 135, 34]),
  upgrade: spec('ui', 3, 3, 80, 0.08, [440, 440, 165], [659, 659, 157, 49], [880, 880, 208, 93]),
  heightBreak: spec('sfx', 2, 2, 160, 0.061, [416, 832, 153], [1046, 1046, 117, 95]),
  deliverySweep: spec('sfx', 3, 4, 52, 0.07, [988, 932, 116], [1480, 1480, 94, 24]),
  deliveryEnd: spec(
    'sfx',
    6,
    5,
    350,
    0.085,
    ...[330, 440, 554, 660, 880].map((f, i): Note => [f, f, 312, i * 63, 'triangle']),
  ),
  operation: spec('ambient', 0, 1, 800, 0.036, [622, 622, 95], [932, 932, 110, 75]),
  ui: spec('ui', 1, 1, 85, 0.045, [485, 360, 65, 0, 'triangle']),
}
type Key = keyof typeof audioCatalog
const graphite = {
  ...audioCatalog,
  coin: spec('sfx', 2, 4, 75, 0.07, [659, 659, 104, 0, 'triangle'], [1318, 1318, 120, 17]),
  release: spec('sfx', 3, 2, 55, 0.093, [88, 342, 162], [177, 40, 150, 0, 'triangle']),
}
const clamp = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(n, 1)) : 0)
type Voice = { source: AudioScheduledSourceNode; amp: GainNode; key: Key }
// Soft saturation bounds sample peaks even during compressor attack.
export function outputChain(ctx: BaseAudioContext, master: GainNode) {
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -9
  comp.knee.value = 5
  comp.ratio.value = 3
  comp.attack.value = 0.004
  comp.release.value = 0.12
  const guard = ctx.createWaveShaper()
  guard.curve = Float32Array.from({ length: 4097 }, (_, i) => 0.84 * Math.tanh((i / 2048 - 1) * 1.25))
  const input = ctx.createGain()
  input.gain.value = 3.8
  input.connect(comp).connect(guard).connect(master)
  return input
}
export class Sound {
  private context?: AudioContext
  private master?: GainNode
  private nodes = {} as Record<Bus, GainNode>
  private active = new Set<Voice>()
  private last = new Map<Key, number>()
  private lastCharge = 0
  private asleep = false
  private unlocked = false
  private disposed = false
  private notes = 0
  private music?: AudioBufferSourceNode
  private catalog: typeof audioCatalog
  private samples = new Map<Key, AudioBuffer>()
  readonly buses: Record<Bus, number> = { sfx: 1, ambient: 0.55, music: 0.6, ui: 0.9 }
  volume = mix.volume
  muted = false
  mode: Feel = 'B'

  constructor(skin = new URLSearchParams(globalThis.location?.search).get('skin')) {
    this.catalog = skin === 'graphite' ? graphite : audioCatalog
    // First construction can block for >100ms on macOS. Do it before input, never start a source here.
    this.prepare()
  }
  private prepare() {
    if (this.disposed || !globalThis.AudioContext) return
    let ctx: AudioContext | undefined
    try {
      ctx = new AudioContext()
      const master = ctx.createGain()
      master.gain.value = this.muted ? 0 : this.volume
      master.connect(ctx.destination)
      const sum = outputChain(ctx, master)
      for (const key of Object.keys(this.buses) as Bus[]) {
        const bus = ctx.createGain()
        bus.gain.value = this.buses[key]
        bus.connect(sum)
        this.nodes[key] = bus
      }
      this.master = master
      this.context = ctx
      if (ctx.state === 'running') void ctx.suspend().catch(() => {})
    } catch {
      void ctx?.close().catch(() => {})
    }
  }
  unlock = () => {
    if (this.disposed || this.asleep || this.muted) return
    if (!this.context) this.prepare()
    const ctx = this.context
    if (!ctx || ctx.state === 'closed') return
    this.unlocked = true
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  }
  set(value: number, mute = false) {
    this.volume = clamp(value)
    this.muted = mute
    if (!mute) this.unlock()
    if (this.master && this.context)
      this.master.gain.setTargetAtTime(mute ? 0 : this.volume, this.context.currentTime, 0.01)
  }
  setBus(key: Bus, value: number) {
    this.buses[key] = clamp(value)
    if (this.context && !this.disposed)
      this.nodes[key].gain.setTargetAtTime(this.buses[key], this.context.currentTime, 0.01)
  }
  hidden(hidden: boolean) {
    this.asleep = hidden
    const ctx = this.context
    if (!ctx || this.disposed) return
    if (hidden) {
      this.clearVoices()
      this.lastCharge = 0
      this.last.clear()
      void ctx.suspend().catch(() => {})
    } else if (this.unlocked && !this.muted) void ctx.resume().catch(() => {})
  }
  // Optional decoded assets. Missing clips fall back to the built-in note set.
  async load(key: Key, bytes: ArrayBuffer) {
    if (!this.context) return
    try {
      const sample = await this.context.decodeAudioData(bytes)
      if (!this.disposed) this.samples.set(key, sample)
    } catch {
      console.warn('音频解码失败，使用合成占位音', key)
    }
  }
  setMusic(clip?: AudioBuffer) {
    this.music?.stop()
    this.music?.disconnect()
    this.music = undefined
    if (!clip || !this.context || this.disposed) return
    const track = this.context.createBufferSource()
    track.buffer = clip
    track.loop = true
    track.connect(this.nodes.music)
    track.start()
    this.music = track
  }
  private release(v: Voice) {
    v.source.onended = null
    v.source.disconnect()
    v.amp.disconnect()
    this.active.delete(v)
  }
  private clearVoices() {
    for (const v of this.active) {
      v.source.stop()
      this.release(v)
    }
  }
  private play(key: Key, pitch = 1, level = 1) {
    const ctx = this.context
    if (
      !this.unlocked ||
      this.disposed ||
      this.muted ||
      this.asleep ||
      !this.volume ||
      ctx?.state !== 'running'
    )
      return
    const t = ctx.currentTime
    const cue = this.catalog[key],
      feel = mix[this.mode]
    const interval = key === 'coin' ? feel.beat : cue.minMs / 1000
    if (!this.buses[cue.bus] || t - (this.last.get(key) ?? -Infinity) < interval) return
    let used = 0
    for (const v of this.active) if (v.key === key) used++
    const clip = this.samples.get(key)
    const layers = clip || (this.mode === 'A' && cue.priority < 4) ? 1 : cue.notes.length
    for (let i = 0; i < layers && used < cue.voices; i++) {
      if (this.active.size >= mix.voices) {
        let victim: Voice | undefined
        for (const v of this.active)
          if (this.catalog[v.key].priority < (victim ? this.catalog[victim.key].priority : cue.priority))
            victim = v
        if (!victim) return
        victim.source.stop()
        this.release(victim)
      }
      const [from, to, duration, delay = 0, type = 'sine'] = cue.notes[i]
      let source: AudioScheduledSourceNode
      const start = t + delay * 0.001,
        end = start + (clip ? clip.duration / pitch : duration * 0.001 * feel.tail)
      if (clip) {
        const node = ctx.createBufferSource()
        node.buffer = clip
        node.playbackRate.value = pitch
        source = node
      } else {
        const osc = ctx.createOscillator()
        osc.type = type
        osc.frequency.setValueAtTime(from * pitch, start)
        osc.frequency.exponentialRampToValueAtTime(to * pitch, end)
        source = osc
      }
      const amp = ctx.createGain()

      amp.gain.setValueAtTime(0.0001, start)
      amp.gain.linearRampToValueAtTime(cue.gain * feel.gain * level, Math.min(start + 0.004, end))
      if (clip) amp.gain.setValueAtTime(cue.gain * feel.gain * level, Math.max(start, end - 0.008))
      amp.gain.exponentialRampToValueAtTime(0.0001, end)
      source.connect(amp).connect(this.nodes[cue.bus])
      const voice = { source, amp, key }
      this.active.add(voice)
      source.onended = () => this.release(voice)
      source.start(start)
      source.stop(end + 0.004)
      this.last.set(key, t)
      used++
    }
  }
  charge(value: number) {
    const step = Math.ceil(clamp(value) * 6)
    if (value === 1 && this.lastCharge < 1) this.play('fullCharge')
    else if (value > 0 && !this.lastCharge) this.play('chargeStart')
    else if (step > Math.ceil(this.lastCharge * 6)) this.play('chargeLevel', 1 + 0.13 * step)
    this.lastCharge = value
  }
  ui() {
    this.play('ui')
  }
  cue(e: GameEvent, distance = 1) {
    const level = distance * (e.launchSource === 'auto' ? 0.58 : 1)
    switch (e.kind) {
      case 'launch':
        if (e.launchSource !== 'qte') this.play('release', 1, level)
        break
      case 'land': {
        const weight = clamp((e.impact ?? 28) / 32)
        this.play('impact', 1.18 - 0.26 * weight, level * (0.6 + 0.4 * weight))
        break
      }
      case 'accepted':
        this.play('qteAccepted')
        break
      case 'miss':
        this.play('miss')
        break
      case 'combo':
        this.play('qteBurst', 1 + Math.min(e.amount, 8) * 0.044)
        break
      case 'apex':
        if (e.amount > 0) this.play('heightBreak', 1, level)
        break
      case 'upgrade':
        this.play('upgrade')
        break
      case 'delivery':
        this.play('deliveryEnd', 1, level)
        break
      case 'coin':
        if (e.amount <= 0) return
        if (e.source === 'operation') this.play('operation', 1, level)
        else if (e.source === 'sweep') this.play('deliverySweep', 1 + (++this.notes % 8) * 0.064, level)
        else if (e.source === 'landing' || e.source === 'recovery') this.play('landing', 1, level)
        else if (
          e.source === 'passUp' ||
          e.source === 'passDown' ||
          e.source === 'floor' ||
          e.source === 'descent'
        )
          this.play(
            'coin',
            [1, 1.125, 1.25, 1.5, 1.67][++this.notes % 5],
            level * (e.source === 'passUp' || e.source === 'passDown' ? 0.55 : 1),
          )
      // Combo and final delivery already carry their own musical resolution.
    }
  }
  destroy() {
    if (this.disposed) return
    this.disposed = true
    this.setMusic()
    this.clearVoices()
    this.samples.clear()
    for (const b of Object.values(this.nodes)) b.disconnect()
    this.master?.disconnect()
    void this.context?.close().catch(() => {})
  }
}
