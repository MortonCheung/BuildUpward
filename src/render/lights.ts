import { Sprite, Container } from 'pixi.js'
import { paint } from './brush'
import type { Materials } from './materials'
// Two rail occluders leave the front lamps visible and cut the side spill into the floor bays.
export function falloff() {
  return paint(144, 96, (c) => {
    for (let y = 0; y < 96; y++)
      for (let x = 0; x < 144; x++) {
        const dx = Math.abs(x - 71.5),
          dy = Math.abs(y - 47.5)
        const d = Math.hypot((dx - 24) / 45, dy / 48)
        if (d >= 1) continue
        const blocked = dx > 32 && dy / (dx - 24) > 0.88
        const strength = (1 - d) ** 2 * (blocked ? 0.13 : 1)
        c.fillStyle = 'rgba(255,255,255,' + strength + ')'
        c.fillRect(x, y, 1, 1)
      }
  })
}
// Parent transform is the tower's world transform. No screen-space filters.
export class WorkLights extends Container {
  private spill: Sprite
  private shadow: Sprite
  private key: Sprite
  private contact: Sprite
  constructor(mat: Materials) {
    super()
    this.contact = this.addChild(new Sprite(mat.flash))
    this.shadow = this.addChild(new Sprite(mat.flash))
    this.spill = this.addChild(new Sprite(mat.falloff))
    this.key = this.addChild(new Sprite(mat.key))
    for (const s of [this.contact, this.shadow, this.spill, this.key]) s.anchor.set(0.5)
    this.spill.blendMode = 'add'
    this.spill.tint = 0xffc570
    this.contact.tint = this.shadow.tint = 0x0a1027
  }
  project(y: number, w: number, h: number, scale: number, charge: number, far: boolean, zone = 0) {
    const direction = zone === 3 ? -1 : 1
    this.spill.tint = [0xffc570, 0x86edff, 0xc9f4ff, 0xf9fcff, 0x92c6ff][zone]
    this.key.visible = zone === 0
    const mid = y - h / 2
    const gain = far ? 0.35 : 1
    this.spill.position.set(0, mid)
    this.spill.setSize(w * 3, h * 2.66)
    this.spill.alpha = gain * (0.78 + 0.2 * charge)
    this.key.position.set(0, mid)
    this.key.setSize(w, h)
    this.key.alpha = gain
    // Narrowest contact shadow as the cab returns to the pit.
    const proximity = Math.max(0, 1 - Math.abs(y) / 260)
    this.contact.visible = proximity > 0
    this.contact.position.set(9 * scale, 2 * scale)
    this.contact.setSize(w * (3.2 - proximity), h * 0.46)
    this.contact.alpha = 0.85 * proximity * gain
    this.shadow.position.set(direction * w * (zone === 3 ? 0.83 : 0.66), mid + h * 0.24)
    this.shadow.setSize(w * 0.95, h * 2)
    this.shadow.alpha = (zone === 3 ? 0.95 : 0.66) * gain
  }
}
