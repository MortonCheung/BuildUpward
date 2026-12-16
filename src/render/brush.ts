import { Texture } from 'pixi.js'
export const ink = '#192b40',
  dark = '#122136',
  amber = '#ffb427'
type Brush = CanvasRenderingContext2D
export function paint(w: number, h: number, draw: (c: Brush) => void) {
  const tile = document.createElement('canvas')
  tile.width = w
  tile.height = h
  draw(tile.getContext('2d')!)
  return Texture.from(tile, true)
}
export function rect(c: Brush, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
export function line(c: Brush, color: string, width: number, ...points: number[]) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.stroke()
}
