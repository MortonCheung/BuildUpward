import { Container, Graphics } from 'pixi.js'
import type { View } from '../camera'
const fade = (x: number) => Math.min(1, Math.max(0, x))
export function environment(stage: Container) {
  const space = stage.addChild(new Graphics())
  const far = stage.addChild(new Graphics()),
    mid = stage.addChild(new Graphics())
  const near = new Graphics(),
    lights = new Graphics()
  space.rect(0, 0, 1, 1).fill(0x14223e)
  for (let i = 0; i < 180; i++)
    far.circle(((i * 37) % 183) - 16, -((i * 71) % 144) - 36, 0.09 + (i % 4) * 0.035).fill(0xfff6db)
  for (let i = 1; i <= 8; i++) far.ellipse(137, -137, 3 * i, i).fill({ color: 0x9988ef, alpha: 0.08 })
  far.circle(111, -86, 7).fill(0x4fa3cc).ellipse(109, -88, 4, 2).fill(0x94cea9)
  far.circle(102, -134, 4).fill(0xdca17c).ellipse(102, -134, 7, 1).stroke({ width: 0.35, color: 0xffddac })
  for (let i = 0; i < 17; i++) {
    const x = 16 + i * 1.9,
      y = 5 + ((i * 7) % 10)
    mid.rect(x, -y, 1.8, y).fill(0xa9b3b8).rect(x, -y, 0.35, y).fill(0xc4ccce)
    for (let j = 1; j < y; j += 2) mid.rect(x + 0.6, -j, 0.9, 0.18).fill(0xffefc8)
  }
  for (let i = 0; i < 6; i++) {
    const x = 46 + 7 * i,
      y = 23 + ((i * 7) % 13)
    mid.poly([x - 12, 0, x, -y, x + 14, 0]).fill(0xafbecb)
    mid.poly([x - 4, -y * 0.67, x, -y, x + 4.65, -y * 0.67, x + 1, -y * 0.78]).fill(0xffffff)
  }
  for (let i = 0; i < 14; i++)
    mid.ellipse(45 + i * 3, -22 - (i % 4), 6, 1.3).fill({ color: 0xffffff, alpha: 0.45 })
  for (const x of [-5, -3, 3, 6, 9, 16]) {
    near.rect(x, -1.4, 0.11, 1.4).fill(0x685d50).ellipse(x, -1.65, 0.58, 0.96).fill(0x789584)
    lights.ellipse(x + 0.43, -0.04, 0.97, 0.09).fill({ color: 0x383d38, alpha: 0.23 })
  }
  for (const x of [-2, 4, 11, 15, 23, 28, 36, 41]) {
    near
      .rect(x, -2, 0.06, 2)
      .fill(0x494a47)
      .rect(x - 0.14, -2.15, 0.34, 0.25)
      .fill(0xffe495)
    for (let j = 1; j < 8; j++) lights.circle(x, -2, j * 0.09).fill({ color: 0xffd66a, alpha: 0.09 })
  }
  for (const x of [89, 92, 97, 100]) near.ellipse(x, -74 + (x % 2), 1, 0.43).fill(0x888f9c)
  return {
    near,
    lights,
    update({ w, h, originX, worldGround: b, floor }: View, lit: boolean) {
      space.setSize(w, h)
      space.alpha = fade(((b - h * 0.76) / floor - 31) / 34)
      for (const [layer, z] of [
        [far, 0.15],
        [mid, 0.45],
        [near, 1],
        [lights, 1],
      ] as const) {
        layer.position.set(w * 0.5 * (1 - z) + originX * z, h * 0.76 * (1 - z) + b * z)
        layer.scale.set(z * floor)
      }
      lights.visible = lit
      return 1 - space.alpha
    },
  }
}
