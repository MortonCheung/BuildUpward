const round = (n) => Math.round(n * 100) / 100
// Count command submissions. Explicit create/delete balance is an upper estimate
// (the browser can free objects without an explicit delete). No GL handles retained.
export function probes() {
  const counters = { draw: 0, texture: 0, buffer: 0, submit: 0 }
  const samples = [],
    tasks = []
  let previous,
    active = false
  for (const api of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const [op, field, delta] of [
      ...[
        'drawArrays',
        'drawElements',
        'drawArraysInstanced',
        'drawElementsInstanced',
        'drawRangeElements',
      ].map((op) => [op, 'draw', 1]),
      ['createTexture', 'texture', 1],
      ['deleteTexture', 'texture', -1],
      ['createBuffer', 'buffer', 1],
      ['deleteBuffer', 'buffer', -1],
      ['bufferData', 'submit', 1],
      ['bufferSubData', 'submit', 1],
    ]) {
      const fn = api.prototype[op]
      if (!fn) continue
      api.prototype[op] = function (...args) {
        if (delta > 0 || args[0]) counters[field] += delta
        return fn.apply(this, args)
      }
    }
  }
  new PerformanceObserver((list) => {
    if (active) for (const e of list.getEntries()) tasks.push(e.duration)
  }).observe({ type: 'longtask' })
  function frame(now) {
    if (active && previous !== undefined) samples.push([now - previous, counters.draw, counters.submit])
    previous = now
    counters.draw = 0
    counters.submit = 0
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  window.__perf = {
    start() {
      samples.length = tasks.length = 0
      active = true
    },
    stop() {
      active = false
      return { samples, tasks }
    },
    data() {
      const canvas = document.querySelector('canvas')
      return {
        texture: counters.texture,
        buffer: counters.buffer,
        canvas: canvas ? [canvas.width, canvas.height] : null,
        nodes: document.querySelectorAll('*').length,
        stats: window.__bu?.stats?.() ?? window.__old?.() ?? null,
      }
    },
  }
}

export function metrics({ samples, tasks }) {
  const ms = samples.map((i) => i[0]).sort((a, b) => a - b)
  const draws = samples
    .map((i) => i[1])
    .filter(Boolean)
    .sort((a, b) => a - b)
  const p = (a, q) => round(a[Math.ceil(a.length * q) - 1] ?? 0)
  const avg = (a) => round(a.reduce((sum, i) => sum + i, 0) / (a.length || 1))
  return {
    frames: ms.length,
    avg: avg(ms),
    p50: p(ms, 0.5),
    p95: p(ms, 0.95),
    p99: p(ms, 0.99),
    max: p(ms, 1),
    over33: ms.filter((x) => x > 33.5).length,
    over50: ms.filter((x) => x > 50).length,
    longTasks: tasks.map(round),
    rendered: draws.length,
    drawAvg: avg(draws),
    drawMax: p(draws, 1),
    bufferSubmissions: samples.reduce((sum, i) => sum + i[2], 0),
  }
}
