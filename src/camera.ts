import type { Game } from './core/game'

export const layout = {
  center: 0.657,
  ground: 0.726,
  width: 0.338,
  aspectLimit: 0.56,
  floor: 0.094,
  minZoom: 0.59,
  drag: 0.157,
  pit: 0.222,
  cab: 0.25,
  follow: 0.39,
  ease: 0.075,
  release: 0.085,
  landing: 0.165,
  rebound: 0.085,
  comboSeconds: 1.05,
  zoomStart: 7,
  zoomRate: 3,
  maxDrag: 155,
  deadZone: 4,
}
const L = layout
export class Camera {
  zoom = 1
  frame(game: Game, dt: number, w: number, h: number) {
    const target = Math.max(L.minZoom, Math.min(1, Math.sqrt(L.zoomStart / Math.max(1, game.height))))
    this.zoom += (target - this.zoom) * (1 - Math.exp(-dt * L.zoomRate))
    if (Math.abs(this.zoom - target) < 0.0001) this.zoom = target
    const floor = h * L.floor * this.zoom
    const width = (Math.min(w * L.width, h * L.aspectLimit) * (1 + this.zoom)) / 2
    const x = Math.round(w * L.center)
    const drag = Math.min(L.maxDrag, h * L.drag)
    // 平滑越过跟随阈值，同一高度上下行共用轨迹，触底前回正。
    const excess = Math.max(0, game.y * floor - h * L.follow)
    const ground = Math.round(h * L.ground) + excess ** 2 / (excess + h * L.ease)
    const cab = Math.max(48, width * L.cab),
      ch = Math.min(cab * 0.86, floor * 0.88)
    const compression =
      game.phase === 'drag'
        ? game.charge
        : game.phase === 'up'
          ? game.releaseCharge * Math.max(0, 1 - game.flightAge / L.release) ** 2
          : game.landingAge < L.landing
            ? L.rebound * Math.sin((Math.PI * game.landingAge) / L.landing)
            : 0
    const bottom = ground - game.y * floor + drag * compression
    return { w, h, x, ground, width, floor, drag, cab, ch, bottom, pit: h * L.pit }
  }
}
export type View = ReturnType<Camera['frame']>
