import { expect, it } from 'vitest'
import { Feedback } from '../src/feedback'
import { Game } from '../src/core/game'
it('同一帧的金币仅在表现层合并，保持原账与逐层随机抽取', () => {
  const feedback = new Feedback()
  let rolls = 0
  const g = new Game(() => {
    rolls++
    return 0.5
  }, 1000000)
  g.onEvent = (e) => feedback.push(e)
  g.begin()
  g.drag(1)
  g.release()
  g.tick(10)
  expect(rolls).toBe(1000000)
  expect(feedback.events.length).toBeLessThanOrEqual(8 + 4)
  expect(feedback.events.filter((e) => e.kind === 'coin').reduce((n, e) => n + e.amount, 0)).toBe(g.coins)
  expect(g.current.topK).toHaveLength(4)
})
it('超高楼跨帧与单步收入完全一致，单步只发区间事件', () => {
  function run(dt: number) {
    let calls = 0,
      credits = 0
    const g = new Game(() => (++calls % 13) / 13, 10000)
    g.onEvent = (e) => {
      if (e.source === 'floor') credits++
    }
    g.begin()
    g.drag(1)
    g.release()
    for (let t = 0; t < 12; t += dt) g.tick(dt)
    return { calls, credits, coins: g.coins }
  }
  const burst = run(12)
  expect(burst.credits).toBeLessThanOrEqual(4)
  expect(burst.calls).toBe(10000)
  expect(burst.coins).toBe(run(0.013).coins)
})
