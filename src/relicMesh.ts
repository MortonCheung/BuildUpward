import type { Relic } from './core/relics'

// CPU preview meshes. Local Y points upward. Each profile is revolved around its own Y axis.
type V = [number, number, number]
type Face = { v: V[]; hue: number; sat: number; light: number }
export function model(id: Relic) {
  const faces: Face[] = []
  function solid(
    profile: [number, number][],
    hue: number,
    light: number,
    transform: (v: V) => V = (v) => v,
    n = 24,
    sat = 84,
  ) {
    const ring = profile.map(([y, r]) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i * 2 * Math.PI) / n
        return transform([r * Math.cos(a), y, r * Math.sin(a)])
      }),
    )
    const face = (v: V[]) => faces.push({ v, hue, light, sat })
    for (let j = 1; j < ring.length; j++)
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n
        face([ring[j - 1][i], ring[j][i], ring[j][k], ring[j - 1][k]])
      }
    face([...ring[0]].reverse())
    face(ring[ring.length - 1])
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, hue: number, light: number) {
    solid(
      [
        [-h / 2, 1],
        [h / 2, 1],
      ],
      hue,
      light,
      ([u, v, t]) => [x + ((u - t) * w) / 2, y + v, z + ((u + t) * d) / 2],
      4,
    )
  }
  if (id === 'helmet') {
    solid(
      [
        [-0.38, 0.72],
        [-0.29, 0.76],
        [-0.06, 0.71],
        [0.21, 0.62],
        [0.42, 0.45],
        [0.52, 0.23],
        [0.54, 0.08],
      ],
      39,
      53,
    )
    solid(
      [
        [-0.46, 0.85],
        [-0.4, 0.92],
        [-0.35, 0.84],
      ],
      32,
      49,
      ([x, y, z]) => [x, y, z + 0.12],
    )
    solid(
      [
        [-0.34, 0.769],
        [-0.25, 0.765],
      ],
      205,
      22,
    )
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.34
      box(0, 0.56 * Math.cos(a), 0.65 * Math.sin(a), 0.14, 0.095, 0.222, 43, 63)
    }
    box(0, -0.08, 0.735, 0.32, 0.24, 0.05, 196, 22)
    box(0, -0.08, 0.771, 0.21, 0.06, 0.04, 46, 84)
  } else if (id === 'watch') {
    solid(
      [
        [-0.14, 0.64],
        [0, 0.74],
        [0.14, 0.67],
      ],
      36,
      53,
      ([x, y, z]) => [x, -z - 0.08, y],
    )
    solid(
      [
        [0.15, 0.59],
        [0.17, 0.56],
      ],
      191,
      89,
      ([x, y, z]) => [x, -z - 0.08, y],
    )
    solid(
      [
        [0.65, 0.12],
        [0.83, 0.11],
      ],
      39,
      48,
    )
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      box(Math.sin(a) * 0.49, Math.cos(a) * 0.49 - 0.08, 0.2, 0.054, 0.054, 0.04, 211, 20)
    }
    box(0, 0.09, 0.23, 0.05, 0.42, 0.035, 202, 19)
    box(-0.13, -0.08, 0.26, 0.31, 0.046, 0.035, 6, 52)
  } else {
    box(0, 0, 0, 1.23, 1.28, 0.13, 206, 42)
    for (const x of [-0.64, 0.64])
      solid(
        [
          [-0.7, 0.14],
          [0.7, 0.14],
        ],
        44,
        78,
        ([u, v, t]) => [u + x, v, t + 0.05],
        14,
      )
    for (const y of [-0.38, -0.13, 0.12, 0.37]) box(0, y, 0.084, 0.9, 0.026, 0.016, 177, 86)
    for (const x of [-0.36, 0, 0.36]) box(x, 0, 0.11, 0.024, 1, 0.025, 180, 89)
    box(0, 0, -0.085, 1.25, 0.23, 0.05, 36, 55)
  }
  return faces
}
export function project(faces: ReturnType<typeof model>, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return faces
    .map(({ v, hue, sat, light }) => {
      const pts = v.map(([x, y, z]) => {
        const a = c * x + s * z,
          b = c * z - s * x
        return [a, y * 0.96 - b * 0.28, b * 0.96 + y * 0.28]
      })
      const [a, b, d] = pts
      const u = b.map((n, i) => n - a[i]),
        w = d.map((n, i) => n - a[i])
      const nx = u[1] * w[2] - u[2] * w[1],
        ny = u[2] * w[0] - u[0] * w[2],
        nz = u[0] * w[1] - u[1] * w[0]
      const dot = (-nx * 0.55 + ny * 0.74 + nz * 0.38) / (Math.hypot(nx, ny, nz) || 1)
      return {
        z: pts.reduce((t, p) => t + p[2], 0) / pts.length,
        fill: 'hsl(' + hue + ' ' + sat + '% ' + Math.max(7, Math.min(97, light + dot * 19)) + '%)',
        points: pts
          .map(([x, y, z]) => {
            const k = 88 / (1 - z * 0.14)
            return (110 + x * k).toFixed(1) + ',' + (110 - y * k).toFixed(1)
          })
          .join(' '),
      }
    })
    .sort((a, b) => a.z - b.z)
}
