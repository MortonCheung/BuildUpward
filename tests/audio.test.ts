import { afterEach, expect, it, vi } from 'vitest'
import { Sound, mix } from '../src/audio'

class GraphNode {
  connect<T>(to: T) {
    return to
  }
  disconnect = vi.fn()
}
class Tone extends GraphNode {
  frequency = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }
  start = vi.fn()
  stop = vi.fn()
  onended: (() => void) | null = null
}
class Context {
  static latest: Context
  constructor() {
    Context.latest = this
  }
  state = 'suspended'
  currentTime = 0
  destination = {}
  tones: Tone[] = []
  createWaveShaper() {
    return new GraphNode()
  }
  createDynamicsCompressor() {
    return Object.assign(new GraphNode(), { threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} })
  }
  createGain() {
    return Object.assign(new GraphNode(), {
      gain: {
        value: 1,
        setTargetAtTime: vi.fn(),
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
    })
  }
  createOscillator() {
    const osc = new Tone()
    this.tones.push(osc)
    return osc
  }
  resume = vi.fn(async () => {
    this.state = 'running'
  })
  suspend = vi.fn(async () => {
    this.state = 'suspended'
  })
  close = vi.fn(async () => {
    this.state = 'closed'
  })
}
function setup(skin?: string) {
  vi.stubGlobal('AudioContext', Context)
  const sound = new Sound(skin)
  return { sound, ctx: Context.latest }
}
afterEach(() => vi.unstubAllGlobals())
const coin = { kind: 'coin', source: 'floor', index: 0, floor: 1, amount: 4 } as const

it('预建时静音，首次手势只解锁，金币批量限频并切换音色', () => {
  const { sound, ctx } = setup()
  sound.cue(coin)
  expect(ctx.tones.length).toBe(0)
  sound.unlock()
  expect(ctx.resume).toHaveBeenCalledOnce()
  for (let i = 0; i < 100; i++) sound.cue(coin)
  expect(ctx.tones.length).toBe(2)
  const graphite = setup('graphite')
  graphite.sound.unlock()
  graphite.sound.cue(coin)
  expect(graphite.ctx.tones[0].frequency.setValueAtTime.mock.calls[0][0]).not.toBe(
    ctx.tones[0].frequency.setValueAtTime.mock.calls[0][0],
  )
  sound.destroy()
  graphite.sound.destroy()
})
it('并发封顶，竣工可抢占普通音，隐藏和卸载清除未播放音', () => {
  const { sound, ctx } = setup()
  sound.unlock()
  sound.cue(coin)
  sound.cue({ ...coin, source: 'sweep' })
  sound.cue({ ...coin, kind: 'upgrade' })
  sound.cue({ ...coin, kind: 'launch' })
  sound.cue({ ...coin, kind: 'combo' })
  sound.cue({ ...coin, kind: 'delivery' })
  const active = () => ctx.tones.filter((t) => t.onended !== null)
  expect(active().length).toBe(mix.voices)
  expect(ctx.tones.slice(-5).every((t) => t.onended !== null)).toBe(true)
  expect(ctx.tones.length).toBeGreaterThan(mix.voices)
  sound.hidden(true)
  expect(ctx.suspend).toHaveBeenCalledOnce()
  expect(active().length).toBe(0)
  sound.cue(coin)
  sound.hidden(false)
  expect(active().length).toBe(0)
  sound.cue(coin)
  expect(active().length).toBe(2)
  sound.destroy()
  sound.destroy()
  expect(ctx.close).toHaveBeenCalledOnce()
  expect(active().length).toBe(0)
  expect(ctx.tones.every((t) => t.disconnect.mock.calls.length === 1)).toBe(true)
})
it('总音量、静音和分总线不影响其他分类与游戏逻辑', () => {
  const { sound, ctx } = setup()
  sound.unlock()
  sound.setBus('sfx', 0)
  sound.cue(coin)
  sound.ui()
  expect(ctx.tones.length).toBe(1)
  ctx.tones[0].onended!()
  expect(ctx.tones[0].disconnect).toHaveBeenCalledOnce()
  sound.set(0.6, true)
  sound.cue({ ...coin, kind: 'upgrade' })
  expect(ctx.tones.length).toBe(1)
  sound.set(5)
  expect(sound.volume).toBe(1)
  sound.cue({ ...coin, kind: 'upgrade' })
  expect(ctx.tones.length).toBe(4)
  sound.destroy()
})
it('禁用 Web Audio 或创建失败时游戏继续', () => {
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        throw Error('denied')
      }
    },
  )
  const sound = new Sound()
  sound.unlock()
  sound.cue(coin)
  sound.hidden(true)
  sound.destroy()
})
